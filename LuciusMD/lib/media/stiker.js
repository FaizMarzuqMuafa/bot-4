// Lucius MD - zammsdev
// Pembuat stiker WhatsApp: gambar -> WebP 512x512 + metadata paket (EXIF) tanpa ffmpeg.
import sharp from 'sharp'
import crypto from 'crypto'

/** Metadata stiker (nama paket & pembuat) dalam format EXIF yang dibaca WhatsApp */
export function exifBlock(pack, author) {
  const json = Buffer.from(JSON.stringify({
    'sticker-pack-id': crypto.randomBytes(16).toString('hex'),
    'sticker-pack-name': String(pack || ''),
    'sticker-pack-publisher': String(author || ''),
    emojis: ['✨']
  }), 'utf-8')
  const head = Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00])
  head.writeUInt32LE(json.length, 14)
  return Buffer.concat([head, json])
}

const chunk = (tag, data) => {
  const pad = data.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)
  const h = Buffer.alloc(8)
  h.write(tag, 0, 'ascii')
  h.writeUInt32LE(data.length, 4)
  return Buffer.concat([h, data, pad])
}

/** Tempel chunk EXIF ke file WebP (naikkan ke format VP8X bila perlu) */
export function injectExif(webp, pack, author) {
  if (webp.subarray(0, 4).toString() !== 'RIFF' || webp.subarray(8, 12).toString() !== 'WEBP') throw new Error('bukan file webp')
  const chunks = []
  for (let i = 12; i + 8 <= webp.length;) {
    const tag = webp.subarray(i, i + 4).toString('ascii')
    const len = webp.readUInt32LE(i + 4)
    chunks.push({ tag, data: webp.subarray(i + 8, i + 8 + len) })
    i += 8 + len + (len % 2)
  }
  let vp8x = chunks.find((c) => c.tag === 'VP8X')
  const rest = chunks.filter((c) => c.tag !== 'VP8X' && c.tag !== 'EXIF')
  if (vp8x) {
    vp8x = Buffer.from(vp8x.data)
  } else {
    // ukuran kanvas dari bitstream: pakai kanvas 512x512 (sticker selalu 512)
    vp8x = Buffer.alloc(10)
    vp8x.writeUIntLE(512 - 1, 4, 3)
    vp8x.writeUIntLE(512 - 1, 7, 3)
    if (rest.some((c) => c.tag === 'ALPH')) vp8x[0] |= 0x10
  }
  vp8x[0] |= 0x08 // flag: ada EXIF
  const body = Buffer.concat([chunk('VP8X', vp8x), ...rest.map((c) => chunk(c.tag, c.data)), chunk('EXIF', exifBlock(pack, author))])
  const head = Buffer.alloc(12)
  head.write('RIFF', 0, 'ascii')
  head.writeUInt32LE(body.length + 4, 4)
  head.write('WEBP', 8, 'ascii')
  return Buffer.concat([head, body])
}

/** gambar apa pun -> stiker. mode: 'contain' (utuh, ada ruang kosong) | 'cover' (penuh, dipotong) */
export async function imageToSticker(buf, { pack, author, mode = 'contain', quality = 80 } = {}) {
  const webp = await sharp(buf, { animated: false })
    .resize(512, 512, { fit: mode, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality, effort: 4 })
    .toBuffer()
  return injectExif(webp, pack, author)
}

export const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Bungkus teks jadi baris-baris (perkiraan lebar karakter) */
export function wrapText(text, maxChars) {
  const lines = []
  let cur = ''
  for (const w of String(text).split(/\s+/).filter(Boolean)) {
    if ((cur + ' ' + w).trim().length > maxChars && cur) { lines.push(cur); cur = w } else cur = (cur + ' ' + w).trim()
  }
  if (cur) lines.push(cur)
  return lines
}

/** Ukuran font yang muat: dibatasi tinggi (jumlah baris) DAN lebar (baris terpanjang). k = lebar rata-rata huruf / ukuran font */
const fitSize = (lines, { cap, min = 22, area = 456, k = 0.66, lineH = 1.15 }) => {
  const longest = Math.max(...lines.map((l) => l.length), 1)
  return Math.max(min, Math.floor(Math.min(cap, area / (longest * k), area / (lines.length * lineH))))
}

