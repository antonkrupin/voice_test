import express from 'express';
import axios from 'axios';
import cors from 'cors';
import { API_URL, MODEL_NAME, PORT } from './constants.js';
import {
  writeLog,
  checkNumbers,
  saveHistory,
  getRequestMeta,
  getHandler,
} from './utils/index.js';
import prisma from './db.js';
import apiRoutes from './routes.js';

const app = express();

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  next();
});
app.use(cors());
app.use(express.json());

// ── API роуты (профили, история) ──
app.use('/api', apiRoutes);

interface LoadedProfile {
  id: string;
  name: string;
  keywords: string[];
  specificRules: string[];
  terminologyHints: string;
  isActive: boolean;
}

let profiles: LoadedProfile[] = [];

const loadProfilesFromDB = async (): Promise<LoadedProfile[]> => {
  try {
    const records = await prisma.profile.findMany({ where: { isActive: true } });
    return records.map((r) => ({
      id: r.id,
      name: r.name,
      keywords: r.keywords as string[],
      specificRules: r.specificRules as string[],
      terminologyHints: (r.terminologyHints as string) || '',
      isActive: r.isActive,
    }));
  } catch (err) {
    console.error('❌ Ошибка загрузки профилей из БД:', err);
    return [];
  }
};

const detectProfile = (templateText: string): LoadedProfile => {
  if (!profiles.length) {
    return {
      id: 'generic',
      name: 'Общий протокол',
      keywords: [],
      specificRules: [
        'Вставляй озвученные врачом цифры и параметры в соответствующие пропуски шаблона (перед мм, см и т.д.).',
        'Если врач сообщил о патологии — замени соответствующую фразу нормы на патологию.',
        'Если параметр не озвучен — оставь пропуск как в шаблоне.',
      ],
      terminologyHints: '',
      isActive: true,
    };
  }

  const textLower = (templateText || '').toLowerCase();
  let bestMatch: LoadedProfile | null = null;
  let maxScore = 0;

  for (const profile of profiles) {
    if (!Array.isArray(profile.keywords)) continue;
    const score = profile.keywords.filter((kw: string) =>
      textLower.includes(kw.toLowerCase())
    ).length;
    if (score > maxScore && score >= 2) {
      maxScore = score;
      bestMatch = profile;
    }
  }

  return bestMatch || {
    id: 'generic',
    name: 'Общий протокол',
    keywords: [],
    specificRules: [
      'Вставляй озвученные врачом цифры и параметры в соответствующие пропуски шаблона (перед мм, см и т.д.).',
      'Если врач сообщил о патологии — замени соответствующую фразу нормы на патологию.',
      'Если параметр не озвучен — оставь пропуск как в шаблоне.',
    ],
    terminologyHints: '',
    isActive: true,
  };
};

