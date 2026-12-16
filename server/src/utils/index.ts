import { checkNumbers, saveHistory, getRequestMeta, writeLog } from './utils_common.js';
import * as utilsUzi from './utils_uzi.js';
import * as utilsMammo from './utils_mammo.js';

export interface ProfileHandler {
  prepareTemplate: (args: { researchTemplate: string; resolutionTemplate: string }) => {
    numberedResearch: string;
    numberedResolution: string;
  };
  assembleResult: (args: {
    numberedResearch: string;
    numberedResolution?: string;
    parsed: { slots: Record<string, string>; pathology: string; resolution: string };
  }) => {
    assembledResearch: string;
    rawResolution: string;
  };
}

const HANDLERS: Record<string, ProfileHandler> = {
  mammography: utilsMammo as unknown as ProfileHandler,
};

export const getHandler = (profileId: string): ProfileHandler =>
  HANDLERS[profileId] || (utilsUzi as unknown as ProfileHandler);

export { checkNumbers, saveHistory, getRequestMeta, writeLog };