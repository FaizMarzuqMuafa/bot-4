// Lucius MD - zammsdev | Menu Tools: QR & tautan (QR Server, tanpa kunci)
import { box, usage, request, getJson, mediaOf, downloadMedia, guard, textOrQuoted, clip } from '../../lib/inti/kit.js'

export default [
  {
    name: 'qr', aliases: ['buatqr', 'qrcode'], desc: 'Buat kode QR dari teks/link',
    async run(ctx) {
      const t = textOrQuoted(ctx)
      if (!t) return usage(ctx, 'qr', 'qr https://contoh.com')
      const png = await request(`https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=12&data=${encodeURIComponent(t.slice(0, 900))}`, { as: 'buffer', max: 2 * 1048576 })
      await ctx.sock.sendMessage(ctx.from, { image: png, caption: ctx.f('♛ Kode QR') }, { quoted: ctx.m })
    }
  },
  {
    name: 'qrbaca', aliases: ['bacaqr', 'scanqr'], desc: 'Baca isi kode QR dari gambar (kirim/reply)',
    async run(ctx) {
      const f = mediaOf(ctx.m, ['imageMessage'])
      if (!f) return usage(ctx, 'qrbaca', 'qrbaca  (kirim/reply gambar berisi QR)')
      const form = new FormData(); form.append('file', new Blob([await downloadMedia(ctx.sock, f)], { type: 'image/jpeg' }), 'qr.jpg')
      const d = await request('https://api.qrserver.com/v1/read-qr-code/', { method: 'POST', body: form, timeout: 30000 })
      const v = d?.[0]?.symbol?.[0]
      if (!v?.data) throw new Error(v?.error || 'QR tidak terbaca')
      await ctx.reply(box(ctx, 'Isi QR', [['Isi', clip(v.data, 800)]]))
    }
  },
  {
    name: 'tinyurl', aliases: ['pendek2'], desc: 'Pendekkan link (TinyURL)',
    async run(ctx) {
      const u = (textOrQuoted(ctx).match(/https?:\/\/[^\s]+/i) || [])[0]
      if (!u) return usage(ctx, 'tinyurl', 'tinyurl https://situs-panjang.com/apa/saja')
      const r = (await request(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(u)}`, { as: 'text' })).trim()
      if (!/^https?:\/\//.test(r)) throw new Error('gagal memendekkan')
      await ctx.reply(box(ctx, 'Link Pendek', [['Hasil', r]]))
    }
  },
  {
    name: 'barcode', aliases: ['buatbarcode'], desc: 'Buat barcode (Code128) dari teks/angka',
    async run(ctx) {
      const t = textOrQuoted(ctx)
      if (!t) return usage(ctx, 'barcode', 'barcode 8991234567890')
      const png = await request(`https://barcode.tec-it.com/barcode.ashx?data=${encodeURIComponent(t.slice(0, 80))}&code=Code128&dpi=96`, { as: 'buffer', max: 2 * 1048576 })
      await ctx.sock.sendMessage(ctx.from, { image: png, caption: ctx.f('♛ Barcode') }, { quoted: ctx.m })
    }
  }
].map(guard)