const buildSystemPrompt = (name: string, rulesText: string, hintsText: string): string => {
  return `Ты медицинский ассистент врача (${name}). В тексте ШАБЛОНА пустые поля пронумерованы как {{1}}, {{2}}, {{3}} и так далее.
Твоя задача — сопоставить речь врача с номерами полей и вернуть ТОЛЬКО JSON со значениями для озвученных полей.

СПЕЦИФИЧЕСКИЕ ПРАВИЛА ДЛЯ ЭТОГО ШАБЛОНА:
${rulesText}

ОБЩИЕ ПРАВИЛА:
- В объект "slots" записывай ТОЛЬКО те номера {{N}}, для которых врач в речи прямо назвал соответствующий орган/показатель и его значение (например: {"1": "135", "2": "62"}).
- КАТЕГОРИЧЕСКИ ЗАПРЕЩЕНО придумывать значения для полей, которые врач не называл! Неупомянутые номера не включай в "slots" (если в специфических правилах шаблона не указано иное).
- НЕ пиши единицы измерения (мм, см, %) внутри значений "slots" — пиши просто число ("135" или "72х26").
- Дробные числа словами ("три и два", "три запятая два") записывай через точку: "3.2". Если в шаблоне после {{N}} стоит "мм", а врач сказал "3.2 сантиметра" — переведи в миллиметры ("32").
- Если врач сообщил о патологии, которой нет в тексте шаблона, запиши её краткой формулировкой в поле "pathology" (иначе оставь "").
- Все, что врач произнес после слова "Заключение" (или сформулировал как вывод в конце), запиши в поле "resolution" (без самого слова "Заключение" в начале, с заглавной буквы), ЕСЛИ в ШАБЛОНЕ ЗАКЛЮЧЕНИЯ нет пронумерованных слотов {{N}}. Иначе оставь "resolution": "".${hintsText}
- Если врач назвал ФИО пациента (например: "пациент Иванов", "больная Петрова Мария Сергеевна", "Иванов Иван Иванович", "пациентка Сидорова" и т.п.) — запиши полное ФИО в поле "patientName". Если ФИО не было названо — оставь "patientName": "".

Верни ТОЛЬКО валидный JSON формата:
{
  "slots": { "1": "значение" },
  "pathology": "",
  "resolution": "",
  "patientName": ""
}`;
};
// ── Эндпоинт ──
app.post('/api/fill-protocol', async (req, res) => {
  const { researchTemplate, resolutionTemplate = '', templateText, speechText } = req.body;
  const baseResearch = researchTemplate ?? templateText ?? '';
  const startTime = Date.now();

  if (!speechText || !speechText.trim()) {
    writeLog(req, 'ПУСТО', 'Пустой текст распознавания');
    return res.status(400).json({ success: false, error: 'Пустая запись речи' });
  }

  const activeProfile = detectProfile(`${baseResearch}\n${resolutionTemplate}`);
  const handler = getHandler(activeProfile.id);

  const rulesText = (activeProfile.specificRules || []).map((r: string, i: number) => `${i + 1}. ${r}`).join('\n');
  const hintsText = activeProfile.terminologyHints
    ? `\nСЛОВАРЬ ТЕРМИНОВ ЭТОГО ШАБЛОНА: ${activeProfile.terminologyHints}`
    : '';

  const { numberedResearch, numberedResolution } = handler.prepareTemplate({
    researchTemplate: baseResearch,
    resolutionTemplate,
  });

  const combinedNumberedPrompt = numberedResolution.trim()
    ? `ШАБЛОН ОСМОТРА:\n${numberedResearch}\n\nШАБЛОН ЗАКЛЮЧЕНИЯ:\n${numberedResolution}`
    : `ШАБЛОН ОСМОТРА:\n${numberedResearch}`;

  let responseTimeMs = 0;
  let slots: Record<string, string> = {};
  let pathology = '';
  let llmResolution = '';
  let patientName = '';

  try {
    const response = await axios.post(API_URL, {
      model: MODEL_NAME,
      temperature: 0,
      messages: [
        {
          role: 'system',
          content: buildSystemPrompt(activeProfile.name, rulesText, hintsText),
        },
        {
          role: 'user',
          content: `${combinedNumberedPrompt}\n\nРЕЧЬ ВРАЧА:\n${speechText}\n\nJSON:`,
        },
      ],
    });
    responseTimeMs = Date.now() - startTime;

    const firstChoice = Array.isArray(response.data?.choices)
      ? response.data.choices.at(0)
      : null;
    const rawReply = firstChoice?.message?.content;

    if (!rawReply) {
      throw new Error('Модель вернула пустой ответ или неверную структуру');
    }

    const cleanJson = String(rawReply).replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleanJson);
    slots = parsed.slots && typeof parsed.slots === 'object' ? parsed.slots : {};
    pathology = parsed.pathology || '';
    llmResolution = parsed.resolution || '';
    patientName = parsed.patientName || '';

    const { assembledResearch, rawResolution } = handler.assembleResult({
      numberedResearch,
      numberedResolution,
      parsed,
    });

    const safeResearch = checkNumbers(speechText, assembledResearch, baseResearch);
    const safeResolution = checkNumbers(speechText, rawResolution, resolutionTemplate);

    writeLog(req, 'УСПЕХ', `Профиль: ${activeProfile.name} | Заполнено слотов: ${Object.keys(slots).length}`);

    const meta = getRequestMeta(req);
    await saveHistory({
      profileId: activeProfile.id,
      profileName: activeProfile.name,
      patientName,
      ipAddress: meta.ip,
      cabinet: meta.cabinet,
      speechText,
      templateText: baseResearch,
      resolutionTemplate,
      filledSlots: slots,
      pathology,
      resolution: llmResolution,
      resultResearch: safeResearch,
      resultResolution: safeResolution,
      status: 'success',
      llmModel: MODEL_NAME,
      responseTimeMs,
    });

    res.json({
      success: true,
      data: {
        researchResults: safeResearch,
        resolution: safeResolution,
      },
    });
  } catch (error: any) {
    responseTimeMs = responseTimeMs || Date.now() - startTime;
    const errMsg = error.response?.data?.error || error.message;
    writeLog(req, 'ОШИБКА', JSON.stringify(errMsg));

    const meta = getRequestMeta(req);
    await saveHistory({
      profileId: activeProfile.id,
      profileName: activeProfile.name,
      patientName,
      ipAddress: meta.ip,
      cabinet: meta.cabinet,
      speechText,
      templateText: baseResearch,
      resolutionTemplate,
      filledSlots: slots,
      pathology,
      resolution: llmResolution,
      status: 'error',
      errorMessage: String(errMsg),
      llmModel: MODEL_NAME,
      responseTimeMs,
    });

    res.status(500).json({ success: false, error: JSON.stringify(errMsg) });
  }
});

