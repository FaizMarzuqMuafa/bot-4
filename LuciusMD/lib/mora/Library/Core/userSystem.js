// Lucius MD - zammsdev | jembatan modul Mora (uang & XP memakai database Lucius)
import { db, save } from '../../../inti/database.js'
import { digits } from '../../../inti/utils.js'
const jid = (ids) => (ids.find((i) => String(i).endsWith('@s.whatsapp.net')) || `${digits(ids.find(Boolean))}@s.whatsapp.net`)
export const findProfile = () => null
const dibayar = new Set()
export function addGameReward(ids, sesi, money = 0, xp = 0) {
  const j = jid(ids), k = sesi + j
  if (dibayar.has(k)) return false
  dibayar.add(k)
  const u = (db.users[j] ||= { cmd: 0, firstSeen: Date.now() })
  u.money = (u.money || 0) + money; u.xp = (u.xp || 0) + (xp || Math.ceil(money / 4))
  save()
  return true
}
