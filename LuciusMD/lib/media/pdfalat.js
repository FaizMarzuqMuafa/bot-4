// Gabung & kecilkan PDF (Lucius MD · Zammsdev)
import sharp from 'sharp'

const lib = () => import('pdf-lib').catch(() => { throw new Error('paket PDF belum terpasang, jalankan: npm install') })

export async function gabungPdf(files) {
  const { PDFDocument } = await lib()
  const out = await PDFDocument.create()
  for (const f of files) {
    const src = await PDFDocument.load(f)
    for (const p of await out.copyPages(src, src.getPageIndices())) out.addPage(p)
  }
  return Buffer.from(await out.save())
}

/** kompres ulang gambar JPEG di dalam PDF (teks tidak diubah) */
export async function kecilkanPdf(buf) {
  const { PDFDocument, PDFName, PDFRawStream, PDFNumber } = await lib()
  const doc = await PDFDocument.load(buf)
  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue
    const d = obj.dict
    if (String(d.get(PDFName.of('Subtype'))) !== '/Image' || String(d.get(PDFName.of('Filter'))) !== '/DCTDecode') continue
    if (!['/DeviceRGB', '/DeviceGray'].includes(String(d.get(PDFName.of('ColorSpace')))) || d.get(PDFName.of('Decode'))) continue
    try {
      const abu = String(d.get(PDFName.of('ColorSpace'))) === '/DeviceGray'
      let img = sharp(Buffer.from(obj.contents)).resize(1400, 1400, { fit: 'inside', withoutEnlargement: true })
      img = abu ? img.toColorspace('b-w') : img.toColorspace('srgb')
      const { data, info } = await img.jpeg({ quality: 55 }).toBuffer({ resolveWithObject: true })
      if (data.length >= obj.contents.length) continue
      d.set(PDFName.of('Width'), PDFNumber.of(info.width))
      d.set(PDFName.of('Height'), PDFNumber.of(info.height))
      d.set(PDFName.of('Length'), PDFNumber.of(data.length))
      doc.context.assign(ref, PDFRawStream.of(d, data))
    } catch {}
  }
  return Buffer.from(await doc.save({ useObjectStreams: true }))
}
