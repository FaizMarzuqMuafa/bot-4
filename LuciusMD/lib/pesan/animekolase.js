// Kolase poster anime: 4 kolom, bernomor, judul di bawah tiap poster
import path from 'path'
import { PATHS } from '../inti/paths.js'

const L = 270, T = 380, KEPALA = 96, JARAK = 12

async function gambar(loadImage, url) {
  try {
    const r = await fetch(new URL(url, 'https://ylnime.com/'), { signal: AbortSignal.timeout(12_000), headers: { 'user-agent': 'Mozilla/5.0' } })
    if (!r.ok) return null
    let buf = Buffer.from(await r.arrayBuffer())
    try { const { default: sharp } = await import('sharp'); buf = await sharp(buf).resize(L, T, { fit: 'cover' }).jpeg().toBuffer() } catch {}
    return await loadImage(buf)
  } catch { return null }
}

/** potong judul jadi maksimal 2 baris selebar `max` */
function baris(g, teks, max) {
  const out = ['']
  for (const kata of String(teks).split(/\s+/)) {
    const i = out.length - 1, coba = out[i] ? `${out[i]} ${kata}` : kata
    if (g.measureText(coba).width <= max || !out[i]) out[i] = coba
    else out.push(kata)
  }
  const hasil = out.slice(0, 2)
  if (out.length > 2) hasil[1] += '…'
  return hasil.map((s) => {
    if (g.measureText(s).width <= max) return s
    while (s && g.measureText(s + '…').width > max) s = s.slice(0, -1)
    return s + '…'
  })
}

export async function kolaseAnime(list, judul = 'ANIME') {
  const { createCanvas, loadImage, GlobalFonts } = await import('@napi-rs/canvas')
  GlobalFonts.registerFromPath(path.join(PATHS.assets, 'fonts', 'Inter-Bold.otf'), 'LB')
  const kolom = Math.min(4, Math.max(2, list.length))
  const W = kolom * (L + JARAK) + JARAK
  const c = createCanvas(W, KEPALA + Math.ceil(list.length / kolom) * (T + JARAK) + JARAK)
  const g = c.getContext('2d')
  g.fillStyle = '#0b0a0d'; g.fillRect(0, 0, c.width, c.height)
  g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '38px LB'
  g.fillText(baris(g, judul.toUpperCase(), W - 40)[0], W / 2, 58)
  g.fillStyle = '#b3122e'; g.fillRect(W / 2 - 60, 74, 120, 5)

  const foto = await Promise.all(list.map((a) => (a.cover || a.banner ? gambar(loadImage, a.cover || a.banner) : null)))
  list.forEach((a, i) => {
    const x = JARAK + (i % kolom) * (L + JARAK), y = KEPALA + Math.floor(i / kolom) * (T + JARAK), f = foto[i]
    g.fillStyle = '#1d1b22'; g.fillRect(x, y, L, T)
    if (f) {
      const s = Math.max(L / f.width, T / f.height), sw = L / s, sh = T / s
      g.drawImage(f, (f.width - sw) / 2, (f.height - sh) / 2, sw, sh, x, y, L, T)
    }
    const gelap = g.createLinearGradient(0, y + T - 140, 0, y + T)
    gelap.addColorStop(0, 'rgba(0,0,0,0)'); gelap.addColorStop(0.55, 'rgba(0,0,0,.85)'); gelap.addColorStop(1, 'rgba(0,0,0,.96)')
    g.fillStyle = gelap; g.fillRect(x, y + T - 140, L, 140)
    g.fillStyle = '#b3122e'; g.fillRect(x, y, 62, 48)
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '28px LB'; g.fillText(String(i + 1), x + 31, y + 34)
    g.font = '21px LB'
    const t = baris(g, a.title, L - 20)
    t.forEach((s, n) => g.fillText(s, x + L / 2, y + T - 14 - (t.length - 1 - n) * 27))
  })
  return c.toBuffer('image/jpeg', 88)
}
