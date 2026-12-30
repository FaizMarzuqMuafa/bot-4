// Kirim gambar sebagai kartu link besar (tampil langsung, tanpa unduh)
export const SITUS = 'https://portofolio.zammsdev.biz.id'

export async function kirimKartu(ctx, { image, teks, judul = 'LUCIUS MD', ket = 'Bot Asisten Pribadi', saluran, linkAtas, dokumen = true, namaFile }) {
  // linkAtas: link portofolio + link lain di baris paling atas
  const isi = linkAtas ? `${SITUS}\n${linkAtas}\n\n${teks}` : `${teks}\n\n${SITUS}`
  // label "Diteruskan dari saluran"
  const contextInfo = saluran?.jid ? { isForwarded: true, forwardingScore: 1, forwardedNewsletterMessageInfo: { newsletterJid: saluran.jid, newsletterName: saluran.nama || judul, serverMessageId: 100 } } : undefined
  const quoted = ctx.quoted || ctx.m
  try {
    const sharp = (await import('sharp')).default
    const B = await import('zammsdev-baileys')
    const jpg = await sharp(image).flatten({ background: '#fff' }).resize(1200, 1200, { fit: 'inside' }).jpeg({ quality: 90 }).toBuffer()
    const kecil = await sharp(jpg).resize(300, 300, { fit: 'inside' }).jpeg({ quality: 50 }).toBuffer()
    const { imageMessage } = await B.prepareWAMessageMedia({ image: jpg }, { upload: ctx.sock.waUploadToServer, mediaTypeOverride: 'thumbnail-link' })
    const kartu = await ctx.sock.sendMessage(ctx.from, {
      text: isi,
      ...(contextInfo ? { contextInfo } : {}),
      linkPreview: { 'canonical-url': SITUS, 'matched-text': SITUS, title: judul, description: ket, jpegThumbnail: kecil, highQualityThumbnail: imageMessage }
    }, { quoted })
    // salinan dokumen: foto di kartu link tidak bisa diunduh, yang ini bisa
    if (dokumen) {
      const nama = String(namaFile || `${judul}_${ket}`).replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 60) || 'lucius'
      await ctx.sock.sendMessage(ctx.from, { document: jpg, mimetype: 'image/jpeg', fileName: `${nama}.jpg`, jpegThumbnail: kecil }, { quoted: kartu || quoted })
        .catch((e) => console.log('[kartulink] dokumen:', e?.message || e))
    }
  } catch (e) {
    console.log('[kartulink]', e?.message || e)
    await ctx.sock.sendMessage(ctx.from, { image, caption: isi, ...(contextInfo ? { contextInfo } : {}) }, { quoted })
  }
}
