// Penghubung game dari Mora MD ke data & tampilan Lucius
import { db, save } from '../../inti/database.js'
import { startCard as kartuProses } from '../../inti/progress.js'
import luciusConfig from '../../../../settings/config.js'

export const userPart = (j = '') => String(j).split('@')[0].split(':')[0]
export const isPn = (j = '') => String(j).endsWith('@s.whatsapp.net')
export const uniq = (a) => [...new Set(a.filter(Boolean))]
export const bestJid = (ids = []) => ids.find(isPn) || ids.find(Boolean) || ''
export const sameUser = (a = [], b = []) => { const A = new Set(a.filter(Boolean).map(userPart)); return b.filter(Boolean).some((x) => A.has(userPart(x))) }
export const expandIds = (ids = []) => uniq(ids)

const kunci = (ids) => Object.keys(db.users).find((k) => sameUser([k], ids))
// Lucius tidak punya pendaftaran: semua pengguna dianggap terdaftar
export function findProfile(ids = []) {
  if (!ids.length) return null
  const k = kunci(ids)
  return { ids: uniq([...ids, k]), name: db.users[k]?.name || '' }
}
export async function ensureUser() { return true }
export function addGameReward(ids, sesi, money = 0, xp = 0) {
  const k = kunci(ids) || bestJid(ids)
  if (!k) return false
  const u = (db.users[k] ||= { cmd: 0, firstSeen: Date.now() })
  u.gameRewards ||= []
  if (u.gameRewards.includes(sesi)) return false
  u.money = (u.money || 0) + Math.max(0, money)
  u.xp = (u.xp || 0) + Math.max(0, xp)
  u.gameRewards = [...u.gameRewards, sesi].slice(-200)
  save()
  return true
}
export const featureOn = () => true
export const settings = { statusReply: false }
export const config = { botName: luciusConfig.botName, menu: {}, aduAnime: {}, saluran: {} }
export const statusQuote = () => undefined
export const startCard = (ctx, text) => kartuProses({ sock: ctx.sock, from: ctx.jid, config: luciusConfig }, text)
export const card = (judul, baris = []) => [`♛ *${judul}* ♛`, ...baris].map((l) => (l === '' ? '> ⠀' : `> ${l}`)).join('\n')
export async function getCanvas() { try { return await import('@napi-rs/canvas') } catch { return null } }
