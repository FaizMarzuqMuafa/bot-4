// Lucius MD - zammsdev
import { spawn } from 'child_process'
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { PATHS } from './paths.js'
import { ensureFfmpeg } from '../modul/Stiker/stk-core.js'

// Satu pintu untuk semua fitur: cari ffmpeg-static / ffmpeg server, kalau tidak ada diunduh otomatis ke <root>/bin.
// Foldernya dimasukkan ke PATH supaya spawn('ffmpeg') di .vidlirik / .auralys ikut memakai binary yang sama.
export async function ffmpegBin() {
  const exe = await ensureFfmpeg()
  const dir = path.dirname(exe)
  if (path.isAbsolute(exe) && !String(process.env.PATH).split(path.delimiter).includes(dir)) process.env.PATH = `${dir}${path.delimiter}${process.env.PATH || ''}`
  return exe
}

/** Jalankan ffmpeg: input Buffer -> output Buffer. args memakai {in} dan {out}. */
export async function ffmpeg(input, ext, args, outExt) {
  const exe = await ffmpegBin()
  fs.mkdirSync(PATHS.cache, { recursive: true })
  const id = crypto.randomBytes(6).toString('hex')
  const inp = path.join(PATHS.cache, `${id}.${ext}`)
  const out = path.join(PATHS.cache, `${id}-out.${outExt}`)
  fs.writeFileSync(inp, input)
  try {
    await new Promise((resolve, reject) => {
      const p = spawn(exe, ['-y', '-loglevel', 'error', ...args.map((a) => a.replace('{in}', inp).replace('{out}', out))], { stdio: ['ignore', 'ignore', 'pipe'] })
      let err = ''
      p.stderr.on('data', (d) => (err += d))
      p.on('error', (e) => reject(new Error(e.code === 'ENOENT' ? 'ffmpeg belum terpasang di server (npm i ffmpeg-static)' : e.message)))
      p.on('close', (c) => (c === 0 ? resolve() : reject(new Error(err.trim().split('\n').pop() || `ffmpeg kode ${c}`))))
      setTimeout(() => { p.kill('SIGKILL'); reject(new Error('ffmpeg terlalu lama')) }, 60_000).unref()
    })
    return fs.readFileSync(out)
  } finally { fs.rmSync(inp, { force: true }); fs.rmSync(out, { force: true }) }
}

/** Jalankan ffmpeg dengan argumen apa adanya (tanpa input/output Buffer). */
export async function ffmpegRun(args, { timeout = 60_000 } = {}) {
  const exe = await ffmpegBin()
  await new Promise((resolve, reject) => {
    const p = spawn(exe, ['-y', '-loglevel', 'error', ...args], { stdio: ['ignore', 'ignore', 'pipe'] })
    let err = ''
    p.stderr.on('data', (d) => (err += d))
    p.on('error', (e) => reject(new Error(e.code === 'ENOENT' ? 'ffmpeg belum terpasang di server (npm i ffmpeg-static)' : e.message)))
    p.on('close', (c) => (c === 0 ? resolve() : reject(new Error(err.trim().split('\n').pop() || `ffmpeg kode ${c}`))))
    setTimeout(() => { p.kill('SIGKILL'); reject(new Error('ffmpeg terlalu lama')) }, timeout).unref()
  })
}
