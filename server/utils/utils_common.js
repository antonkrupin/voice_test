import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { CABINETS_MAP } from '../constants.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
  const profilesDir = path.join(__dirname, '..', 'profiles');
  if (!fs.existsSync(profilesDir)) {
    return { id: 'generic', name: 'Общий', systemRules: '', pathologyHints: '', slotExamples: '', pathologyMap: [] };
  }

  const files = fs.readdirSync(profilesDir).filter(f => f.endsWith('.json'));
  const lowerTemplate = templateText.toLowerCase();

  let bestProfile = null;
  let maxScore = 0;

  for (const file of files) {
    try {
      const profile = JSON.parse(fs.readFileSync(path.join(profilesDir, file), 'utf-8'));
      const keywords = profile.keywords || [];
      let score = 0;
      for (const kw of keywords) {
        if (lowerTemplate.includes(kw.toLowerCase())) score++;
      }
      if (score > maxScore) {
        maxScore = score;
        bestProfile = profile;
      }
    } catch (err) {
      console.error(`Ошибка чтения профиля ${file}:`, err.message);
    }
  }

  return bestProfile || {
    id: 'generic',
    name: 'Общий протокол',
    systemRules: '',
    pathologyHints: '',
    slotExamples: '',
    pathologyMap: []
  };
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

export const writeLog = (req, status, details = '') => {
    const rawIp = req.ip || req.socket.remoteAddress || 'unknown';
    const cleanIp = rawIp.replace('::ffff:', '');
    const cabinet = CABINETS_MAP[cleanIp] || 'ПК в сети';
    const time = new Date().toLocaleString('ru-RU');
    const line = `[${time}] | IP: ${cleanIp} (${cabinet}) | ${status} | ${details}\n`;
    
    console.log(line.trim());
    fs.appendFileSync(path.join(__dirname, 'audit.log'), line, 'utf-8');
}