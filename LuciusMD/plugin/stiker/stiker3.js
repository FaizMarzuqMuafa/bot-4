// Stiker tambahan (Lucius MD · Zammsdev)
import { usage, guard, mediaOf, downloadMedia, textOrQuoted } from '../../lib/inti/kit.js'
import { kirimStiker } from '../../lib/media/kirimstiker.js'
import { injectExif, imageToSticker } from '../../lib/media/stiker.js'
import { frameTeks, frameEfek, keWebp, webpKeMp4 } from '../../lib/media/stikeranim.js'
import { mulaiPack, selesaiPack, batalPack } from '../../lib/media/sesimedia.js'

const paket = (ctx) => [ctx.config.sticker.pack, ctx.config.sticker.author]
const kirimAnim = async (ctx, frames, fps) => kirimStiker(ctx, injectExif(await keWebp(frames, fps), ...paket(ctx)))

const efek = (nama, label, jenis) => ({
  name: nama, desc: `Foto jadi stiker ${label}`, slow: true,
  async run(ctx) {
    const found = mediaOf(ctx.m, ['imageMessage', 'stickerMessage'])
    if (!found) return usage(ctx, `${nama} (kirim / reply foto)`)
    await kirimAnim(ctx, await frameEfek(await downloadMedia(ctx.sock, found), jenis), 12)
  }
})

const KODE = ['20201001', '20210218', '20210521', '20210831', '20211115', '20220110', '20220203', '20220406', '20220506', '20220815', '20230126', '20230301', '20230418', '20230803', '20231113', '20240206', '20240530', '20240715', '20241023', '20250130']
const hex = (e) => [...e].map((c) => c.codePointAt(0).toString(16)).map((h) => `u${h}`).join('-')
export async function emojiMix(a, b) {
  const urls = []
  for (const d of KODE) for (const [x, y] of [[hex(a), hex(b)], [hex(b), hex(a)]]) urls.push(`https://www.gstatic.com/android/keyboard/emojikitchen/${d}/${x}/${x}_${y}.png`)
  for (let i = 0; i < urls.length; i += 8) {
    const hasil = await Promise.all(urls.slice(i, i + 8).map((u) => fetch(u, { signal: AbortSignal.timeout(10_000) }).then(async (r) => (r.ok ? Buffer.from(await r.arrayBuffer()) : null)).catch(() => null)))
    const ada = hasil.find(Boolean)
    if (ada) return ada
  }
  return null
}

export default [
  {
    name: 'attp', desc: 'Teks warna-warni bergerak', slow: true,
    async run(ctx) {
      const t = textOrQuoted(ctx).slice(0, 80)
      if (!t) return usage(ctx, 'attp <teks>', 'attp halo semua')
      await kirimAnim(ctx, await frameTeks(t), 6)
    }
  },
  {
    name: 'tovideo', aliases: ['tomp4'], desc: 'Stiker bergerak jadi video', slow: true,
    async run(ctx) {
      const found = mediaOf(ctx.m, ['stickerMessage'])
      if (!found) return usage(ctx, 'tovideo (reply stiker bergerak)')
      await ctx.sock.sendMessage(ctx.from, { video: await webpKeMp4(await downloadMedia(ctx.sock, found)), mimetype: 'video/mp4' }, { quoted: ctx.quoted })
    }
  },
  efek('stikerputar', 'berputar', 'putar'),
  efek('stikergoyang', 'bergoyang', 'goyang'),
  efek('stikerzoom', 'membesar', 'zoom'),
  {
    name: 'emojimix', desc: 'Gabung dua emoji', slow: true,
    async run(ctx) {
      const e = [...new Intl.Segmenter().segment(ctx.text)].map((s) => s.segment).filter((s) => /\p{Extended_Pictographic}/u.test(s))
      if (e.length < 2) return usage(ctx, 'emojimix 😂 😭')
      const png = await emojiMix(e[0], e[1])
      if (!png) return ctx.fail('♛ Pasangan emoji itu tidak tersedia, coba yang lain.')
      await kirimStiker(ctx, await imageToSticker(png, { pack: paket(ctx)[0], author: paket(ctx)[1] }))
    }
  },
  {
    name: 'stikerpack', desc: 'Banyak foto jadi satu pack (sesi)', slow: false,
    async run(ctx) {
      mulaiPack(ctx.from, ctx.sender, ctx.text.slice(0, 50) || ctx.config.sticker.pack)
      await ctx.reply(`♛ Sesi sticker pack\n⛧ Kirim 3-30 foto\n⛧ Selesai · ${ctx.prefix}packjadi\n⛧ Batal · ${ctx.prefix}packbatal`)
    }
  },
  {
    name: 'packjadi', desc: 'Kirim sticker pack', slow: false,
    async run(ctx) {
      const r = await selesaiPack(ctx)
      if (r) return ctx.fail(r)
    }
  },
  { name: 'packbatal', desc: 'Batalkan sesi pack', async run(ctx) { await ctx.reply(batalPack(ctx.from, ctx.sender) ? '♛ Sesi pack dibatalkan.' : '♛ Tidak ada sesi pack.') } }
].map(guard)
