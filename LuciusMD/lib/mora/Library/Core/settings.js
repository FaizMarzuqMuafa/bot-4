// Lucius MD - zammsdev | jembatan modul Mora
import config from '../../../modul/Core/config.js'
import { db, save } from '../../../inti/database.js'
// pengaturan fitur pindahan (saluran tujuan, label saluran, dll) ikut tersimpan di database/setting
const kotak = () => (db.settings.mora ||= {})
export const settings = new Proxy({}, {
  get: (_, k) => kotak()[k],
  set: (_, k, v) => { kotak()[k] = v; return true }
})
export const saveSettings = () => save()
export const menuPref = () => undefined
export const prefixes = () => config.prefix || ['.']
export const globalPrefixes = prefixes
export const mainPrefix = () => prefixes()[0]
