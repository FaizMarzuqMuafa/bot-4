// Lucius MD - zammsdev | Menu Stiker
import { videoToWebp as videoMora } from '../../lib/modul/Stiker/stk-core.js'
import { kirimStiker } from '../../lib/media/kirimstiker.js'
import sharp from 'sharp'
import path from 'path'
import { imageToSticker, injectExif, videoToWebp, framesToWebp } from '../../lib/media/stiker.js'
import { renderBrat, renderBratFrames, renderTtp, renderMeme, BRAT_COLORS } from '../../lib/media/render.js'
import { PATHS } from '../../lib/inti/paths.js'
import { ffmpegBin, ffmpeg, ffmpegRun } from '../../lib/inti/ffmpeg.js'
import { mediaOf, downloadMedia, usage, textOrQuoted, box } from '../../lib/inti/kit.js'

const meta = (ctx, a, b) => ({ pack: a || ctx.db.settings.sticker?.pack || ctx.config.sticker?.pack || ctx.config.botName, author: b || ctx.db.settings.sticker?.author || ctx.config.sticker?.author || 'zammsdev' })
const sendSticker = kirimStiker
// "brat hijau halo" -> warna hijau, teks "halo". Tanpa kata warna di depan = putih.
const bratArgs = (ctx) => {
  let words = ctx.text ? ctx.text.split(/\s+/) : []
  let bg = 'putih'
  if (words.length > 1 && BRAT_COLORS[words[0].toLowerCase()]) { bg = words[0].toLowerCase(); words = words.slice(1) }
  return { bg, t: (words.join(' ') || textOrQuoted(ctx) || '').slice(0, 160) }
}
const parsePack = (ctx) => { const [a, b] = ctx.text.replace(/\b(full|penuh)\b/gi, '').split('|').map((x) => x.trim()); return [a, b] }

