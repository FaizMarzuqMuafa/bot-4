// Lucius MD - zammsdev
// Gambar untuk stiker teks (brat, ttp, meme). Utama: @napi-rs/canvas + font bawaan (assets/fonts),
// jadi hasilnya tidak bergantung pada font server. Kalau canvas tidak bisa dimuat: cadangan SVG (lib/stiker.js).
import path from 'path'
import fs from 'fs'
import sharp from 'sharp'
import { PATHS } from '../inti/paths.js'
import { bratPng, textToPng, memeImage } from './stiker.js'

export const BRAT_COLORS = { putih: '#ffffff', hijau: '#8ace00', hitam: '#111111', pink: '#ff8fc7', biru: '#7ab8ff' }
const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim()

let cv = null
let cvErr = null
async function canvas() {
  if (cv) return cv
  if (cvErr) return null
  try {
    const m = await import('@napi-rs/canvas')
    const dir = path.join(PATHS.assets, 'fonts')
    const reg = (file, name) => { const p = path.join(dir, file); if (fs.existsSync(p)) m.GlobalFonts.registerFromPath(p, name) }
    reg('Inter-Medium.otf', 'LuciusMedium')
    reg('Inter-Bold.otf', 'LuciusBold')
    reg('DejaVuSans-Bold.ttf', 'LuciusFallback')
    cv = m
    return cv
  } catch (e) {
    cvErr = String(e?.message || e).split('\n')[0].slice(0, 160)
    console.log('[render] canvas tidak bisa dimuat, pakai cadangan SVG:', cvErr)
    return null
  }
}
export const canvasError = () => cvErr

function wrap(g, text, maxW) {
  const w = (s) => g.measureText(s).width
  const out = []
  for (const para of String(text).split('\n')) {
    let line = ''
    for (const word of para.split(/\s+/).filter(Boolean)) {
      if (w(word) > maxW) { // kata kepanjangan: potong per huruf
        if (line) { out.push(line); line = '' }
        let chunk = ''
        for (const ch of word) { if (w(chunk + ch) > maxW && chunk) { out.push(chunk); chunk = ch } else chunk += ch }
        line = chunk
        continue
      }
      const test = line ? `${line} ${word}` : word
      if (w(test) <= maxW) line = test
      else { out.push(line); line = word }
    }
    out.push(line)
  }
  return out
}

/** ukuran font terbesar yang muat di kotak w x h */
function fit(g, text, { w, h, font, max = 140, min = 20, lineH = 1.15 }) {
  const words = text.split(/\s+/).filter(Boolean)
  for (let size = max; size >= min; size -= 2) {
    g.font = `${size}px ${font}`
    if (words.some((x) => g.measureText(x).width > w)) continue
    const lines = wrap(g, text, w)
    if (lines.length * size * lineH <= h) return { size, lines, lineH }
  }
  g.font = `${min}px ${font}`
  const lines = wrap(g, text, w).slice(0, Math.max(1, Math.floor(h / (min * lineH))))
  return { size: min, lines, lineH }
}

/** Gaya brat: latar polos, teks huruf kecil rata kiri-atas, sedikit blur */
export async function renderBrat(text, { bg = 'putih', size = 512 } = {}) {
  const color = BRAT_COLORS[bg] || BRAT_COLORS.putih
  const ink = bg === 'hitam' ? '#f2f2f2' : '#111111'
  const t = clean(text).toLowerCase().slice(0, 200) || 'brat'
  const c = await canvas()
  if (c) {
    try {
      const pad = Math.round(size * 0.055)
      const cvs = c.createCanvas(size, size)
      const g = cvs.getContext('2d')
      g.fillStyle = color
      g.fillRect(0, 0, size, size)
      const f = fit(g, t, { w: size - pad * 2, h: size - pad * 2, font: 'LuciusMedium', max: Math.round(size * 0.3), min: Math.round(size * 0.06) })
      g.fillStyle = ink
      g.textBaseline = 'top'
      g.font = `${f.size}px LuciusMedium`
      f.lines.forEach((ln, i) => g.fillText(ln, pad, pad + i * f.size * f.lineH))
      return await sharp(cvs.toBuffer('image/png')).blur(1.1).png().toBuffer()
    } catch (e) { console.log('[render] brat canvas gagal, pakai SVG:', e?.message || e) }
  }
  return bratPng(t, { bg: color, fg: ink })
}

/** Brat animasi: kata muncul satu per satu */
export async function renderBratFrames(text, opts = {}) {
  const words = clean(text).split(' ').slice(0, 14)
  const frames = []
  for (let i = 1; i <= words.length; i++) frames.push(await renderBrat(words.slice(0, i).join(' '), opts))
  const last = frames.at(-1)
  for (let i = 0; i < 3; i++) frames.push(last)
  return frames
}

/** Teks tebal berwarna dengan garis tepi hitam (untuk .ttp) */
export async function renderTtp(text, color = '#ffffff', size = 512) {
  const t = clean(text).slice(0, 120) || 'teks'
  const c = await canvas()
  if (c) {
    try {
      const cvs = c.createCanvas(size, size)
      const g = cvs.getContext('2d')
      const pad = 28
      const f = fit(g, t, { w: size - pad * 2, h: size - pad * 2, font: 'LuciusBold', max: 170, min: 30, lineH: 1.1 })
      g.font = `${f.size}px LuciusBold`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.lineJoin = 'round'
      let y = (size - f.lines.length * f.size * f.lineH) / 2 + (f.size * f.lineH) / 2
      for (const ln of f.lines) {
        g.lineWidth = Math.max(6, f.size / 7)
        g.strokeStyle = '#000000'
        g.strokeText(ln, size / 2, y)
        g.fillStyle = color
        g.fillText(ln, size / 2, y)
        y += f.size * f.lineH
      }
      return cvs.toBuffer('image/png')
    } catch (e) { console.log('[render] ttp canvas gagal, pakai SVG:', e?.message || e) }
  }
  return textToPng(t, { color })
}

/** Meme: teks atas & bawah di atas gambar */
export async function renderMeme(imgBuf, top = '', bottom = '') {
  const c = await canvas()
  if (c) {
    try {
      const size = 512
      const base = await sharp(imgBuf, { animated: false, failOn: 'none' }).rotate().resize(size, size, { fit: 'cover' }).png().toBuffer()
      const cvs = c.createCanvas(size, size)
      const g = cvs.getContext('2d')
      g.drawImage(await c.loadImage(base), 0, 0, size, size)
      const draw = (txt, atTop) => {
        const t = clean(txt).toUpperCase()
        if (!t) return
        const pad = 20
        const f = fit(g, t, { w: size - pad * 2, h: size * 0.3, font: 'LuciusBold', max: 64, min: 20, lineH: 1.08 })
        g.font = `${f.size}px LuciusBold`
        g.textAlign = 'center'
        g.textBaseline = 'top'
        g.lineJoin = 'round'
        let y = atTop ? pad : size - pad - f.lines.length * f.size * f.lineH
        for (const ln of f.lines) {
          g.lineWidth = Math.max(5, f.size / 6)
          g.strokeStyle = '#000'
          g.strokeText(ln, size / 2, y)
          g.fillStyle = '#fff'
          g.fillText(ln, size / 2, y)
          y += f.size * f.lineH
        }
      }
      draw(top, true)
      draw(bottom, false)
      return cvs.toBuffer('image/png')
    } catch (e) { console.log('[render] meme canvas gagal, pakai SVG:', e?.message || e) }
  }
  return memeImage(imgBuf, top, bottom)
}
