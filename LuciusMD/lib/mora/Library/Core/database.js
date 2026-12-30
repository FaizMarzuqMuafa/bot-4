// Lucius MD - zammsdev | jembatan modul Mora
export { db, save } from '../../../modul/Core/database.js'
export { save as saveNow } from '../../../modul/Core/database.js'
import { db as data } from '../../../inti/database.js'
import { PATHS } from '../../../inti/paths.js'
export const DATA_DIR = PATHS.storage
export const scopes = (p) => Object.keys(data.settings).filter((k) => k.startsWith(p + '/')).map((k) => k.slice(p.length + 1))
