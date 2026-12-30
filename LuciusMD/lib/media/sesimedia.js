// Sesi kumpul media: .stikerpack dan .gabungpdf (Lucius MD · Zammsdev)
import { unwrap, downloadMedia } from '../inti/kit.js'
import { imageToSticker } from './stiker.js'
import { gabungPdf } from './pdfalat.js'
import { _web } from './pdfweb.js'

const sesi = new Map()
const k = (from, sender) => `${from}|${sender}`
export const _sesi = { unduh: downloadMedia }

function mulai(from, sender, jenis, nama) {
  const key = k(from, sender)
  clearTimeout(sesi.get(key)?.timer)
  const s = { jenis, nama, isi: [] }
  sesi.set(key, s)
  atur(key, s)
}
function atur(key, s) { clearTimeout(s.timer); s.timer = setTimeout(() => sesi.delete(key), 10 * 60_000); s.timer.unref?.() }
function batal(from, sender, jenis) {
  const key = k(from, sender)
  if (sesi.get(key)?.jenis !== jenis) return false
  clearTimeout(sesi.get(key).timer)
  return sesi.delete(key)
}
export const mulaiPack = (f, s, nama) => mulai(f, s, 'pack', nama)
export const mulaiGabung = (f, s) => mulai(f, s, 'pdf', 'gabungan')
export const batalPack = (f, s) => batal(f, s, 'pack')
export const batalGabung = (f, s) => batal(f, s, 'pdf')

/** null = terkirim; string = pesan gagal */
export async function selesaiPack(ctx) {
  const s = sesi.get(k(ctx.from, ctx.sender))
  if (s?.jenis !== 'pack') return `♛ Belum ada sesi. Mulai: ${ctx.prefix}stikerpack`
  const data = (await Promise.all(s.isi)).filter(Boolean)
  if (data.length < 3) return '♛ Minimal 3 foto.'
  await ctx.sock.sendMessage(ctx.from, { stickers: data.map((d) => ({ data: d, emojis: ['✨'] })), cover: data[0], name: s.nama, publisher: ctx.config.sticker.author, description: 'Lucius MD - Zammsdev' }, { quoted: ctx.m })
  batalPack(ctx.from, ctx.sender)
  return null
}
export async function selesaiGabung(ctx) {
  const s = sesi.get(k(ctx.from, ctx.sender))
  if (s?.jenis !== 'pdf') return `♛ Belum ada sesi. Mulai: ${ctx.prefix}gabungpdf`
  const data = (await Promise.all(s.isi)).filter(Boolean)
  if (data.length < 2) return '♛ Kirim minimal 2 file PDF.'
  const pdf = await gabungPdf(data).catch(async (e) => { // cadangan: iLovePDF
    console.log('[pdf] gabung lokal gagal:', e?.message || e)
    return (await _web.il.mergePdf(data.map((d, i) => ({ name: `${i + 1}.pdf`, data: d })))).data
  })
  await ctx.sock.sendMessage(ctx.from, { document: pdf, mimetype: 'application/pdf', fileName: 'gabungan.pdf', caption: `✅ ${data.length} file digabung` }, { quoted: ctx.m })
  batalGabung(ctx.from, ctx.sender)
  return null
}

export async function consumeMedia({ sock, m, from, sender }) {
  const s = sesi.get(k(from, sender))
  if (!s) return false
  const luar = unwrap(m.message)
  const msg = luar?.associatedChildMessage?.message || luar
  const doc = msg?.documentMessage
  let type = null
  if (s.jenis === 'pack') type = msg?.imageMessage ? 'imageMessage' : /^image\//.test(doc?.mimetype || '') ? 'documentMessage' : null
  else if (doc?.mimetype === 'application/pdf') type = 'documentMessage'
  if (!type) return false
  const kirim = (text) => sock.sendMessage(from, { text }, { quoted: m }).catch(() => {})
  if (s.isi.length >= (s.jenis === 'pack' ? 30 : 15)) { await kirim('♛ Sudah penuh, selesaikan dulu.'); return true }
  if (Number(msg[type].fileLength?.toNumber?.() ?? msg[type].fileLength ?? 0) > 25 * 1048576) { await kirim('♛ File maks 25 MB.'); return true }
  atur(k(from, sender), s)
  const ke = s.isi.push((async () => {
    const buf = await _sesi.unduh(sock, { type, node: msg[type], wrap: { key: m.key, message: msg } })
    return s.jenis === 'pack' ? imageToSticker(buf, { pack: s.nama, author: 'zammsdev' }) : buf
  })().catch(async (e) => { console.log('[sesi]', e?.message || e); await kirim('♛ Ada file yang gagal dibaca.'); return null }))
  await kirim(`✅ ${ke} masuk. Kirim lagi, atau ketik ${s.jenis === 'pack' ? '.packjadi' : '.gabungjadi'}`)
  return true
}
