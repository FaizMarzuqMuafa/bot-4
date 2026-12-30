// Foto -> PDF (sesi)
import { mulaiPdf, batalPdf, selesaiPdf } from '../../lib/media/pdfsesi.js'

export default [
  {
    category: 'pdf', name: 'topdf', desc: 'Gabung foto jadi PDF (sesi)', slow: false,
    async run(ctx) {
      mulaiPdf(ctx.from, ctx.sender, (ctx.text || 'dokumen').replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 60) || 'dokumen')
      await ctx.reply(`♛ Sesi PDF dimulai\n⛧ Kirim foto (maks 30)\n⛧ Selesai · ${ctx.prefix}pdfjadi\n⛧ Batal · ${ctx.prefix}pdfbatal`)
    }
  },
  {
    category: 'pdf', name: 'pdfjadi', desc: 'Selesaikan sesi PDF', slow: false,
    async run(ctx) {
      const r = await selesaiPdf(ctx.sock, ctx.from, ctx.sender, ctx.m)
      if (r === 'kosong') return ctx.fail(`♛ Belum ada sesi. Mulai: ${ctx.prefix}topdf`)
      if (r === 'belum') return ctx.fail('♛ Kirim minimal 1 foto dulu.')
    }
  },
  {
    category: 'pdf', name: 'pdfbatal', desc: 'Batalkan sesi PDF',
    async run(ctx) { await ctx.reply(batalPdf(ctx.from, ctx.sender) ? '♛ Sesi PDF dibatalkan.' : '♛ Tidak ada sesi PDF.') }
  }
]
