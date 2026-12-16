import express from 'express';
import axios from 'axios';
import cors from 'cors';

import { API_URL, MODEL_NAME } from './constants.js';
import { writeLog, checkNumbers, detectProfile, loadProfiles } from './utils.js';

const app = express();
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  next();
});
app.use(cors());
app.use(express.json());

app.post('/api/fill-protocol', async (req, res) => {
  const { templateText, speechText } = req.body;

  if (!speechText || !speechText.trim()) {
    writeLog(req, 'ПУСТО', 'Пустой текст распознавания');
    return res.status(400).json({ success: false, error: 'Пустая запись речи' });
  }

  const activeProfile = detectProfile(templateText);
  const rulesText = activeProfile.specific_rules.map((r, i) => `${i + 1}. ${r}`).join('\n');
  const hintsText = activeProfile.terminology_hints
    ? `\nСЛОВАРЬ ТЕРМИНОВ ЭТОГО ШАБЛОНА: ${activeProfile.terminology_hints}`
    : '';

  // [ИЗМЕНЕНИЕ 1]: Нумеруем все пустые места как {{1}}, {{2}}... вместо [___]
  let slotCounter = 0;
  const unitsPattern = '(мм\\.рт\\.ст\\.|м\\/сек\\.|мл\\/м\\.кв\\.|г\\/м\\.кв|мм|см|кг|мл|г|%)';
  const numberedTemplate = String(templateText || '')
    .replace(new RegExp(`([а-яёa-z:)-])\\s+${unitsPattern}`, 'gi'), (match, prefix, unit) => {
      slotCounter += 1;
      return `${prefix} {{${slotCounter}}} ${unit}`;
    })
    .replace(/\((мм|см)\)/gi, (match, unit) => {
      slotCounter += 1;
      return `({{${slotCounter}}} ${unit})`;
    })
    .replace(/([а-яёa-z:.])\s{2,}(?=[а-яёa-z(\n]|$)/gi, (match, prefix) => {
      slotCounter += 1;
      return `${prefix} {{${slotCounter}}} `;
    });

  try {
    const response = await axios.post(API_URL, {
      model: MODEL_NAME,
      temperature: 0,
      messages: [
        {
          // [ИЗМЕНЕНИЕ 2]: Просим вернуть только JSON с заполненными номерами слотов
          role: 'system',
          content: `Ты медицинский ассистент врача (${activeProfile.name}). В тексте ШАБЛОНА ОСМОТРА пустые поля пронумерованы как {{1}}, {{2}}, {{3}} и так далее.
Твоя задача — сопоставить речь врача с номерами полей и вернуть ТОЛЬКО JSON со значениями для озвученных полей.

СПЕЦИФИЧЕСКИЕ ПРАВИЛА ДЛЯ ЭТОГО ШАБЛОНА:
${rulesText}

ОБЩИЕ ПРАВИЛА:
- В объект "slots" записывай ТОЛЬКО те номера {{N}}, для которых врач в речи прямо назвал соответствующий орган/показатель и его значение (например: {"1": "135", "2": "62"}).
- КАТЕГОРИЧЕСКИ ЗАПРЕЩЕНО придумывать значения для полей, которые врач не называл! Неупомянутые номера не включай в "slots".
- НЕ пиши единицы измерения (мм, см, %) внутри значений "slots" — пиши просто число ("135" или "72х26").
- Дробные числа словами ("три и два", "три запятая два") записывай через точку: "3.2". Если в шаблоне после {{N}} стоит "мм", а врач сказал "3.2 сантиметра" — переведи в миллиметры ("32").
- Если врач сообщил о патологии, которой нет в тексте шаблона, запиши её краткой формулировкой в поле "pathology" (иначе оставь "").
- Все, что врач произнес после слова "Заключение" (или сформулировал как вывод в конце), запиши в поле "resolution" (без самого слова "Заключение" в начале, с заглавной буквы). Если заключения не было — оставь "".${hintsText}

Верни ТОЛЬКО валидный JSON формата:
{
  "slots": { "1": "значение" },
  "pathology": "",
  "resolution": ""
}`
        },
        {
          role: 'user',
          content: `ШАБЛОН С НОМЕРАМИ ПОЛЕЙ:\n${numberedTemplate}\n\nРЕЧЬ ВРАЧА:\n${speechText}\n\nJSON:`
        }
      ]
    });

    const firstChoice = Array.isArray(response.data?.choices) ? response.data.choices.at(0) : null;
    const rawReply = firstChoice?.message?.content;

    if (!rawReply) {
      throw new Error('Модель вернула пустой ответ или неверную структуру');
    }

    const cleanJson = String(rawReply).replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleanJson);
    const slots = parsed.slots && typeof parsed.slots === 'object' ? parsed.slots : {};

    // [ИЗМЕНЕНИЕ 3]: Собираем текст из исходного шаблона, подставляя только озвученные слоты
    let assembledResearch = numberedTemplate.replace(/\s*\{\{(\d+)\}\}\s*/g, (match, slotNum) => {
      const val = slots[slotNum];
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        return ` ${String(val).trim()} `;
      }
      return '  ';
    });

    if (parsed.pathology && String(parsed.pathology).trim() !== '') {
      assembledResearch += `\nДополнительно: ${String(parsed.pathology).trim()}`;
    }

    const rawResolution = Array.isArray(parsed.resolution)
      ? parsed.resolution.join('\n')
      : String(parsed.resolution || '');

    const safeResearch = checkNumbers(speechText, assembledResearch, templateText);
    const safeResolution = checkNumbers(speechText, rawResolution);

    writeLog(req, 'УСПЕХ', `Профиль: ${activeProfile.name} | Заполнено слотов: ${Object.keys(slots).length}`);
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

app.listen(3000, '0.0.0.0', () => {
  const initialProfiles = loadProfiles();
  console.log(`Медицинский ИИ-сервер запущен на порту 3000 (Загружено профилей: ${initialProfiles.length})`);
});