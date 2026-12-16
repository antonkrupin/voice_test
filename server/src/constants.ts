import 'dotenv/config';

export const API_URL = process.env.API_URL || 'http://localhost:1235/v1/chat/completions';
export const MODEL_NAME = process.env.MODEL_NAME || 'qwen3-4b-instruct-2507';
export const PORT = Number(process.env.PORT) || 3000;

export const CABINETS_MAP: Record<string, string> = {
  '127.0.0.1': 'Сервер (Локальный ПК)',
  '::1': 'Сервер (Локальный ПК)',
  '192.168.1.99': 'Тестовый ПК из Локалки',
};