export default [
  {
    name: 'sticker', aliases: ['s', 'stiker', 'sgif'], desc: 'Gambar / video pendek jadi stiker',
    async run(ctx) {
      const found = mediaOf(ctx.m, ['imageMessage', 'videoMessage', 'stickerMessage'])
      if (!found) return usage(ctx, 'sticker', 'sticker  (kirim/reply gambar atau video ≤10 detik)')
      const full = /\b(full|penuh)\b/i.test(ctx.text)
      const [a, b] = parsePack(ctx)
      const { pack, author } = meta(ctx, a, b)
      const buf = await downloadMedia(ctx.sock, found)
      if (found.type === 'videoMessage') {
        if ((found.node.seconds || 0) > 10) return ctx.fail('♛ Video maksimal 10 detik.')
        await ffmpegBin()
        const webp = full ? await videoToWebp(ffmpeg, buf, { full }) : (await videoMora(buf)).webp
        return sendSticker(ctx, injectExif(webp, pack, author))
      }
      await sendSticker(ctx, await imageToSticker(buf, { pack, author, mode: full ? 'cover' : 'contain' }))
    }
  },
  {
    name: 'swm', aliases: ['wm', 'stickerwm', 'colong'], desc: 'Ganti nama paket & pembuat stiker',
    async run(ctx) {
      const found = mediaOf(ctx.m, ['stickerMessage'])
      if (!found) return usage(ctx, 'swm', 'swm Paket Saya | Nama Saya  (reply stiker)')
      const [a, b] = ctx.text.split('|').map((x) => x.trim())
      if (!a) return usage(ctx, 'swm', 'swm Paket Saya | Nama Saya  (reply stiker)')
      const buf = await downloadMedia(ctx.sock, found)
      await sendSticker(ctx, injectExif(buf, a, b || ctx.config.sticker?.author || 'zammsdev'))
    }
  },
  {
    name: 'toimg', aliases: ['stikerkegambar'], desc: 'Stiker jadi gambar',
    async run(ctx) {
      const found = mediaOf(ctx.m, ['stickerMessage'])
      if (!found) return usage(ctx, 'toimg', 'toimg  (reply stiker)')
      const png = await sharp(await downloadMedia(ctx.sock, found), { pages: 1 }).png().toBuffer()
      await ctx.sock.sendMessage(ctx.from, { image: png, caption: ctx.f('♛ Stiker jadi gambar') }, { quoted: ctx.m })
    }
  },
  {
    name: 'ttp', aliases: ['teksstiker'], desc: 'Teks jadi stiker',
    async run(ctx) {
      const t = textOrQuoted(ctx)
      if (!t) return usage(ctx, 'ttp', 'ttp Halo semua')
      await sendSticker(ctx, await imageToSticker(await renderTtp(t.slice(0, 120)), meta(ctx)))
    }
  },
  {
    name: 'brat', desc: 'Stiker teks gaya brat (bisa pilih warna)',
    async run(ctx) {
      const { bg, t } = bratArgs(ctx)
      if (!t) return usage(ctx, 'brat', `brat aku lagi nggak mood   (warna: ${Object.keys(BRAT_COLORS).join(', ')} → contoh brat hijau halo)`)
      await sendSticker(ctx, await imageToSticker(await renderBrat(t, { bg }), { ...meta(ctx), mode: 'cover' }))
    }
  },
  {
    name: 'bratgreen', aliases: ['bratijo'], desc: 'Stiker teks gaya brat (hijau)',
    async run(ctx) {
      const t = textOrQuoted(ctx)
      if (!t) return usage(ctx, 'bratgreen', 'bratgreen aku lagi nggak mood')
      await sendSticker(ctx, await imageToSticker(await renderBrat(t, { bg: 'hijau' }), { ...meta(ctx), mode: 'cover' }))
    }
  },
  {
    name: 'bratanim', aliases: ['bratvid'], desc: 'Brat animasi: kata muncul satu per satu',
    async run(ctx) {
      const { bg, t } = bratArgs(ctx)
      if (!t) return usage(ctx, 'bratanim', 'bratanim ini kata yang muncul pelan pelan')
      await ffmpegBin()
      const dir = path.join(PATHS.cache, `bratanim-${Date.now()}`)
      const webp = await framesToWebp(ffmpegRun, await renderBratFrames(t, { bg }), dir, { fps: 3 })
      await sendSticker(ctx, injectExif(webp, ...Object.values(meta(ctx))))
    }
  },
  {
    name: 'smeme', aliases: ['stickermeme', 'stikermeme', 'meme'], desc: 'Stiker meme: teks atas | bawah',
    async run(ctx) {
      const found = mediaOf(ctx.m, ['imageMessage', 'stickerMessage'])
      if (!found || !ctx.text) return usage(ctx, 'smeme', 'smeme teks atas | teks bawah  (kirim/reply gambar)')
      const [top, bottom] = ctx.text.split('|').map((x) => x.trim())
      const png = await renderMeme(await downloadMedia(ctx.sock, found), top, bottom)
      await sendSticker(ctx, await imageToSticker(png, { ...meta(ctx), mode: 'cover' }))
    }
  },
  {
    name: 'memegambar', aliases: ['memeimg'], desc: 'Gambar meme: teks atas | bawah',
    async run(ctx) {
      const found = mediaOf(ctx.m, ['imageMessage', 'stickerMessage'])
      if (!found || !ctx.text) return usage(ctx, 'memegambar', 'memegambar teks atas | teks bawah  (kirim/reply gambar)')
      const [top, bottom] = ctx.text.split('|').map((x) => x.trim())
      const png = await renderMeme(await downloadMedia(ctx.sock, found), top, bottom)
      await ctx.sock.sendMessage(ctx.from, { image: png }, { quoted: ctx.m })
    }
  },
  {
    name: 'stikerbulat', aliases: ['sround', 'bulat'], desc: 'Gambar jadi stiker bulat',
    async run(ctx) {
      const found = mediaOf(ctx.m, ['imageMessage', 'stickerMessage'])
      if (!found) return usage(ctx, 'stikerbulat', 'stikerbulat  (kirim/reply gambar)')
      const mask = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><circle cx="256" cy="256" r="256"/></svg>')
      const png = await sharp(await downloadMedia(ctx.sock, found)).resize(512, 512, { fit: 'cover' }).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer()
      await sendSticker(ctx, await imageToSticker(png, meta(ctx)))
    }
  },
  {
    name: 'stikerhitamputih', aliases: ['sbw', 'stikerbw'], desc: 'Stiker hitam-putih',
    async run(ctx) {
      const found = mediaOf(ctx.m, ['imageMessage', 'stickerMessage'])
      if (!found) return usage(ctx, 'stikerhitamputih', 'stikerhitamputih  (kirim/reply gambar)')
      const png = await sharp(await downloadMedia(ctx.sock, found)).grayscale().png().toBuffer()
      await sendSticker(ctx, await imageToSticker(png, meta(ctx)))
    }
  },
  {
    name: 'stikerinfo', desc: 'Lihat nama paket stiker',
    async run(ctx) {
      const found = mediaOf(ctx.m, ['stickerMessage'])
      if (!found) return usage(ctx, 'stikerinfo', 'stikerinfo  (reply stiker)')
      const buf = await downloadMedia(ctx.sock, found)
      const i = buf.indexOf('EXIF')
      let j = {}
      if (i > 0) { const s = buf.subarray(i + 8).toString('utf-8'); try { j = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)) } catch {} }
      await ctx.reply(box(ctx, 'Info Stiker', [['Paket', j['sticker-pack-name'] || '-'], ['Pembuat', j['sticker-pack-publisher'] || '-'], ['Ukuran', `${(buf.length / 1024).toFixed(1)} KB`], ['Animasi', found.node.isAnimated ? 'ya' : 'tidak']]))
    }
  }
]
