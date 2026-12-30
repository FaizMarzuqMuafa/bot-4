// Stiker animasi & konversi (Lucius MD · Zammsdev)
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import sharp from 'sharp'
import { PATHS } from '../inti/paths.js'
import { ffmpegRun } from '../inti/ffmpeg.js'
import { framesToWebp, esc, wrapText } from './stiker.js'

const tmp = (p) => path.join(PATHS.cache, `${p}-${crypto.randomBytes(6).toString('hex')}`)
const WARNA = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00c7ff', '#5856d6', '#ff2d92']

export function frameTeks(teks) {
  const lines = wrapText(teks, 12).slice(0, 6)
  const size = Math.floor(Math.min(120, 470 / (Math.max(...lines.map((l) => l.length), 1) * 0.72), 470 / (lines.length * 1.2)))
  const y0 = 256 - ((lines.length - 1) * size * 1.15) / 2 + size * 0.34
  return Promise.all(WARNA.map((w) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><g font-family="DejaVu Sans" font-weight="bold" font-size="${size}" fill="${w}" stroke="#000" stroke-width="${size / 11}" paint-order="stroke">${lines.map((l, i) => `<text x="256" y="${y0 + i * size * 1.15}" text-anchor="middle">${esc(l)}</text>`).join('')}</g></svg>`)).png().toBuffer()))
}

export async function frameEfek(buf, efek, n = 12) {
  const bening = { r: 0, g: 0, b: 0, alpha: 0 }
  const dasar = await sharp(buf).rotate().resize(360, 360, { fit: 'contain', background: bening }).ensureAlpha().png().toBuffer()
  const out = []
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2
    let img = sharp(dasar)
    let x = 0
    let y = 0
    if (efek === 'putar') img = img.rotate((i * 360) / n, { background: bening })
    if (efek === 'goyang') { x = Math.round(Math.sin(t * 2) * 45); y = Math.round(Math.cos(t * 3) * 18) }
    if (efek === 'zoom') img = img.resize(Math.round(360 * (1 + 0.35 * Math.sin(t / 2))))
    const { data, info } = await img.png().toBuffer({ resolveWithObject: true })
    // gambar yang lebih besar dari kanvas dipotong tengah dulu
    const w = Math.min(info.width, 512)
    const h = Math.min(info.height, 512)
    const isi = await sharp(data).extract({ left: Math.floor((info.width - w) / 2), top: Math.floor((info.height - h) / 2), width: w, height: h }).png().toBuffer()
    out.push(await sharp({ create: { width: 512, height: 512, channels: 4, background: bening } }).composite([{ input: isi, left: Math.max(0, Math.min(512 - w, Math.round((512 - w) / 2) + x)), top: Math.max(0, Math.min(512 - h, Math.round((512 - h) / 2) + y)) }]).png().toBuffer())
  }
  return out
}

export const keWebp = (frames, fps) => framesToWebp(ffmpegRun, frames, tmp('anim'), { fps })

/** stiker WebP animasi -> MP4 (ffmpeg tidak bisa membaca webp animasi, jadi frame dibongkar pakai sharp) */
export async function webpKeMp4(buf) {
  const meta = await sharp(buf, { animated: true }).metadata()
  const n = meta.pages || 1
  if (n < 2) throw new Error('itu stiker diam, bukan stiker bergerak')
  const dir = tmp('tovideo')
  fs.mkdirSync(dir, { recursive: true })
  try {
    const delay = meta.delay || []
    const daftar = []
    for (let i = 0; i < Math.min(n, 200); i++) {
      const f = path.join(dir, `f${i}.png`)
      await sharp(buf, { page: i }).flatten({ background: '#000' }).png().toFile(f)
      daftar.push(`file 'f${i}.png'\nduration ${Math.max(20, delay[i] || 100) / 1000}`)
    }
    const list = path.join(dir, 'list.txt')
    fs.writeFileSync(list, daftar.join('\n'))
    const out = path.join(dir, 'out.mp4')
    await ffmpegRun(['-f', 'concat', '-safe', '0', '-i', list, '-vf', 'fps=30,scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:-1:-1,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-movflags', '+faststart', out])
    return fs.readFileSync(out)
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}
