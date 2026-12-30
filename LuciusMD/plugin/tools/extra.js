// .tts .ocr .topdf - Lucius MD · Zammsdev
import { _web, CATATAN, pesanGalat, adalahPdf, ambil, kirimHasil } from '../../lib/media/pdfweb.js'
import fs from 'fs'
import path from 'path'
import { createRequire } from 'module'
import { usage, guard, mediaOf, downloadMedia, textOrQuoted, request, clip } from '../../lib/inti/kit.js'
import { ffmpeg } from '../../lib/inti/ffmpeg.js'
import { PATHS } from '../../lib/inti/paths.js'

const BAHASA = ['id', 'en', 'ja', 'ko', 'ar', 'zh-CN', 'es', 'fr', 'de', 'jw', 'su', 'ms', 'th', 'hi', 'ru']

export function potongTeks(t, n = 190) {
  const out = []
  let cur = ''
  for (let w of String(t).split(/\s+/).filter(Boolean)) {
    while (w.length > n) { if (cur) { out.push(cur); cur = '' } out.push(w.slice(0, n)); w = w.slice(n) }
    if ((cur + ' ' + w).trim().length > n) { out.push(cur); cur = w } else cur = (cur + ' ' + w).trim()
  }
  if (cur) out.push(cur)
  return out
}

let bacaAntre = Promise.resolve()
async function bacaTeks(image) {
  const { createWorker } = await import('tesseract.js').catch(() => { throw new Error('paket OCR belum terpasang, jalankan: npm install') })
  const require = createRequire(path.join(PATHS.root, 'package.json'))
  const dir = path.join(PATHS.root, 'bin', 'tessdata')
  fs.mkdirSync(dir, { recursive: true })
  for (const l of ['ind', 'eng']) {
    const tujuan = path.join(dir, `${l}.traineddata.gz`)
    if (!fs.existsSync(tujuan)) fs.copyFileSync(path.join(path.dirname(require.resolve(`@tesseract.js-data/${l}/package.json`)), '4.0.0_best_int', `${l}.traineddata.gz`), tujuan)
  }
  const worker = await createWorker(['ind', 'eng'], 1, { langPath: dir, cacheMethod: 'none', gzip: true })
  try { return (await worker.recognize(image)).data.text.trim() } finally { await worker.terminate() }
}

export default [
  {
    name: 'tts', aliases: ['ngomong'], desc: 'Teks jadi suara (.tts en | hello)', slow: true,
    async run(ctx) {
      let teks = textOrQuoted(ctx)
      let tl = 'id'
      const m = teks.match(/^([a-z]{2}(?:-[A-Z]{2})?)\s*\|\s*([\s\S]+)$/)
      if (m && BAHASA.includes(m[1])) [, tl, teks] = m
      if (!teks) return usage(ctx, 'tts <teks>', 'tts halo semuanya')
      const bagian = potongTeks(teks.slice(0, 1000))
      const suara = []
      for (const q of bagian) suara.push(await request(`https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&q=${encodeURIComponent(q)}`, { as: 'buffer', headers: { 'user-agent': 'Mozilla/5.0' } }))
      const ogg = await ffmpeg(Buffer.concat(suara), 'mp3', ['-i', '{in}', '-vn', '-c:a', 'libopus', '-b:a', '48k', '-ac', '1', '{out}'], 'ogg')
      await ctx.sock.sendMessage(ctx.from, { audio: ogg, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: ctx.quoted })
    }
  },
  {
    name: 'ocr', aliases: ['bacateks', 'ocrpdf'], desc: 'Baca teks dari foto / OCR file PDF', slow: true,
    async run(ctx) {
      const found = mediaOf(ctx.m, ['imageMessage', 'stickerMessage', 'documentMessage'])
      if (!found) return usage(ctx, 'ocr (kirim / reply foto)')
      if (adalahPdf(found)) {
        try { return await kirimHasil(ctx, await _web.il.ocrPdf(await ambil(ctx, found), { languages: ['eng', 'ind'] }), `OCR PDF\n${CATATAN}`) }
        catch (e) { return ctx.fail(`♛ Gagal · ${pesanGalat(e)}`) }
      }
      const buf = await downloadMedia(ctx.sock, found)
      const p = bacaAntre.then(() => bacaTeks(buf))
      bacaAntre = p.catch(() => {})
      const teks = await p
      await ctx.reply(teks ? clip(teks, 3500) : '♛ Tidak ada teks yang terbaca.')
    }
  },
].map(guard)
