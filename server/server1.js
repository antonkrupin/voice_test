import express from 'express';
// const express = require('express');
import axios from 'axios';
// const axios = require('axios');
import cors from 'cors';
// const cors = require('cors');
import fs from 'fs';
// const fs = require('fs');
import path from 'path';
// const path = require('path');
import { API_URL, MODEL_NAME } from './constants.js';
import { writeLog, checkNumbers } from './utils.js';

const app = express();
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  next();
})
app.use(cors());
app.use(express.json());

// const API_URL = 'http://localhost:1235/v1/chat/completions';
// const MODEL_NAME = 'qwen3-4b-instruct-2507';

// Словарь кабинетов (позже впишете реальные IP компьютеров в локалке)
const CABINETS_MAP = {
  '127.0.0.1': 'Сервер (Локальный ПК)',
  '::1': 'Сервер (Локальный ПК)',
  '192.168.1.99': 'Тестовый ПК из Локалки'
};

// function writeLog(req, status, details = '') {
//   const rawIp = req.ip || req.socket.remoteAddress || 'unknown';
//   const cleanIp = rawIp.replace('::ffff:', '');
//   const cabinet = CABINETS_MAP[cleanIp] || 'ПК в сети';
//   const time = new Date().toLocaleString('ru-RU');
//   const line = `[${time}] | IP: ${cleanIp} (${cabinet}) | ${status} | ${details}\n`;
  
//   console.log(line.trim());
//   fs.appendFileSync(path.join(__dirname, 'audit.log'), line, 'utf-8');
// }

// Проверка цифр (Number Guard): все цифры в ответе должны быть в речи врача
// function checkNumbers(speechText, outputText) {
//   if (!outputText) return '';
//   const normalize = (str) => (str.match(/\d+(?:[.,]\d+)?/g) || []).map(n => n.replace(',', '.'));
  
//   const spokenNumbers = normalize(speechText);
//   const outputNumbers = normalize(outputText);

//   const suspicious = outputNumbers.filter(num => !spokenNumbers.includes(num));
//   if (suspicious.length > 0) {
//     return `${outputText} [⚠️ ПРОВЕРИТЬ ЦИФРЫ: ${suspicious.join(', ')}]`;
//   }
//   return outputText;
// }

app.post('/api/fill-protocol', async (req, res) => {
  const { templateText, speechText } = req.body;

  if (!speechText || !speechText.trim()) {
    writeLog(req, 'ПУСТО', 'Пустой текст распознавания');
    return res.status(400).json({ success: false, error: 'Пустая запись речи' });
  }

  try {
    const response = await axios.post(API_URL, {
      model: MODEL_NAME,
      temperature: 0,
      messages: [
        {
          role: 'system',
          content: `Ты медицинский ассистент врача УЗИ. Твоя задача — заполнить ШАБЛОН ОСМОТРА по расшифровке речи врача и выделить ЗАКЛЮЧЕНИЕ.

ПРАВИЛА:
1. В поле "researchResults" верни текст ШАБЛОНА ОСМОТРА, вставив озвученные врачом размеры перед "мм" (например: "правая доля 135 мм", "размером 72х26 мм").
2. Сохраняй исходные формулировки шаблона. Если врач сообщил о патологии (например, "конкремент 5 мм" или "эхогенность повышена") — замени соответствующую фразу нормы в этом органе на патологию.
3. Если какой-то размер врач не называл — оставь пропуск перед "мм" как в шаблоне.
4. Все, что врач произнес после слова "Заключение" (или сформулировал как вывод в конце), запиши в поле "resolution". Если заключения не было — оставь "".
5. НИКОГДА не округляй и не придумывай цифры! Пиши строго те числа, которые сказал врач (десятичные через точку, например 2.3).

Верни ТОЛЬКО валидный JSON с двумя ключами: "researchResults" и "resolution".`
        },
        {
          role: 'user',
          content: `ШАБЛОН ОСМОТРА:\n${templateText}\n\nРЕЧЬ ВРАЧА:\n${speechText}\n\nJSON:`
        }
      ]
    });

    const firstChoice = Array.isArray(response.data?.choices) ? response.data.choices.at(0) : null;
    const rawReply = firstChoice?.message?.content;

    if (!rawReply) {
      console.log('Сырой ответ модели:', JSON.stringify(response.data, null, 2));
      throw new Error('Модель вернула пустой ответ или неверную структуру');
    }
    const cleanJson = String(rawReply).replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleanJson);

    // Прогоняем оба блока через Number Guard
    const safeResearch = checkNumbers(speechText, parsed.researchResults);
    const safeResolution = checkNumbers(speechText, parsed.resolution);

    writeLog(req, 'УСПЕХ', `Символов речи: ${speechText.length}`);
    res.json({
      success: true,
      data: {
        researchResults: safeResearch,
        resolution: safeResolution
      }
    });

  } catch (error) {
    const errMsg = error.response?.data?.error || error.message;
    writeLog(req, 'ОШИБКА', JSON.stringify(errMsg));
    res.status(500).json({ success: false, error: JSON.stringify(errMsg) });
  }
});

// Слушаем 0.0.0.0, чтобы принимать запросы не только с localhost, но и из локальной сети
app.listen(3000, '0.0.0.0', () => {
  console.log('Медицинский ИИ-сервер запущен на порту 3000 (доступен по сети)');
});