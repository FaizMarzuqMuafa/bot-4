// Lucius MD - zammsdev | Status permainan bersama (soal aktif per chat, hadiah, cooldown)
import { profile, idr } from '../inti/kit.js'

export const active = new Map() // chat -> permainan yang sedang jalan
export const TTL = 90_000
export const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '')
export const live = (chat) => { const g = active.get(chat); if (g && g.until < Date.now()) { active.delete(chat); return null } return g }
export function reward(ctx, n, who = ctx.sender) {
  const u = profile(ctx.db, who)
  u.money = (u.money || 0) + n
  u.xp = (u.xp || 0) + Math.ceil(n / 4)
  ctx.save()
}
/** Cooldown per pengguna per kegiatan. Return sisa detik (0 = boleh). */
export function cooldown(ctx, key, seconds) {
  const u = profile(ctx.db, ctx.sender)
  u.cd ||= {}
  const left = Math.ceil(((u.cd[key] || 0) + seconds * 1000 - Date.now()) / 1000)
  if (left > 0) return left
  u.cd[key] = Date.now()
  ctx.save()
  return 0
}
export const dur = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} jam ${Math.floor((s % 3600) / 60)} menit` : s >= 60 ? `${Math.floor(s / 60)} menit ${s % 60} detik` : `${s} detik`)
export { idr }
