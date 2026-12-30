import { PATHS } from '../../inti/paths.js';
import { db as data, save as persist } from '../../inti/database.js';
export const db = (name, init) => (data.settings[name] ||= init);
export const save = () => persist();
export const DATA_DIR = PATHS.storage;
