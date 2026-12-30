// .topdf - kumpulkan foto lalu jadikan satu PDF (Lucius MD · Zammsdev)
import sharp from 'sharp'
import { unwrap, downloadMedia } from '../inti/kit.js'
import { _web } from './pdfweb.js'

const MAKS = 30
const sesi = new Map()
const kunci = (from, sender) => `${from}|${sender}`
export const _pdf = { unduh: downloadMedia }

export function mulaiPdf(from, sender, nama) {
  const k = kunci(from, sender)
  clearTimeout(sesi.get(k)?.timer)
  const s = { nama, foto: [], timer: null }
  sesi.set(k, s)
  atur(k, s)
}
function atur(k, s) { clearTimeout(s.timer); s.timer = setTimeout(() => sesi.delete(k), 10 * 60_000); s.timer.unref?.() }
export function batalPdf(from, sender) {
  const k = kunci(from, sender)
  clearTimeout(sesi.get(k)?.timer)
  return sesi.delete(k)
}

/** PDF minimal: satu halaman per foto JPEG, ukuran halaman mengikuti foto */
export function buatPdf(halaman) {
  const bagian = [Buffer.from('%PDF-1.4\n')]
  const offset = []
  let pos = bagian[0].length
  const tulis = (n, isi) => {
    offset[n] = pos
    const b = Buffer.concat([Buffer.from(`${n} 0 obj\n`), ...[].concat(isi).map((x) => Buffer.from(x)), Buffer.from('\nendobj\n')])
    bagian.push(b); pos += b.length
  }
  const total = 2 + halaman.length * 3
  tulis(1, '<< /Type /Catalog /Pages 2 0 R >>')
  tulis(2, `<< /Type /Pages /Count ${halaman.length} /Kids [${halaman.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`)
  halaman.forEach((h, i) => {
    const p = 3 + i * 3
    const W = 595
    const H = Math.round((W * h.height) / h.width)
    const gambar = `q ${W} 0 0 ${H} 0 0 cm /Im Do Q`
    tulis(p, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im ${p + 2} 0 R >> >> /Contents ${p + 1} 0 R >>`)
    tulis(p + 1, `<< /Length ${gambar.length} >>\nstream\n${gambar}\nendstream`)
    tulis(p + 2, [`<< /Type /XObject /Subtype /Image /Width ${h.width} /Height ${h.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${h.data.length} >>\nstream\n`, h.data, '\nendstream'])
  })
  const xref = `xref\n0 ${total + 1}\n0000000000 65535 f \n${offset.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${total + 1} /Root 1 0 R >>\nstartxref\n${pos}\n%%EOF\n`
  return Buffer.concat([...bagian, Buffer.from(xref)])
}

export async function selesaiPdf(sock, from, sender, m) {
  const k = kunci(from, sender)
  const s = sesi.get(k)
  if (!s) return 'kosong'
  const foto = (await Promise.all(s.foto)).filter(Boolean)
  if (!foto.length) return 'belum'
  clearTimeout(s.timer); sesi.delete(k)
  let pdf
  try { pdf = buatPdf(foto) } catch (e) { // cadangan: iLovePDF
    console.log('[topdf] lokal gagal:', e?.message || e)
    pdf = (await _web.il.jpgToPdf(foto.map((f, i) => ({ name: `${i + 1}.jpg`, data: f.data })))).data
  }
  await sock.sendMessage(from, { document: pdf, mimetype: 'application/pdf', fileName: `${s.nama}.pdf`, caption: `✅ ${foto.length} halaman` }, { quoted: m })
  return 'ok'
}

export async function consumePdf({ sock, m, from, sender }) {
  const s = sesi.get(kunci(from, sender))
  if (!s) return false
  const luar = unwrap(m.message)
  const msg = luar?.associatedChildMessage?.message || luar
  const type = msg?.imageMessage ? 'imageMessage' : /^image\//.test(msg?.documentMessage?.mimetype || '') ? 'documentMessage' : null
  if (!type) return false
  const kirim = (text) => sock.sendMessage(from, { text }, { quoted: m }).catch(() => {})
  if (s.foto.length >= MAKS) { await kirim(`♛ Maksimal ${MAKS} foto. Ketik .pdfjadi`); return true }
  atur(kunci(from, sender), s)
  const ke = s.foto.push((async () => {
    const buf = await _pdf.unduh(sock, { type, node: msg[type], wrap: { key: m.key, message: msg } })
    const { data, info } = await sharp(buf).rotate().flatten({ background: '#fff' }).resize(1600, 2200, { fit: 'inside', withoutEnlargement: true }).toColorspace('srgb').jpeg({ quality: 85 }).toBuffer({ resolveWithObject: true })
    return { data, width: info.width, height: info.height }
  })().catch(async (e) => { console.log('[topdf]', e?.message || e); await kirim('♛ Ada foto yang gagal dibaca, dilewati.'); return null }))
  await kirim(`✅ Foto ${ke} masuk. Kirim lagi, atau ketik .pdfjadi`)
  return true
}
