// family100 · sambung kata · tebak gambar (Lucius MD · Zammsdev)
import fs from 'node:fs'
import { pick, profile } from '../inti/kit.js'
import { digits } from '../inti/utils.js'

export const main = new Map() // chat -> permainan
const bersih = (s) => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim()

const FAMILY = JSON.parse(fs.readFileSync(new URL('../../assets/gamedata/family100.json', import.meta.url))).map((x) => [x.soal, x.jawaban])
const GAMBAR = [
  ['🌧️ + 🏠', 'rumah bocor'], ['🐄 + 👦', 'anak sapi'], ['☀️ + 👓', 'kacamata hitam'], ['🏠 + 🤒', 'rumah sakit'], ['🐘 + 🌊', 'gajah laut'],
  ['🍎 + 👁️', 'apel mata'], ['🌙 + 🌕', 'bulan purnama'], ['✉️ + 🩸', 'surat darah'], ['🚂 + 🔥', 'kereta api'], ['👄 + 🌊', 'mulut sungai'],
  ['🐟 + 🐱', 'ikan lele'], ['⭐ + 🌊', 'bintang laut'], ['🍳 + 👁️', 'mata sapi'], ['🦷 + 🏥', 'dokter gigi'], ['📚 + 🐛', 'kutu buku']
]

const hadiah = (ctx, n) => { const u = profile(ctx.db, ctx.sender); u.money = (u.money || 0) + n; u.xp = (u.xp || 0) + Math.ceil(n / 4); ctx.save() }
export function hentikan(chat) { const g = main.get(chat); clearTimeout(g?.timer); return main.delete(chat) }
function waktu(chat, g, ms, fn) { clearTimeout(g.timer); g.timer = setTimeout(async () => { if (main.get(chat) !== g) return; main.delete(chat); await fn().catch(() => {}) }, ms); g.timer.unref?.() }

export function mulai(sock, chat, jenis, sender) {
  if (main.has(chat)) return null
  const g = { jenis }
  main.set(chat, g)
  const say = (text) => sock.sendMessage(chat, { text })
  if (jenis === 'family') {
    const [soal, jawaban] = pick(FAMILY)
    Object.assign(g, { soal, jawaban, ketemu: new Set() })
    waktu(chat, g, 120_000, () => say(`⏰ Waktu habis. Jawaban: ${jawaban.join(', ')}`))
    return `♛ Family 100 ♛\n${soal}\n⛧ ${jawaban.length} jawaban · 120 detik · langsung ketik`
  }
  if (jenis === 'gambar') {
    const [emoji, jawab] = pick(GAMBAR)
    g.jawab = jawab
    waktu(chat, g, 60_000, () => say(`⏰ Waktu habis. Jawabannya: ${jawab}`))
    return `♛ Tebak Gambar ♛\n\n${emoji}\n\n⛧ ${jawab.split(' ').map((w) => w[0] + '_'.repeat(w.length - 1)).join(' ')} · 60 detik`
  }
  const kata = pick(['rumah', 'makan', 'sepatu', 'bintang', 'jalan', 'pulau'])
  Object.assign(g, { kata, terpakai: new Set([kata]), terakhir: '' })
  waktu(chat, g, 60_000, () => say('⏰ Sambung kata selesai.'))
  return `♛ Sambung Kata ♛\nKata awal: *${kata}*\n⛧ Sambung dengan kata berawalan *${kata.slice(-2)}* (60 detik)`
}

export async function cekKata(w) {
  try {
    const r = await fetch(`https://id.wiktionary.org/w/api.php?action=query&format=json&titles=${encodeURIComponent(w)}`, { headers: { 'user-agent': 'LuciusMD/1.0.0 (https://portofolio.zammsdev.biz.id)' }, signal: AbortSignal.timeout(8000) })
    const p = Object.values((await r.json()).query.pages)[0]
    return p.missing === undefined
  } catch { return true } // kamus tidak bisa dihubungi: terima saja
}

export async function consumeGame(ctx) {
  const { from: chat, text, sock, m, sender } = ctx
  const g = main.get(chat)
  if (!g || !text) return false
  const t = bersih(text)
  const tag = `@${digits(sender)}`
  const say = (x) => sock.sendMessage(chat, { text: x, mentions: [sender] }, { quoted: m })
  if (g.jenis === 'family') {
    const j = g.jawaban.find((a) => bersih(a) === t)
    if (!j || g.ketemu.has(j)) return false
    g.ketemu.add(j); hadiah(ctx, 100)
    const sisa = g.jawaban.length - g.ketemu.size
    if (!sisa) hentikan(chat)
    await say(`✅ ${tag}: *${j}* +100${sisa ? ` · sisa ${sisa}` : '\n🏆 Semua terjawab!'}`)
    return true
  }
  if (g.jenis === 'gambar') {
    if (t !== bersih(g.jawab)) return false
    hentikan(chat); hadiah(ctx, 150)
    await say(`✅ ${tag} benar: *${g.jawab}* +150`)
    return true
  }
  if (!/^[a-z]{3,20}$/.test(t) || !t.startsWith(g.kata.slice(-2)) || g.terpakai.has(t) || g.terakhir === sender || g.sibuk) return false
  g.sibuk = true
  const sah = await cekKata(t)
  g.sibuk = false
  if (main.get(chat) !== g) return false
  if (!sah) { await say(`❌ *${t}* tidak ada di kamus.`); return true }
  g.terpakai.add(t); g.kata = t; g.terakhir = sender; hadiah(ctx, 50)
  waktu(chat, g, 60_000, () => sock.sendMessage(chat, { text: `🏆 Pemenang sambung kata: ${tag}`, mentions: [sender] }))
  await say(`✅ *${t}* +50\n⛧ Lanjut: *${t.slice(-2)}*`)
  return true
}