/** Teks -> gambar PNG transparan (untuk .ttp) */
export async function textToPng(text, { color = '#ffffff', stroke = '#000000' } = {}) {
  const lines = wrapText(text, 14).slice(0, 8)
  const size = fitSize(lines, { cap: 130, k: 0.72 })
  const lh = size * 1.15
  const top = 256 - ((lines.length - 1) * lh) / 2 + size * 0.32
  const tspans = lines.map((l, i) => `<text x="256" y="${top + i * lh}" text-anchor="middle">${esc(l)}</text>`).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><g font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="${size}" fill="${color}" stroke="${stroke}" stroke-width="${size / 10}" paint-order="stroke">${tspans}</g></svg>`
  return sharp(Buffer.from(svg)).png().toBuffer()
}

/** Gaya "brat": latar putih/hijau, teks huruf kecil hitam, agak blur */
export async function bratPng(text, { bg = '#ffffff', fg = '#000000', blur = 1.2 } = {}) {
  const lines = wrapText(String(text).toLowerCase(), 16).slice(0, 10)
  const size = fitSize(lines, { cap: 96, area: 440, k: 0.6, lineH: 1.12 })
  const lh = size * 1.12
  const tspans = lines.map((l, i) => `<text x="36" y="${56 + size * 0.8 + i * lh}">${esc(l)}</text>`).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="${bg}"/><g font-family="DejaVu Sans, Arial, sans-serif" font-size="${size}" fill="${fg}">${tspans}</g></svg>`
  return sharp(Buffer.from(svg)).blur(blur).png().toBuffer()
}

/** Teks atas & bawah di atas gambar (meme) */
export async function memeImage(buf, top, bottom) {
  const base = await sharp(buf).resize(512, 512, { fit: 'cover' }).png().toBuffer()
  const mk = (t, y) => {
    const lines = wrapText(String(t).toUpperCase(), 18).slice(0, 3)
    const size = fitSize(lines, { cap: 56, min: 24, area: 480, k: 0.74, lineH: 1.1 * 3.4 })
    const lh = size * 1.25
    const y0 = y === 'top' ? size + 12 : 512 - 18 - (lines.length - 1) * lh
    return lines.map((l, i) => `<text x="256" y="${y0 + i * lh}" text-anchor="middle" font-size="${size}">${esc(l)}</text>`).join('')
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><g font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" fill="#fff" stroke="#000" stroke-width="4" paint-order="stroke">${top ? mk(top, 'top') : ''}${bottom ? mk(bottom, 'bottom') : ''}</g></svg>`
  return sharp(base).composite([{ input: Buffer.from(svg) }]).png().toBuffer()
}

/**
 * Video / GIF -> WebP animasi dengan ukuran <= ~950 KB (batas stiker WhatsApp ~1 MB).
 * Dicoba dari kualitas terbaik ke paling hemat; "-fs" TIDAK dipakai karena memotong file jadi rusak.
 * ffmpegFn = fungsi ffmpeg(input, ext, args, outExt) dari lib/ffmpeg.js
 */
export async function videoToWebp(ffmpegFn, buf, { ext = 'mp4', full = false, maxSec = 8, budget = 950_000 } = {}) {
  const ladder = [[15, 60, 512], [12, 45, 512], [10, 35, 448], [8, 28, 384], [6, 20, 320]]
  let last
  for (const [fps, q, side] of ladder) {
    const fit = full ? `scale=${side}:${side}:force_original_aspect_ratio=increase,crop=${side}:${side}` : `scale=${side}:${side}:force_original_aspect_ratio=decrease,pad=${side}:${side}:-1:-1:color=0x00000000`
    last = await ffmpegFn(buf, ext, ['-i', '{in}', '-t', String(maxSec), '-vf', `fps=${fps},${fit},format=rgba`, '-an', '-c:v', 'libwebp', '-lossless', '0', '-compression_level', '4', '-q:v', String(q), '-loop', '0', '-preset', 'default', '{out}'], 'webp')
    if (last.length <= budget) return last
  }
  if (last && last.length <= 1_000_000) return last
  throw new Error('stiker animasi masih terlalu besar, coba video yang lebih pendek')
}

/** Kumpulan frame PNG -> WebP animasi (untuk .bratanim). ffmpegRun = fungsi dari lib/ffmpeg.js, dir = folder sementara. */
export async function framesToWebp(ffmpegRun, frames, dir, { fps = 3, budget = 950_000 } = {}) {
  const fs = await import('fs')
  const path = await import('path')
  fs.mkdirSync(dir, { recursive: true })
  try {
    frames.forEach((b, i) => fs.writeFileSync(path.join(dir, `f${String(i).padStart(3, '0')}.png`), b))
    const out = path.join(dir, 'out.webp')
    for (const q of [70, 50, 35]) {
      await ffmpegRun(['-framerate', String(fps), '-i', path.join(dir, 'f%03d.png'), '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000', '-c:v', 'libwebp', '-lossless', '0', '-q:v', String(q), '-loop', '0', '-preset', 'default', '-an', out])
      const res = fs.readFileSync(out)
      if (res.length <= budget) return res
    }
    throw new Error('stiker animasi terlalu besar')
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}
