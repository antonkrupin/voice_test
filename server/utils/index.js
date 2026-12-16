import { writeLog, loadProfiles, detectProfile, checkNumbers } from "./utils_common.js";
import * as utilsUzi from './utils_uzi.js';
import * as utilsMammo from './utils_mammo.js';

const HANDLERS = {
    mammography: utilsMammo,
};

export const getHandler = (profile) => HANDLERS[profile?.id] || utilsUzi;

export {
    writeLog,
    loadProfiles,
    detectProfile,
    checkNumbers
};