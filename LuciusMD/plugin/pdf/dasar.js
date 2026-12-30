// .gabungpdf .kompreskanpdf (Lucius MD · Zammsdev)
import { usage, guard, mediaOf, downloadMedia } from '../../lib/inti/kit.js'
import { mulaiGabung, selesaiGabung, batalGabung } from '../../lib/media/sesimedia.js'
import { kecilkanPdf } from '../../lib/media/pdfalat.js'
import { _web, CATATAN, kirimHasil } from '../../lib/media/pdfweb.js'

const kb = (n) => `${Math.round(n / 1024)} KB`
export default [
  {
    category: 'pdf', name: 'gabungpdf', desc: 'Gabung beberapa PDF (sesi)', slow: false,
    async run(ctx) {
      mulaiGabung(ctx.from, ctx.sender)
      await ctx.reply(`♛ Sesi gabung PDF\n⛧ Kirim file PDF sesuai urutan\n⛧ Selesai · ${ctx.prefix}gabungjadi\n⛧ Batal · ${ctx.prefix}gabungbatal`)
    }
  },
  { category: 'pdf', name: 'gabungjadi', desc: 'Selesaikan gabung PDF', slow: false, async run(ctx) { const r = await selesaiGabung(ctx); if (r) return ctx.fail(r) } },
  { category: 'pdf', name: 'gabungbatal', desc: 'Batalkan gabung PDF', async run(ctx) { await ctx.reply(batalGabung(ctx.from, ctx.sender) ? '♛ Sesi dibatalkan.' : '♛ Tidak ada sesi.') } },
  {
    category: 'pdf', name: 'compresspdf', aliases: ['kompreskanpdf', 'kecilkanpdf'], desc: 'Kecilkan ukuran PDF', slow: true,
    async run(ctx) {
      const found = mediaOf(ctx.m, ['documentMessage'])
      if (!found || found.node.mimetype !== 'application/pdf') return usage(ctx, 'compresspdf (reply file PDF)')
      if (Number(found.node.fileLength || 0) > 40 * 1048576) return ctx.fail('♛ PDF maks 40 MB.')
      const buf = await downloadMedia(ctx.sock, found)
      let out = await kecilkanPdf(buf).catch((e) => { console.log('[pdf] kompres lokal gagal:', e?.message || e); return buf })
      if (out.length >= buf.length * 0.95) { // cadangan: iLovePDF
        const h = await _web.il.compressPdf({ name: found.node.fileName || 'file.pdf', data: buf }).catch((e) => { console.log('[pdf] cadangan gagal:', e?.message || e); return null })
        if (h && h.data.length < buf.length * 0.95) return kirimHasil(ctx, h, `${kb(buf.length)} → ${kb(h.data.length)}\n${CATATAN}`)
      }
      if (out.length >= buf.length * 0.95) return ctx.fail(`♛ PDF ini sudah padat (${kb(buf.length)}), tidak bisa dikecilkan lagi.`)
      await ctx.sock.sendMessage(ctx.from, { document: out, mimetype: 'application/pdf', fileName: 'kecil.pdf', caption: `✅ ${kb(buf.length)} → ${kb(out.length)}` }, { quoted: ctx.quoted })
    }
  }
].map(guard)
