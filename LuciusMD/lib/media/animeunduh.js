// Unduh video episode ke file sementara. Server dicoba berurutan: server 1 dulu, cadangan kalau gagal.
import fs from 'fs'
import path from 'path'
import { pipeline } from 'stream/promises'
import { Readable, Transform } from 'stream'
import { PATHS } from '../inti/paths.js'
import { assertPublicUrl } from '../inti/kit.js'

async function buka(url, signal) {
  let cur = url
  for (let i = 0; i < 6; i++) {
    await assertPublicUrl(cur)
    const r = await fetch(cur, { redirect: 'manual', signal, headers: { 'user-agent': 'Mozilla/5.0', referer: 'https://ylnime.com/' } })
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { cur = new URL(r.headers.get('location'), cur).href; continue }
    if (!r.ok) throw new Error(`server membalas ${r.status}`)
    if (/text\/html|mpegurl/i.test(r.headers.get('content-type') || '')) throw new Error('link bukan file video')
    return r
  }
  throw new Error('terlalu banyak pengalihan')
}

/** return { file, size }. File wajib dihapus pemanggil. */
export async function unduhVideo(streams, { maxMB = 400, onPersen } = {}) {
  const max = maxMB * 1024 * 1024
  const besar = () => Object.assign(new Error(`video lebih dari ${maxMB} MB`), { besar: true })
  fs.mkdirSync(PATHS.cache, { recursive: true })
  let galat = new Error('tidak ada server mp4')
  for (const s of streams.filter((x) => x.url && x.type !== 'hls')) {
    const file = path.join(PATHS.cache, `anime-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.mp4`)
    try {
      const r = await buka(s.url, AbortSignal.timeout(10 * 60_000))
      const total = Number(r.headers.get('content-length') || 0)
      if (total > max) { await r.body?.cancel(); throw besar() }
      let size = 0
      const hitung = new Transform({
        transform(chunk, _, cb) {
          size += chunk.length
          if (size > max) return cb(besar())
          if (total) onPersen?.(Math.floor((size / total) * 100))
          cb(null, chunk)
        }
      })
      await pipeline(Readable.fromWeb(r.body), hitung, fs.createWriteStream(file))
      if (size < 200_000) throw new Error('file rusak / terlalu kecil')
      return { file, size }
    } catch (e) {
      fs.rmSync(file, { force: true })
      galat = e
      console.log('[ANIME] server gagal:', s.server, e?.message || e)
    }
  }
  throw galat
}
