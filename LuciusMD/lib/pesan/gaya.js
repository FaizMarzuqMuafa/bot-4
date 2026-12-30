// Lucius MD - zammsdev
// Gaya teks Lucius: ♛ judul ♛, ⛧ label · isi, ✦ catatan. Semua pesan bot memakai gaya ini.
// Kode fitur warisan Mora (folder LuciusMD/lib/modules) menulis pesan dengan gaya Mora (「 JUDUL 」, ◇ label : isi, garis kutipan ">").
// gaya() mengubahnya jadi gaya Lucius, jadi tidak ada lagi pesan yang terlihat seperti bot Mora. Aman dipanggil berulang.
import { fancy } from './fancy.js'

/** Penanda tak terlihat di awal pesan: perintah dianggap GAGAL (stiker "gagal") */
export const FAIL_MARK = '\u2063'
export const isFailText = (t) => typeof t === 'string' && (t.startsWith(FAIL_MARK) || /^♛ (𝙶𝚊𝚐𝚊𝚕|𝚐𝚊𝚐𝚊𝚕|𝙶𝙰𝙶𝙰𝙻|ɢᴀɢᴀʟ|Gagal) ·/.test(t))

const side = (cfg) => Math.min(9, Math.max(3, cfg?.menu?.lebar > 9 ? 7 : cfg?.menu?.lebar || 7))
export const garis = (cfg, mid = '⛧') => `✦ ${'━'.repeat(side(cfg))} ${mid} ${'━'.repeat(side(cfg))} ✦`

/** ubah satu teks bergaya Mora menjadi gaya Lucius. cfg = { prefix, menu } */
export function gaya(text, cfg = {}) {
  if (typeof text !== 'string' || !text.trim()) return text
  const prefixes = cfg.prefix || ['.']
  const sc = (t) => fancy(t, prefixes, cfg.menu?.smallCaps !== false)
  let mark = ''
  let src = text
  if (src.startsWith(FAIL_MARK)) { mark = FAIL_MARK; src = src.slice(1) }
  const out = src.split('\n').map((raw) => {
    let l = raw.replace(/^>\s?/, '') // buang garis kutipan Mora
    if (/^[━─]{6,}$/.test(l.trim())) return garis(cfg, '♛')
    let m = l.match(/^「\s*(.+?)\s*」$/)
    if (m) return `♛ ${sc(m[1])} ♛`
    m = l.match(/^[◇◈✧]\s?(.*)$/)
    if (m) {
      const body = m[1]
      const i = body.indexOf(' : ')
      return i > 0 ? `⛧ ${sc(body.slice(0, i))} · ${body.slice(i + 3)}` : `⛧ ${body}`
    }
    return l
  })
  return mark + out.join('\n')
}

/** gaya() untuk isi pesan Baileys (text / caption). Objek lain dikembalikan apa adanya. */
export function gayaContent(content, cfg) {
  if (!content || typeof content !== 'object') return content
  let c = content
  for (const k of ['text', 'caption']) {
    if (typeof c[k] === 'string') { const v = gaya(c[k], cfg); if (v !== c[k]) c = { ...c, [k]: v } }
  }
  return c
}
