/** Профиль исследования */
export interface Profile {
  id: string;
  name: string;
  keywords: string[];
  specificRules: string[];
  terminologyHints: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Запись истории распознавания */
export interface HistoryRecord {
  id: number;
  profileId: string | null;
  profileName: string | null;
  patientName: string | null;
  profile: Profile | null;
  ipAddress: string | null;
  cabinet: string;
  speechText: string;
  templateText: string | null;
  resolutionTemplate: string | null;
  filledSlots: Record<string, string> | null;
  pathology: string;
  resolution: string;
  resultResearch: string | null;
  resultResolution: string | null;
  status: string;
  errorMessage: string | null;
  llmModel: string | null;
  responseTimeMs: number;
  createdAt: string;
}

/** Пагинация */
export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** Успешный ответ API */
export interface ApiSuccess<T> {
  success: true;
  data: T;
  pagination?: Pagination;
}

/** Ошибочный ответ API */
export interface ApiError {
  success: false;
  error: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;
