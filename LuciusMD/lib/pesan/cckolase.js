// Kolase thumbnail template CapCut: 5 kolom, bernomor
import path from 'path'
import { PATHS } from '../inti/paths.js'

const KOLOM = 5, L = 216, T = 336

async function gambar(loadImage, url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(15_000) })
    if (!r.ok) return null
    let buf = Buffer.from(await r.arrayBuffer())
    try { const { default: sharp } = await import('sharp'); buf = await sharp(buf).resize(L, T, { fit: 'cover' }).jpeg().toBuffer() } catch {}
    return await loadImage(buf)
  } catch { return null }
}

export async function kolase(list) {
  const { createCanvas, loadImage, GlobalFonts } = await import('@napi-rs/canvas')
  GlobalFonts.registerFromPath(path.join(PATHS.assets, 'fonts', 'Inter-Bold.otf'), 'LB')
  const c = createCanvas(KOLOM * L, Math.ceil(list.length / KOLOM) * T)
  const g = c.getContext('2d')
  g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, c.width, c.height)
  const foto = await Promise.all(list.map((t) => (t.cover ? gambar(loadImage, t.cover) : null)))
  list.forEach((_, i) => {
    const x = (i % KOLOM) * L, y = Math.floor(i / KOLOM) * T, f = foto[i]
    if (f) {
      const s = Math.max(L / f.width, T / f.height), sw = L / s, sh = T / s
      g.drawImage(f, (f.width - sw) / 2, (f.height - sh) / 2, sw, sh, x + 3, y + 3, L - 6, T - 6)
    } else { g.fillStyle = '#222'; g.fillRect(x + 3, y + 3, L - 6, T - 6) }
    g.fillStyle = '#000'; g.fillRect(x + 8, y + 8, 56, 44)
    g.fillStyle = '#fff'; g.font = '28px LB'; g.textAlign = 'center'; g.fillText(String(i + 1), x + 36, y + 40)
  })
  return c.toBuffer('image/jpeg')
}
