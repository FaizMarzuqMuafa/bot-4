// Sesi pengumpulan media untuk render jedag jedug (per chat + per orang)
import { unwrap, downloadMedia, describeNet } from '../inti/kit.js'
import { sendInteractive } from '../pesan/card.js'
import { renderJJ } from './jjrender.js'
import sharp from 'sharp'
import tv from '../situs/templateviral.mjs'

export const SESI_MS = 10 * 60_000
const MAXMB = 50
const sesi = new Map()
export const tombol = (text, id) => ({ name: 'quick_reply', params: { display_text: text, id: `cmd:${id}` } })
/** kartu bertombol; kalau gagal jadi teks biasa berisi perintahnya */
export async function kartu(sock, from, body, flow, quoted) {
  try { await sendInteractive(sock, from, { body, footer: 'Lucius MD · Jedag Jedug', flow, quoted }) } catch (e) {
    console.log('[jj] tombol gagal:', e?.message || e)
    await sock.sendMessage(from, { text: `${body}\n\n${flow.map((b) => b.params.id ? `⛧ ${b.params.display_text} · .${b.params.id.slice(4)}` : '').join('\n')}` }, { quoted })
  }
}
export const bilah = (n, total) => { const p = Math.round((n / total) * 10); return `${'▰'.repeat(p)}${'▱'.repeat(10 - p)} ${n}/${total}` }
export const kunci = (from, sender) => `${from}|${sender}`
export const _jj = { tv, render: renderJJ, unduh: downloadMedia }

export async function unduhSitus(url) {
  const res = await fetch(url, { headers: { referer: 'https://templateviral.web.id/', 'user-agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36' }, signal: AbortSignal.timeout(60_000) })
  if (!res.ok) throw new Error(`server membalas ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length > 80 * 1024 * 1024) throw new Error('file terlalu besar')
  return buf
}

function hapus(k) { clearTimeout(sesi.get(k)?.timer); sesi.delete(k) }
function perpanjang(k, s, sock) {
  clearTimeout(s.timer)
  s.timer = setTimeout(() => { sesi.delete(k); sock.sendMessage(s.from, { text: '♛ Sesi jedag jedug habis (10 menit tanpa media). Mulai lagi: .jj ' + s.job.templateId }).catch(() => {}) }, SESI_MS)
  s.timer.unref?.()
}

export function mulaiSesi({ sock, from, sender, job, detail }) {
  const k = kunci(from, sender)
  if (sesi.get(k)?.render) return null
  hapus(k)
  const butuh = Math.max(1, job.slots?.length || job.slotCount || 1)
  const s = { from, job, detail, butuh, media: [], pesan: 0, audio: null, render: false }
  sesi.set(k, s)
  perpanjang(k, s, sock)
  return s
}
export const lihatSesi = (from, sender) => sesi.get(kunci(from, sender))
export function batalSesi(from, sender) {
  const k = kunci(from, sender)
  const s = sesi.get(k)
  if (!s || s.render) return false
  hapus(k)
  return true
}

export async function jalankan(sock, from, sender, m) {
  const k = kunci(from, sender)
  const s = sesi.get(k)
  if (!s || s.render) return
  s.render = true
  clearTimeout(s.timer)
  const kirim = (text) => sock.sendMessage(from, { text }, { quoted: m }).catch(() => {})
  try {
    const media = (await Promise.all(s.media)).filter(Boolean)
    if (!media.length) return await kirim('♛ Belum ada media yang bisa dipakai.')
    await kirim(`⏳ Merender ${s.job.title || 'template ' + s.job.templateId} pakai ${media.length} media. Tunggu ya, bisa beberapa menit.`)
    let audio = s.audio ? await s.audio : null
    if (!audio && s.detail?.previewUrl) audio = await unduhSitus(s.detail.previewUrl).catch((e) => { console.log('[jj] lagu preview gagal:', describeNet(e)); return null })
    const r = await _jj.render({ job: s.job, media, audio, onStep: (i, n) => console.log(`[jj] ${i}/${n}`) })
    await sock.sendMessage(from, { video: r.video, mimetype: 'video/mp4', caption: `✅ ${s.job.title || 'Jedag jedug'}\n⛧ ${r.W}x${r.H} · ${r.detik.toFixed(1)} detik · tanpa watermark${r.adaLagu ? '' : '\n⛧ Tanpa lagu (preview tidak bisa diambil). Ulangi dan kirim audio di sesi.'}` }, { quoted: m })
  } catch (e) {
    console.error('[jj] render gagal:', e)
    await kirim(`♛ Render gagal · ${describeNet(e).slice(0, 160)}`)
  } finally { sesi.delete(k) }
}

/** Dipanggil handler untuk pesan tanpa prefix. true = pesan dipakai sesi */
export async function consumeJj({ sock, m, from, sender }) {
  const s = sesi.get(kunci(from, sender))
  if (!s || s.render) return false
  const luar = unwrap(m.message)
  const msg = luar?.associatedChildMessage?.message || luar // foto dari album
  const doc = msg?.documentMessage
  const mime = doc?.mimetype || ''
  const type = msg?.imageMessage ? 'imageMessage' : msg?.videoMessage ? 'videoMessage' : msg?.audioMessage ? 'audioMessage' : /^(image|video|audio)\//.test(mime) ? 'documentMessage' : null
  if (!type) return false
  const node = msg[type]
  const kirim = (text) => sock.sendMessage(from, { text }, { quoted: m }).catch(() => {})
  if (Number(node.fileLength?.toNumber?.() ?? node.fileLength ?? 0) > MAXMB * 1024 * 1024) { await kirim(`♛ File terlalu besar (maks ${MAXMB} MB).`); return true }
  const video = type === 'videoMessage' || /^video\//.test(mime)
  const suara = type === 'audioMessage' || /^audio\//.test(mime)
  const ambil = Promise.resolve(_jj.unduh(sock, { type, node, wrap: { key: m.key, message: msg } }))
  perpanjang(kunci(from, sender), s, sock)
  if (suara) {
    s.audio = ambil.catch(() => null)
    await kirim('🎵 Lagu diganti pakai audio kamu. Lanjut kirim media.')
    return true
  }
  if (s.pesan >= s.butuh) return true
  const ke = ++s.pesan // urutan dipesan dulu: kirim album tetap berurutan
  s.media[ke - 1] = ambil.then(async (buf) => {
    // foto yang tidak bisa dibaca (mis. HEIC) dikonversi lewat server template
    const terbaca = video || await sharp(buf).metadata().then(() => true, () => false)
    if (!terbaca) buf = (await _jj.tv.convertMedia(buf, { kind: 'image', contentType: mime || 'image/jpeg', templateId: s.job.templateId })).bytes
    return { buf, video }
  }).catch(async (e) => { console.log('[jj] media gagal:', e?.message || e); await kirim(`♛ Media ke-${ke} gagal diunduh, dilewati.`); return null })
  if (ke >= s.butuh) await jalankan(sock, from, sender, m)
  else await kartu(sock, from, `✅ *Media masuk*\n${bilah(ke, s.butuh)}\n\nKirim ${s.butuh - ke} lagi, atau render sekarang.`, [tombol('⚡ Render Sekarang', 'jjgas'), tombol('✖ Batal', 'jjbatal')], m)
  return true
}
