import { db, save } from '../../inti/database.js';
export const gd = (jid) => (db.groups[jid] ||= {});
export const gsave = () => save();
