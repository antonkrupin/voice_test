import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { CABINETS_MAP } from '../constants.js';
import prisma from '../db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const writeLog = (req: any, status: string, details = '') => {
  const rawIp = req.ip || req.socket?.remoteAddress || 'unknown';
  const cleanIp = String(rawIp).replace('::ffff:', '');
  const cabinet = (CABINETS_MAP as Record<string, string>)[cleanIp] || 'ПК в сети';
  const time = new Date().toLocaleString('ru-RU');
  const line = `[${time}] | IP: ${cleanIp} (${cabinet}) | ${status} | ${details}\n`;

  console.log(line.trim());
  fs.appendFileSync(path.join(__dirname, '..', '..', 'audit.log'), line, 'utf-8');
};

export const getRequestMeta = (req: any) => {
  const rawIp = req.ip || req.socket?.remoteAddress || 'unknown';
  const cleanIp = String(rawIp).replace('::ffff:', '');
  const cabinet = (CABINETS_MAP as Record<string, string>)[cleanIp] || 'ПК в сети';
  return { ip: cleanIp, cabinet };
};

export const checkNumbers = (speechText: string, outputText: string, templateText = '') => {
  if (!outputText || typeof outputText !== 'string') return '';

  const cleanedSpeech = String(speechText || '')
    .replace(/(\d+)\s*(?:и|запятая|точка|,|\.)\s*(\d+)/gi, '$1.$2');

  const extractNums = (str: string) =>
    (String(str || '').match(/\d+(?:[.,]\d+)?/g) || []).map((n) => parseFloat(n.replace(',', '.')));

  const spokenNumbers = extractNums(cleanedSpeech);
  const templateNumbers = extractNums(templateText);
  const outputNumbers = extractNums(outputText);

  const suspicious = outputNumbers.filter((num) => {
    const inTemplate = templateNumbers.includes(num);
    const directMatch = spokenNumbers.includes(num);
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

export const saveHistory = async ({
  profileId,
  profileName,
  patientName,
  ipAddress,
  cabinet,
  speechText,
  templateText,
  resolutionTemplate,
  filledSlots,
  pathology,
  resolution,
  resultResearch,
  resultResolution,
  status,
  errorMessage,
  llmModel,
  responseTimeMs,
}: {
  profileId?: string | null;
  profileName: string | null;
  patientName?: string | null;
  ipAddress: string;
  cabinet: string;
  speechText: string;
  templateText?: string | null;
  resolutionTemplate?: string | null;
  filledSlots: Record<string, string>;
  pathology?: string;
  resolution?: string;
  resultResearch?: string | null;
  resultResolution?: string | null;
  status: string;
  errorMessage?: string | null;
  llmModel?: string | null;
  responseTimeMs?: number;
}) => {
  try {
    const safeProfileId = profileId && profileId !== 'generic' ? profileId : null;
    await prisma.recognitionHistory.create({
      data: {
        profileId: safeProfileId,
        profileName,
        patientName: patientName || '',
        ipAddress,
        cabinet,
        speechText,
        templateText: templateText || null,
        resolutionTemplate: resolutionTemplate || null,
        filledSlots: filledSlots || {},
        pathology: pathology || '',
        resolution: resolution || '',
        resultResearch: resultResearch || null,
        resultResolution: resultResolution || null,
        status,
        errorMessage: errorMessage || null,
        llmModel: llmModel || null,
        responseTimeMs: responseTimeMs || 0,
      },
    });
  } catch (err) {
    console.error('❌ Ошибка сохранения истории:', err);
  }
};