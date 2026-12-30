// Lucius MD - zammsdev | Menu Tools: perkakas link
import { box, usage, request, assertPublicUrl, guard, textOrQuoted } from '../../lib/inti/kit.js'

const urlOf = (ctx) => (textOrQuoted(ctx).match(/https?:\/\/[^\s]+/i) || [])[0]

export default [
  {
    name: 'shorturl', aliases: ['pendekkan', 'isgd', 'short'], desc: 'Pendekkan link (is.gd)',
    async run(ctx) {
      const u = urlOf(ctx)
      if (!u) return usage(ctx, 'shorturl', 'shorturl https://situs-panjang.com/apa/saja')
      const d = await request(`https://is.gd/create.php?format=json&url=${encodeURIComponent(u)}`)
      if (!d.shorturl) throw new Error(d.errormessage || 'gagal memendekkan')
      await ctx.reply(box(ctx, 'Link Pendek', [['Hasil', d.shorturl]]))
    }
  },
  {
    name: 'unshorten', aliases: ['bukalink', 'expand', 'cekredirect'], desc: 'Lihat tujuan asli link pendek',
    async run(ctx) {
      const u = urlOf(ctx)
      if (!u) return usage(ctx, 'unshorten', 'unshorten https://bit.ly/xxxx')
      const chain = [u]
      let cur = u
      // telusuri manual agar tiap lompatan dicek aman
      for (let i = 0; i < 6; i++) {
        await assertPublicUrl(cur)
        const r = await fetch(cur, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(10000) })
        const loc = r.headers.get('location')
        if (r.status >= 300 && r.status < 400 && loc) { cur = new URL(loc, cur).href; chain.push(cur) } else break
      }
      await ctx.reply(box(ctx, 'Tujuan Link', [['Awal', chain[0]], ['Lompatan', chain.length - 1], ['Tujuan akhir', chain.at(-1)]]))
    }
  }
].map(guard)
