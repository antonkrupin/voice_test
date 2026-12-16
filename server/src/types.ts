export interface SlotMap {
  [key: string]: string;
}

export interface LLMResponse {
  slots: SlotMap;
  pathology: string;
  resolution: string;
  patientName?: string;
}

export interface ProfileData {
  id: string;
  name: string;
  keywords: string[];
  specificRules: string[];
  terminologyHints: string;
  isActive: boolean;
}

export interface HistoryCreateInput {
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
}