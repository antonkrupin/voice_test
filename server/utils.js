import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { CABINETS_MAP } from './constants.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const writeLog = (req, status, details = '') => {
    const rawIp = req.ip || req.socket.remoteAddress || 'unknown';
    const cleanIp = rawIp.replace('::ffff:', '');
    const cabinet = CABINETS_MAP[cleanIp] || 'ПК в сети';
    const time = new Date().toLocaleString('ru-RU');
    const line = `[${time}] | IP: ${cleanIp} (${cabinet}) | ${status} | ${details}\n`;
    
    console.log(line.trim());
    fs.appendFileSync(path.join(__dirname, 'audit.log'), line, 'utf-8');
}

export const checkNumbers = (speechText, outputText, templateText = '') => {
  if (!outputText || typeof outputText !== 'string') return '';

  const cleanedSpeech = String(speechText || '')
    .replace(/(\d+)\s*(?:и|запятая|точка|,|\.)\s*(\d+)/gi, '$1.$2');

  const extractNums = (str) =>
    (String(str || '').match(/\d+(?:[.,]\d+)?/g) || []).map((n) => parseFloat(n.replace(',', '.')));

  const spokenNumbers = extractNums(cleanedSpeech);
  const templateNumbers = extractNums(templateText);
  const outputNumbers = extractNums(outputText);

  const suspicious = outputNumbers.filter((num) => {
    const inTemplate = templateNumbers.includes(num); // Цифра была в исходном шаблоне (норма)
    const directMatch = spokenNumbers.includes(num);   // Цифра прозвучала в речи врача
    const cmToMmMatch = spokenNumbers.some(
      (s) => Math.abs(s * 10 - num) < 0.001 || Math.abs(s / 10 - num) < 0.001
    );
    return !inTemplate && !directMatch && !cmToMmMatch;
  });

  if (suspicious.length > 0) {
    return `${outputText} [⚠️ ПРОВЕРИТЬ ЦИФРЫ: ${suspicious.join(', ')}]`;
  }
  return outputText;
};

export const loadProfiles = () => {
     const profilesDir = path.join(__dirname, 'profiles');
  if (!fs.existsSync(profilesDir)) {
    fs.mkdirSync(profilesDir);
  }
  const files = fs.readdirSync(profilesDir).filter(f => f.endsWith('.json'));
  const loaded = [];
  for (const file of files) {
    try {
      const content = fs.readFileSync(path.join(profilesDir, file), 'utf-8');
      loaded.push(JSON.parse(content));
    } catch (e) {
      console.error(`Ошибка чтения профиля ${file}:`, e.message);
    }
  }
  return loaded;
}

export const detectProfile = (templateText) => {
  const profiles = loadProfiles();
  const textLower = (templateText || '').toLowerCase();

  let bestMatch = null;
  let maxScore = 0;

  for (const profile of profiles) {
    if (!Array.isArray(profile.keywords)) continue;
    const score = profile.keywords.filter(kw => textLower.includes(kw.toLowerCase())).length;
    if (score > maxScore && score >= 2) {
      maxScore = score;
      bestMatch = profile;
    }
  }

  return bestMatch || {
    name: 'Универсальный профиль',
    specific_rules: [
      'Вставляй озвученные врачом цифры и параметры в соответствующие пропуски шаблона (перед мм, см и т.д.).',
      'Если врач сообщил о патологии — замени соответствующую фразу нормы на патологию.',
      'Если параметр не озвучен — оставь пропуск как в шаблоне.'
    ],
    terminology_hints: ''
  };
}