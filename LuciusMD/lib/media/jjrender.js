// Render jedag jedug lokal (ffmpeg). Mengikuti waktu slot template + ketukan lagunya.
// Ini BUKAN mesin Alight Motion / CapCut: efek & teks asli template tidak ikut.
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { spawn } from 'child_process'
import sharp from 'sharp'
import { PATHS } from '../inti/paths.js'
import { ffmpegBin, ffmpegRun } from '../inti/ffmpeg.js'

export const FPS = 30
const MAX_SEC = 60
const even = (n) => Math.max(2, Math.round(n / 2) * 2)

/** Ukuran hasil: rasio template, sisi terpanjang maks 1280 */
export function ukuran(job) {
  const w = job.width || job.slots?.[0]?.width || 720
  const h = job.height || job.slots?.[0]?.height || 1280
  const k = Math.min(1, 1280 / Math.max(w, h))
  return { W: even(w * k), H: even(h * k) }
}

/** Ketukan dari PCM mono 8 kHz: lonjakan energi di atas rata-rata sekitarnya */
export function cariKetukan(pcm, rate = 8000) {
  const hop = Math.round(rate * 0.02)
  const e = []
  for (let i = 0; i + hop * 2 <= pcm.length; i += hop * 2) {
    let s = 0
    for (let j = i; j < i + hop * 2; j += 2) s += (pcm.readInt16LE(j) / 32768) ** 2
    e.push(Math.sqrt(s / hop))
  }
  const naik = e.map((v, i) => Math.max(0, v - (e[i - 1] ?? v)))
  const out = []
  for (let i = 1; i < naik.length - 1; i++) {
    const sekitar = naik.slice(Math.max(0, i - 25), i + 25)
    const rata = sekitar.reduce((a, b) => a + b, 0) / sekitar.length
    const t = (i * hop) / rate
    if (naik[i] > rata * 2.5 && naik[i] > 0.02 && naik[i] >= naik[i - 1] && naik[i] >= naik[i + 1] && t - (out.at(-1) ?? -1) >= 0.3) out.push(t)
  }
  return out
}

/** Susun potongan [{ media, frames }] dari slot template + ketukan */
export function susunPotongan(job, jumlahMedia, ketukan = []) {
  const slots = (job.slots || []).filter((s) => s.startSeconds !== undefined).sort((a, b) => a.startSeconds - b.startSeconds)
  const akhirSlot = Math.max(0, ...slots.map((s) => s.startSeconds + (s.durationSeconds || 0)))
  const total = Math.min(MAX_SEC, job.durationSeconds || akhirSlot || Math.max(8, jumlahMedia * 1.2))
  const urut = job.slots?.length ? job.slots : [{ key: 'a' }]
  let titik = []
  for (const s of slots) if (s.startSeconds < total) titik.push({ t: s.startSeconds, slot: urut.indexOf(s) })
  // template tanpa waktu slot (atau cuma satu titik): bagi mengikuti ketukan / rata
  if (titik.length < 2) {
    const n = urut.length
    const cuts = ketukan.filter((t) => t > 0.3 && t < total - 0.2)
    const daftar = cuts.length >= n - 1 ? [0, ...cuts] : Array.from({ length: Math.max(n, Math.ceil(total / 1.2)) }, (_, i, a) => (i * total) / a.length)
    titik = daftar.map((t, i) => ({ t, slot: i % n }))
  }
  titik[0].t = 0
  // potongan panjang dipecah di ketukan supaya tetap "jedag"
  const hasil = []
  titik.forEach((p, i) => {
    const ujung = titik[i + 1]?.t ?? total
    let awal = p.t
    for (const k of ketukan) if (k > awal + 0.45 && k < ujung - 0.3) { hasil.push({ t: awal, slot: p.slot }); awal = k }
    hasil.push({ t: awal, slot: p.slot })
  })
  return hasil
    .map((p, i) => ({ media: p.slot % jumlahMedia, frames: Math.round((hasil[i + 1]?.t ?? total) * FPS) - Math.round(p.t * FPS) }))
    .filter((p) => p.frames > 0)
}

