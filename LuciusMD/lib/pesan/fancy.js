// Teks tampilan monospace (karakter Unicode, bukan font).
// Command (.ping), mention, link, email, dan kode dibiarkan asli supaya tetap bisa disalin / diketik.
const PLAIN_AZ = 'abcdefghijklmnopqrstuvwxyz'
const SMALL = [...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ'] // hanya untuk .smallcap

export const smallCaps = (t) => String(t).replace(/[a-z]/g, (c) => SMALL[PLAIN_AZ.indexOf(c)])
export const mono = (t) => String(t).replace(/[A-Za-z0-9]/g, (c) => {
  const n = c.charCodeAt(0)
  return String.fromCodePoint(n >= 97 ? 0x1d68a + n - 97 : n >= 65 ? 0x1d670 + n - 65 : 0x1d7f6 + n - 48)
})

export function fancy(text, prefixes = ['.'], on = true) {
  if (!on) return text
  const keep = (w) => w.includes('@') || w.includes('://') || /\d{7,}|[A-Z]{2,}-[A-Z0-9]{3,}|\w\.(com|id|net|org|js)\b/.test(w) || prefixes.some((p) => p && w.startsWith(p))
  return String(text)
    .split('\n')
    .map((line) => line.split(/(\s+)/).map((w) => (keep(w) ? w : mono(w))).join(''))
    .join('\n')
}

// Huruf kecil melayang (ᴸᵁᶜᴵᵁˢ) untuk watermark
const SUP = [...'ᴬᴮᶜᴰᴱᶠᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᵠᴿˢᵀᵁⱽᵂˣʸᶻ']
export const superscript = (t) =>
  [...String(t)].map((ch) => { const i = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(ch.toUpperCase()); return i >= 0 ? SUP[i] : ch }).join('')

// Watermark: huruf kapital biasa semua (LUCIUS MD), sama besar di semua font
export const watermark = (config) => String(config.botName || '').toUpperCase()
