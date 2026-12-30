// Menu PDF (iLovePDF). Gabung / kecilkan / foto->PDF / OCR / translate menyatu dengan command yang sudah ada.
import { usage, guard, clip } from '../../lib/inti/kit.js'
import { _web, CATATAN, pesanGalat, dokumen, adalahPdf, ambil, kirimHasil } from '../../lib/media/pdfweb.js'

const il = () => _web.il
const EXT = /\.(docx?|odt|rtf|txt|pptx?|odp|ppsx?|xlsx?|ods)$/i

/** command 1 file masuk -> 1 file keluar */
function alat({ name, aliases = [], desc, usageText = '', contoh, terima = adalahPdf, siapkan = () => ({}), proses }) {
  return {
    name, aliases, desc: `${desc}`, usage: usageText, category: 'pdf', slow: true,
    async run(ctx) {
      const found = dokumen(ctx)
      const opsi = siapkan(ctx)
      if (!found || !terima(found) || opsi === null) return usage(ctx, `${name} ${usageText} (reply file)`.replace('  ', ' '), contoh)
      try {
        const file = await ambil(ctx, found)
        await kirimHasil(ctx, await proses(file, opsi), `${desc}\n${CATATAN}`)
      } catch (e) { await ctx.fail(`♛ Gagal · ${pesanGalat(e)}`) }
    }
  }
}
const halaman = (t) => (/^\d+(-\d+)?(,\d+(-\d+)?)*$/.test(t) ? t : '')
const sandi = (ctx) => (ctx.text.trim() ? { password: ctx.text.trim() } : null)