// ── Эндпоинт без записи в браузер (только БД) ──
app.post('/api/fill-protocol/silent', async (req, res) => {
  const { researchTemplate, resolutionTemplate = '', templateText, speechText } = req.body;
  const baseResearch = researchTemplate ?? templateText ?? '';
  const startTime = Date.now();

  if (!speechText || !speechText.trim()) {
    writeLog(req, 'ПУСТО', 'Пустой текст распознавания (silent)');
    return res.status(400).json({ success: false, error: 'Пустая запись речи' });
  }

  const activeProfile = detectProfile(`${baseResearch}\n${resolutionTemplate}`);
  const handler = getHandler(activeProfile.id);

  const rulesText = (activeProfile.specificRules || []).map((r: string, i: number) => `${i + 1}. ${r}`).join('\n');
  const hintsText = activeProfile.terminologyHints
    ? `\nСЛОВАРЬ ТЕРМИНОВ ЭТОГО ШАБЛОНА: ${activeProfile.terminologyHints}`
    : '';

  const { numberedResearch, numberedResolution } = handler.prepareTemplate({
    researchTemplate: baseResearch,
    resolutionTemplate,
  });

  const combinedNumberedPrompt = numberedResolution.trim()
    ? `ШАБЛОН ОСМОТРА:\n${numberedResearch}\n\nШАБЛОН ЗАКЛЮЧЕНИЯ:\n${numberedResolution}`
    : `ШАБЛОН ОСМОТРА:\n${numberedResearch}`;

  let responseTimeMs = 0;
  let slots: Record<string, string> = {};
  let pathology = '';
  let llmResolution = '';
  let patientName = '';

  try {
    const response = await axios.post(API_URL, {
      model: MODEL_NAME,
      temperature: 0,
      messages: [
        {
          role: 'system',
          content: buildSystemPrompt(activeProfile.name, rulesText, hintsText),
        },
        {
          role: 'user',
          content: `${combinedNumberedPrompt}\n\nРЕЧЬ ВРАЧА:\n${speechText}\n\nJSON:`,
        },
      ],
    });
    responseTimeMs = Date.now() - startTime;

    const firstChoice = Array.isArray(response.data?.choices)
      ? response.data.choices.at(0)
      : null;
    const rawReply = firstChoice?.message?.content;

    if (!rawReply) {
      throw new Error('Модель вернула пустой ответ или неверную структуру');
    }

    const cleanJson = String(rawReply).replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleanJson);
    slots = parsed.slots && typeof parsed.slots === 'object' ? parsed.slots : {};
    pathology = parsed.pathology || '';
    llmResolution = parsed.resolution || '';
    patientName = parsed.patientName || '';

    const { assembledResearch, rawResolution } = handler.assembleResult({
      numberedResearch,
      numberedResolution,
      parsed,
    });

    const safeResearch = checkNumbers(speechText, assembledResearch, baseResearch);
    const safeResolution = checkNumbers(speechText, rawResolution, resolutionTemplate);

    writeLog(req, 'SILENT_УСПЕХ', `Профиль: ${activeProfile.name} | Заполнено слотов: ${Object.keys(slots).length}`);

    const meta = getRequestMeta(req);
    await saveHistory({
      profileId: activeProfile.id,
      profileName: activeProfile.name,
      patientName,
      ipAddress: meta.ip,
      cabinet: meta.cabinet,
      speechText,
      templateText: baseResearch,
      resolutionTemplate,
      filledSlots: slots,
      pathology,
      resolution: llmResolution,
      resultResearch: safeResearch,
      resultResolution: safeResolution,
      status: 'success',
      llmModel: MODEL_NAME,
      responseTimeMs,
    });

    // Не возвращаем researchResults/resolution — только подтверждение записи
    res.json({
      success: true,
      data: {
        patientName,
        filledSlotsCount: Object.keys(slots).length,
      },
    });
  } catch (error: any) {
    responseTimeMs = responseTimeMs || Date.now() - startTime;
    const errMsg = error.response?.data?.error || error.message;
    writeLog(req, 'SILENT_ОШИБКА', JSON.stringify(errMsg));

    const meta = getRequestMeta(req);
    await saveHistory({
      profileId: activeProfile.id,
      profileName: activeProfile.name,
      patientName,
      ipAddress: meta.ip,
      cabinet: meta.cabinet,
      speechText,
      templateText: baseResearch,
      resolutionTemplate,
      filledSlots: slots,
      pathology,
      resolution: llmResolution,
      status: 'error',
      errorMessage: String(errMsg),
      llmModel: MODEL_NAME,
      responseTimeMs,
    });

    res.status(500).json({ success: false, error: JSON.stringify(errMsg) });
  }
});

// ── Запуск ──
const start = async () => {
  try {
    profiles = await loadProfilesFromDB();
    console.log(`✅ Загружено профилей из БД: ${profiles.length}`);
  } catch (err) {
    console.error('⚠️  Не удалось загрузить профили из БД');
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Медицинский ИИ-сервер запущен на порту ${PORT}`);
  });
};

start();