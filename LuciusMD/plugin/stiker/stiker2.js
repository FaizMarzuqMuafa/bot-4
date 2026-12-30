// Lucius MD - zammsdev | Menu Stiker: lanjutan
import { kirimStiker } from '../../lib/media/kirimstiker.js'
import sharp from 'sharp'
import { imageToSticker, wrapText, esc } from '../../lib/media/stiker.js'
import { mediaOf, downloadMedia, usage, textOrQuoted, getBuffer, guard, clip, targetOf } from '../../lib/inti/kit.js'
import { digits } from '../../lib/inti/utils.js'

const meta = (ctx) => ({ pack: ctx.db.settings.sticker?.pack || ctx.config.sticker?.pack || ctx.config.botName, author: ctx.db.settings.sticker?.author || ctx.config.sticker?.author || 'zammsdev' })
const send = kirimStiker
const WANT = ['imageMessage', 'stickerMessage']

// efek gambar sebelum dijadikan stiker
const FX = [
  ['stikerfull', 'Stiker penuh (dipotong tanpa ruang kosong)', (s) => s, 'cover', ['sfull']],
  ['stikerkotak', 'Stiker diregangkan memenuhi kotak', (s) => s.resize(512, 512, { fit: 'fill' }), 'cover', ['sstretch']],
  ['stikernegatif', 'Stiker warna negatif', (s) => s.negate({ alpha: false }), 'contain', ['sinvert']],
  ['stikerblur', 'Stiker buram', (s) => s.blur(6), 'contain', ['sblur']],
  ['stikersepia', 'Stiker nuansa sepia', (s) => s.recomb([[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]]), 'contain', ['ssepia']],
  ['stikercermin', 'Stiker dicerminkan', (s) => s.flop(), 'contain', ['sflip']],
  ['stikerpiksel', 'Stiker pikselasi', null, 'contain', ['spixel']],
  ['stikersketsa', 'Stiker gaya sketsa', (s) => s.grayscale().convolve({ width: 3, height: 3, kernel: [-1, -1, -1, -1, 8, -1, -1, -1, -1] }).negate(), 'contain', ['ssketch']],
  ['stikerterang', 'Stiker lebih terang', (s) => s.modulate({ brightness: 1.35, saturation: 1.2 }), 'contain', ['sbright']]
].map(([name, desc, fn, mode, aliases]) => ({
  name, aliases, desc: `${desc} (kirim/reply gambar)`,
  async run(ctx) {
    const f = mediaOf(ctx.m, WANT)
    if (!f) return usage(ctx, name, `${name}  (kirim/reply gambar)`)
    const buf = await downloadMedia(ctx.sock, f)
    let s = sharp(buf, { pages: 1 })
    if (name === 'stikerpiksel') { const small = await sharp(buf, { pages: 1 }).resize(32, 32, { fit: 'inside', kernel: 'nearest' }).toBuffer(); s = sharp(small).resize(512, 512, { fit: 'contain', kernel: 'nearest', background: { r: 0, g: 0, b: 0, alpha: 0 } }) } else s = fn(s)
    await send(ctx, await imageToSticker(await s.png().toBuffer(), { ...meta(ctx), mode }))
  }
}))

const twemoji = (e) => [...e].map((c) => c.codePointAt(0).toString(16)).filter((c) => c !== 'fe0f').join('-')

export default [
  ...FX,
  ...[{
    name: 'emoji', aliases: ['emojistiker', 'semoji'], desc: 'Emoji jadi stiker besar: emoji 😎',
    async run(ctx) {
      const t = ctx.text.trim().match(/\p{Extended_Pictographic}(\u200d\p{Extended_Pictographic}|\ufe0f|\p{Emoji_Modifier})*/u)?.[0]
      if (!t) return usage(ctx, 'emoji', 'emoji 😎')
      const png = await getBuffer(`https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/72x72/${twemoji(t)}.png`, { max: 1048576 })
      await send(ctx, await imageToSticker(await sharp(png).resize(512, 512, { kernel: 'lanczos3' }).png().toBuffer(), meta(ctx)))
    }
  }].map(guard),
  {
    name: 'qc', aliases: ['quotechat', 'kutipanchat', 'fakechat'], desc: 'Stiker gelembung chat: qc teks (atau reply pesan orang)',
    async run(ctx) {
      const t = textOrQuoted(ctx)
      if (!t) return usage(ctx, 'qc', 'qc Halo semuanya  |  (reply pesan lalu qc)')
      const who = targetOf(ctx)
      const name = esc(clip(who ? `+${digits(who)}` : ctx.user?.name || `+${digits(ctx.senderPn || ctx.sender)}`, 22))
      const lines = wrapText(t.slice(0, 260), 26).slice(0, 9)
      const lh = 30, h = 90 + lines.length * lh
      const w = Math.min(470, Math.max(200, 40 + Math.max(name.length * 14, ...lines.map((l) => l.length * 15))))
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="${h + 20}"><rect x="12" y="10" width="${w}" height="${h}" rx="22" fill="#1f2c34"/><text x="34" y="52" font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="22" fill="#53bdeb">${name}</text>${lines.map((l, i) => `<text x="34" y="${88 + i * lh}" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" fill="#e9edef">${esc(l)}</text>`).join('')}</svg>`
      await send(ctx, await imageToSticker(await sharp(Buffer.from(svg)).png().toBuffer(), { ...meta(ctx), mode: 'contain' }))
    }
  },
  {
    name: 'stikerbulatbingkai', aliases: ['sringlingkaran'], desc: 'Stiker lingkaran dengan bingkai putih',
    async run(ctx) {
      const f = mediaOf(ctx.m, WANT)
      if (!f) return usage(ctx, 'stikerbulatbingkai', 'stikerbulatbingkai  (kirim/reply gambar)')
      const photo = await sharp(await downloadMedia(ctx.sock, f), { pages: 1 }).resize(460, 460, { fit: 'cover' }).composite([{ input: Buffer.from('<svg width="460" height="460"><circle cx="230" cy="230" r="230"/></svg>'), blend: 'dest-in' }]).png().toBuffer()
      const ring = await sharp({ create: { width: 512, height: 512, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } } }).composite([{ input: Buffer.from('<svg width="512" height="512"><circle cx="256" cy="256" r="256"/></svg>'), blend: 'dest-in' }, { input: photo, left: 26, top: 26 }]).png().toBuffer()
      await send(ctx, await imageToSticker(ring, meta(ctx)))
    }
  }
]
