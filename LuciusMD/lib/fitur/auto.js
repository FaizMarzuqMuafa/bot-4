// autodl · autostiker · autosholat · giveaway · antimedia (Lucius MD · Zammsdev)
import { db, save } from '../inti/database.js'
import { digits } from '../inti/utils.js'
import { unwrap, groupInfo, downloadMedia, getJson } from '../inti/kit.js'
import { imageToSticker } from '../media/stiker.js'
import { kirimStiker } from '../media/kirimstiker.js'

export const set = (nama) => (db.settings[nama] ||= {})

// ---------- autodl: link video -> perintah downloader yang sudah ada ----------
const LINK = [
  ['tt', /https?:\/\/(?:www\.|vt\.|vm\.|m\.)?tiktok\.com\/\S+/i],
  ['ig', /https?:\/\/(?:www\.)?instagram\.com\/(?:p|reel|reels|tv)\/\S+/i],
  ['fb', /https?:\/\/(?:www\.|web\.|m\.)?(?:facebook\.com\/(?:reel|watch|share)\S*|fb\.watch\/\S+)/i]
]
const terakhirDl = new Map()
export function perintahAutoDl(chat, text) {
  if (!set('autodl')[chat] || !text) return null
  for (const [cmd, re] of LINK) {
    const url = text.match(re)?.[0]
    if (!url) continue
    if (Date.now() - (terakhirDl.get(chat) || 0) < 15_000) return null
    terakhirDl.set(chat, Date.now())
    return `${cmd} ${url}`
  }
  return null
}

// ---------- autostiker ----------
export const _auto = { unduh: downloadMedia }
export async function autoStiker({ sock, m, from, config }) {
  if (!set('autostiker')[from]) return false
  const msg = unwrap(m.message)
  if (!msg?.imageMessage || msg.imageMessage.caption) return false
  try {
    const buf = await _auto.unduh(sock, { type: 'imageMessage', node: msg.imageMessage, wrap: { key: m.key, message: msg } })
    await kirimStiker({ sock, from, m, config }, await imageToSticker(buf, config.sticker))
  } catch (e) { console.log('[autostiker]', e?.message || e) }
  return true
}

// ---------- antimedia ----------
const JENIS = { stiker: 'stickerMessage', foto: 'imageMessage', video: 'videoMessage', audio: 'audioMessage', dokumen: 'documentMessage' }
export const jenisMedia = Object.keys(JENIS)
export async function antiMedia(ctx) {
  const aturan = set('antimedia')[ctx.from]
  if (!aturan?.length || !ctx.isGroup || ctx.isOwner) return false
  const msg = unwrap(ctx.m.message)
  const kena = aturan.find((j) => msg?.[JENIS[j]])
  if (!kena) return false
  try {
    const info = await groupInfo(ctx)
    if (!info.isBotAdmin || info.isAdmin) return false
    await ctx.sock.sendMessage(ctx.from, { delete: ctx.m.key })
    return true
  } catch { return false }
}

// ---------- autosholat ----------
const jadwal = new Map() // kota|tanggal -> data
const WAKTU = [['Fajr', 'Subuh'], ['Dhuhr', 'Dzuhur'], ['Asr', 'Ashar'], ['Maghrib', 'Maghrib'], ['Isha', 'Isya']]
export async function ambilSholat(kota) {
  const hari = new Date().toISOString().slice(0, 13)
  const k = `${kota.toLowerCase()}|${hari.slice(0, 10)}`
  if (!jadwal.has(k)) {
    const d = (await getJson(`https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(kota)}&country=Indonesia&method=20`)).data
    jadwal.set(k, { t: d.timings, zona: d.meta?.timezone || 'Asia/Jakarta' })
    if (jadwal.size > 200) jadwal.delete(jadwal.keys().next().value)
  }
  return jadwal.get(k)
}
const jam = (zona, now) => new Intl.DateTimeFormat('en-GB', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now)

// ---------- giveaway ----------
export async function undi(sock, chat) {
  const g = set('giveaway')[chat]
  if (!g) return
  delete set('giveaway')[chat]; save()
  const peserta = [...g.peserta]
  if (!peserta.length) return sock.sendMessage(chat, { text: `🎁 Giveaway *${g.hadiah}* selesai, tidak ada peserta.` })
  const menang = []
  while (peserta.length && menang.length < g.pemenang) menang.push(peserta.splice(Math.floor(Math.random() * peserta.length), 1)[0])
  await sock.sendMessage(chat, { text: `🎉 *Giveaway selesai*\n⛧ Hadiah · ${g.hadiah}\n⛧ Pemenang · ${menang.map((j) => `@${digits(j)}`).join(', ')}`, mentions: menang })
}

const sudah = new Set()
export async function tick(sock, now = new Date()) {
  for (const [chat, g] of Object.entries(set('giveaway'))) if (g.sampai <= now.getTime()) await undi(sock, chat).catch(() => {})
  for (const [chat, kota] of Object.entries(set('autosholat'))) {
    try {
      const { t, zona } = await ambilSholat(kota)
      const sekarang = jam(zona, now)
      const w = WAKTU.find(([k]) => String(t[k]).slice(0, 5) === sekarang)
      const tanda = `${chat}|${now.toISOString().slice(0, 10)}|${w?.[0]}`
      if (!w || sudah.has(tanda)) continue
      sudah.add(tanda)
      await sock.sendMessage(chat, { text: `🕌 Waktunya *${w[1]}* untuk ${kota} dan sekitarnya (${sekarang}).` })
    } catch (e) { console.log('[autosholat]', e?.message || e) }
  }
}
export function mulaiTick(sock) {
  clearInterval(globalThis.__luciusAuto)
  globalThis.__luciusAuto = setInterval(() => tick(sock).catch((e) => console.log('[auto]', e?.message || e)), 20_000)
  globalThis.__luciusAuto.unref?.()
}