const cmds = [
  alat({ name: 'splitpdf', aliases: ['pisahpdf'], desc: 'Pisah PDF', usageText: '[halaman]', siapkan: (c) => { const t = c.args.join(''); return !t ? {} : halaman(t) ? { ranges: t } : null }, contoh: 'splitpdf 1-3', proses: (f, o) => il().splitPdf(f, o) }),
  alat({ name: 'pdf2word', aliases: ['pdftoword'], desc: 'PDF ke Word', proses: (f) => il().pdfToWord(f) }),
  alat({ name: 'pdf2ppt', aliases: ['pdftoppt'], desc: 'PDF ke PowerPoint', proses: (f) => il().pdfToPowerPoint(f) }),
  alat({ name: 'pdf2excel', aliases: ['pdftoexcel'], desc: 'PDF ke Excel', proses: (f) => il().pdfToExcel(f) }),
  alat({ name: 'pdf2jpg', aliases: ['pdftojpg'], desc: 'PDF ke JPG', proses: (f) => il().pdfToJpg(f, { dpi: 150 }) }),
  alat({ name: 'pdfgambar', aliases: ['extractpdf'], desc: 'Ambil gambar di dalam PDF', proses: (f) => il().extractImages(f) }),
  alat({ name: 'pdfa', aliases: ['pdf2pdfa'], desc: 'PDF ke PDF/A', proses: (f) => il().pdfToPdfA(f) }),
  alat({ name: 'pdf2md', aliases: ['pdftomarkdown'], desc: 'PDF ke Markdown', proses: (f) => il().pdfToMarkdown(f) }),
  // Word / PowerPoint / Excel jadi 1 command, jenisnya dikenali dari nama file
  alat({ name: 'office2pdf', aliases: ['word2pdf', 'ppt2pdf', 'excel2pdf'], desc: 'Word / PPT / Excel ke PDF', terima: (f) => EXT.test(f.node.fileName || ''), proses: (f) => il().officeToPdf(f) }),
  alat({ name: 'rotatepdf', aliases: ['putarpdf'], desc: 'Putar halaman PDF', usageText: '[90|180|270]', siapkan: (c) => { const d = Number(c.args[0] || 90); return [90, 180, 270].includes(d) ? { degrees: d } : null }, proses: (f, o) => il().rotatePdf(f, o) }),
  alat({ name: 'nomorpdf', aliases: ['pagenumber'], desc: 'Beri nomor halaman', proses: (f) => il().addPageNumbers(f) }),
  alat({ name: 'watermarkpdf', aliases: ['wmpdf'], desc: 'Beri watermark teks', usageText: '<teks>', contoh: 'watermarkpdf DRAFT', siapkan: (c) => (c.text.trim() ? { text: c.text.trim().slice(0, 60) } : null), proses: (f, o) => il().addWatermark(f, o) }),
  alat({ name: 'hapushalaman', aliases: ['removepages'], desc: 'Hapus halaman PDF', usageText: '<halaman>', contoh: 'hapushalaman 1,3-4', siapkan: (c) => { const t = c.args.join(''); return halaman(t) ? { pages: t } : null }, proses: (f, o) => il().removePages(f, o) }),
  alat({ name: 'susunpdf', aliases: ['organizepdf'], desc: 'Susun ulang halaman', usageText: '<urutan>', contoh: 'susunpdf 2,1,3', siapkan: (c) => { const t = c.args.join(''); return /^\d+(,\d+)*$/.test(t) ? { order: t.split(',').map(Number) } : null }, proses: (f, o) => il().organizePdf(f, o) }),
  alat({ name: 'kuncipdf', aliases: ['protectpdf'], desc: 'Kunci PDF pakai sandi', usageText: '<sandi>', siapkan: sandi, proses: (f, o) => il().protectPdf(f, o) }),
  alat({ name: 'bukapdf', aliases: ['unlockpdf'], desc: 'Buka kunci PDF (sandinya harus tahu)', usageText: '<sandi>', siapkan: sandi, proses: (f, o) => il().unlockPdf(f, o) }),
  {
    name: 'html2pdf', aliases: ['web2pdf'], desc: 'Halaman web jadi PDF', usage: '<url>', category: 'pdf', slow: true,
    async run(ctx) {
      const url = ctx.args[0] || ''
      if (!/^https?:\/\/\S+$/i.test(url)) return usage(ctx, 'html2pdf <url>', 'html2pdf https://example.com')
      try { await kirimHasil(ctx, await il().htmlToPdf(url), `Web ke PDF\n${CATATAN}`) } catch (e) { await ctx.fail(`♛ Gagal · ${pesanGalat(e)}`) }
    }
  },
  {
    name: 'ringkaspdf', aliases: ['summarizepdf'], desc: 'Ringkas PDF dengan AI (bisa sambil tanya)', usage: '[pertanyaan]', category: 'pdf', slow: true,
    async run(ctx) {
      const found = dokumen(ctx)
      if (!found || !adalahPdf(found)) return usage(ctx, 'ringkaspdf [pertanyaan] (reply PDF)')
      try {
        const r = await il().summarizePdf(await ambil(ctx, found), { length: 'short' })
        const tanya = ctx.text.trim()
        if (tanya) return await ctx.reply((await r.chat(tanya)).answer || '♛ Tidak ada jawaban.')
        if (/^text\//.test(r.contentType)) return await ctx.reply(clip(r.data.toString('utf8'), 3500))
        await kirimHasil(ctx, r, `Ringkasan AI\n${CATATAN}`)
      } catch (e) { await ctx.fail(`♛ Gagal · ${pesanGalat(e)}`) }
    }
  },
  {
    name: 'pdftool', aliases: ['pdfkatalog', 'pdfmenu'], desc: 'Katalog tool iLovePDF / jalankan tool', usage: '[nama_tool]', category: 'pdf', slow: false,
    async run(ctx) {
      const slug = ctx.args[0]
      if (!slug) return ctx.reply([`♛ Katalog iLovePDF ♛`, CATATAN, '', ...il().tools().map((t) => `${t.provenLive ? '✅' : '🧪'} ${t.slug} · ${t.name}`), '', `⛧ Jalankan · ${ctx.prefix}pdftool <nama> (reply file)`, '🧪 = belum teruji'].join('\n'))
      const t = il().tool(slug)
      if (!t) return ctx.fail(`♛ Tool tidak dikenal. Lihat daftar: ${ctx.prefix}pdftool`)
      const found = dokumen(ctx)
      if (!found) return usage(ctx, `pdftool ${t.slug} (reply file)`)
      try { await kirimHasil(ctx, await il().runTool(t.slug, await ambil(ctx, found)), `${t.name}\n${CATATAN}`) } catch (e) { await ctx.fail(`♛ Gagal · ${pesanGalat(e)}`) }
    }
  }
]
export default cmds.map(guard)
