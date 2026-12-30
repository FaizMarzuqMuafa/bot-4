// Jembatan ke iLovePDF (tamu, tanpa akun). File diproses di server mereka.
import ilovepdf from '../situs/Pdf/ilovepdf.mjs'
import { mediaOf, downloadMedia } from '../inti/kit.js'

export const _web = { il: ilovepdf, unduh: downloadMedia }
export const CATATAN = '(diproses di server iLovePDF, jangan kirim dokumen rahasia)'

const PESAN = {
  ILOVEPDF_QUOTA_EXHAUSTED: 'Kuota AI gratis iLovePDF habis, coba lagi nanti.',
  ILOVEPDF_RATE_LIMITED: 'iLovePDF lagi membatasi permintaan, coba beberapa menit lagi.',
  ILOVEPDF_PREMIUM_NOT_LIVE: 'Fitur itu khusus premium iLovePDF.'
}
export const pesanGalat = (e) => PESAN[e?.code] || String(e?.message || e).slice(0, 180)

/** file yang dikirim / di-reply, atau null */
export const dokumen = (ctx) => mediaOf(ctx.m, ['documentMessage', 'imageMessage'])
export const namaDok = (f) => f.node.fileName || (f.type === 'imageMessage' ? 'foto.jpg' : f.node.mimetype === 'application/pdf' ? 'file.pdf' : 'file')
export const adalahPdf = (f) => f?.node?.mimetype === 'application/pdf'

export async function ambil(ctx, found) {
  if (Number(found.node.fileLength?.toNumber?.() ?? found.node.fileLength ?? 0) > 40 * 1048576) throw new Error('File maksimal 40 MB.')
  return { name: namaDok(found), data: await _web.unduh(ctx.sock, found) }
}

export async function kirimHasil(ctx, hasil, ket = 'Selesai') {
  await ctx.sock.sendMessage(ctx.from, {
    document: hasil.data,
    fileName: hasil.filename,
    mimetype: String(hasil.contentType || 'application/octet-stream').split(';')[0],
    caption: `✅ ${ket}`
  }, { quoted: ctx.quoted })
}
