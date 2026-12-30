// Lucius MD - zammsdev | Menu Downloader: lanjutan
import { box, usage, request, getJson, assertPublicUrl, guard, clip, textOrQuoted } from '../../lib/inti/kit.js'

const mb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(2)} MB` : `${(n / 1024).toFixed(1)} KB`)

export default [
  {
    name: 'ukuranfile', aliases: ['cekukuran', 'filesize'], desc: 'Cek ukuran & tipe file dari link tanpa mengunduh',
    async run(ctx) {
      const u = (textOrQuoted(ctx).match(/https?:\/\/[^\s]+/i) || [])[0]
      if (!u) return usage(ctx, 'ukuranfile', 'ukuranfile https://contoh.com/berkas.zip')
      await assertPublicUrl(u)
      const r = await request(u, { as: 'response', user: true, method: 'HEAD', timeout: 15000 }).catch(() => request(u, { as: 'response', user: true, timeout: 15000 }))
      const len = Number(r.headers.get('content-length') || 0)
      await ctx.reply(box(ctx, 'Info File', [['Tipe', (r.headers.get('content-type') || '-').split(';')[0]], ['Ukuran', len ? mb(len) : 'tidak diketahui'], ['Diubah', r.headers.get('last-modified') || '-'], ['Bisa diunduh bot', len && len <= 50 * 1048576 ? 'ya (.get)' : len ? 'terlalu besar' : '?']]))
    }
  }
].map(guard)