/** Filter satu potongan: zoom hentak, getar, kilat putih selang-seling */
export function filterPotongan(W, H, i) {
  const gaya = i % 4
  const zoom = gaya === 1 ? '(1.04+0.10*min(t*2,1))' : '(1.04+0.22*exp(-9*t))'
  const getar = gaya === 2 ? 'exp(-7*t)*sin(70*t)' : '0'
  const f = [
    `scale=${W}:${H}:force_original_aspect_ratio=increase`, `crop=${W}:${H}`, `fps=${FPS}`,
    `scale=w='2*trunc(${W}*${zoom}/2)':h='2*trunc(${H}*${zoom}/2)':eval=frame`,
    `crop=${W}:${H}:x='(iw-ow)/2+(iw-ow)/2*${getar}':y='(ih-oh)/2'`
  ]
  if (gaya === 0 || gaya === 3) f.push('fade=t=in:st=0:d=0.14:color=white')
  f.push('setsar=1', 'format=yuv420p')
  return f.join(',')
}

async function pcmDari(file) {
  const exe = await ffmpegBin()
  return new Promise((resolve) => {
    const out = []
    const p = spawn(exe, ['-loglevel', 'error', '-i', file, '-vn', '-ac', '1', '-ar', '8000', '-t', String(MAX_SEC), '-f', 's16le', '-'], { stdio: ['ignore', 'pipe', 'ignore'] })
    p.stdout.on('data', (d) => out.push(d))
    p.on('error', () => resolve(Buffer.alloc(0)))
    p.on('close', () => resolve(Buffer.concat(out)))
    setTimeout(() => p.kill('SIGKILL'), 60_000).unref()
  })
}

async function render({ job, media, audio, onStep = () => {} }) {
  const dir = path.join(PATHS.cache, `jj-${crypto.randomBytes(6).toString('hex')}`)
  fs.mkdirSync(dir, { recursive: true })
  try {
    const { W, H } = ukuran(job)
    const file = []
    for (const [i, m] of media.entries()) {
      const f = path.join(dir, `m${i}.${m.video ? 'mp4' : 'jpg'}`)
      fs.writeFileSync(f, m.video ? m.buf : await sharp(m.buf).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 92 }).toBuffer())
      file.push({ f, video: m.video })
    }
    let lagu = null
    let ketukan = []
    if (audio) {
      lagu = path.join(dir, 'lagu.bin')
      fs.writeFileSync(lagu, audio)
      const pcm = await pcmDari(lagu)
      if (pcm.length) ketukan = cariKetukan(pcm); else lagu = null
    }
    const potongan = susunPotongan(job, media.length, ketukan)
    const daftar = []
    for (const [i, p] of potongan.entries()) {
      const src = file[p.media]
      const out = path.join(dir, `s${String(i).padStart(4, '0')}.mp4`)
      const input = src.video ? ['-stream_loop', '-1', '-i', src.f] : ['-loop', '1', '-framerate', String(FPS), '-i', src.f]
      await ffmpegRun([...input, '-vf', filterPotongan(W, H, i), '-frames:v', String(p.frames), '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-threads', '2', out], { timeout: 180_000 })
      daftar.push(`file '${path.basename(out)}'`)
      if (i % 10 === 9) onStep(i + 1, potongan.length)
    }
    const list = path.join(dir, 'list.txt')
    fs.writeFileSync(list, daftar.join('\n'))
    const hasil = path.join(dir, 'hasil.mp4')
    const detik = (potongan.reduce((a, p) => a + p.frames, 0) / FPS).toFixed(3)
    await ffmpegRun(['-f', 'concat', '-safe', '0', '-i', list, ...(lagu ? ['-i', lagu, '-map', '0:v:0', '-map', '1:a:0', '-af', 'apad', '-c:a', 'aac', '-b:a', '128k'] : []), '-c:v', 'copy', '-t', detik, '-movflags', '+faststart', hasil], { timeout: 180_000 })
    return { video: fs.readFileSync(hasil), detik: Number(detik), W, H, potongan: potongan.length, adaLagu: !!lagu }
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}

// satu render dalam satu waktu supaya RAM panel tidak habis
let antre = Promise.resolve()
export function renderJJ(opts) {
  const p = antre.then(() => render(opts))
  antre = p.catch(() => {})
  return p
}
