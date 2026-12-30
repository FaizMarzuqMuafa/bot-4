// KARTU PROSES (tata letak seperti Mora MD): 1 pesan pratinjau link dengan foto Lucius di kiri.
// "Memproses..." dikirim dulu, lalu pesan YANG SAMA di-edit jadi hasil / Berhasil / Gagal.
import { rapikanTag } from './idwa.js'
import { progressImage } from './assets.js'
import { statusQuote } from '../pesan/fakequote.js'
import { menuThumb } from './assets.js'

const q = (lines) => lines.map((l) => (l === '' ? '> ⠀' : `> ${l}`)).join('\n')
const quoteBlock = (t) => q(String(t).split('\n').map((l) => l.replace(/^>\s?/, '')))

export const prosesText = (p, name) => q([`⏳ Memproses ${p}${name}, mohon tunggu...`])
export const suksesText = (p, name) => q([`✦ ✅ Berhasil — ${p}${name} selesai.`])
export const gagalText = (p, name) => q([`✧ ❌ Gagal — terjadi kesalahan di ${p}${name}.`])
export const suksesHasil = (t) => `${q(['✦ ✅ Berhasil', ''])}\n${quoteBlock(t)}`
export const gagalHasil = (t) => `${q(['✧ ❌ Gagal', ''])}\n${quoteBlock(t)}`

let thumb = null // WhatsApp membuang jpegThumbnail yang kebesaran, jadi dikecilkan sampai <= ~14 KB
async function cardThumb(config) {
  if (thumb) return thumb
  const raw = progressImage(config)
  if (!raw) return null
  try {
    const { default: sharp } = await import('sharp')
    for (const [size, quality] of [[300, 70], [300, 55], [256, 50], [200, 45], [160, 40]]) {
      thumb = await sharp(raw).resize(size, size, { fit: 'cover' }).jpeg({ quality, mozjpeg: true }).toBuffer()
      if (thumb.length <= 14_000) break
    }
  } catch (e) { console.log('[PROSES] foto gagal disiapkan:', e?.message || e) }
  return thumb
}

function build(config, text, quoted, jpegThumbnail, mentions) {
  const url = `https://${String(config.progress?.web || 'portofolio.zammsdev.biz.id').replace(/^https?:\/\//, '')}`
  const contextInfo = { stanzaId: quoted.key.id, participant: quoted.key.participant || quoted.key.remoteJid, quotedMessage: quoted.message }
  if (mentions?.length) contextInfo.mentionedJid = mentions
  return {
    extendedTextMessage: {
      text: `${url}\n\n${text}`,
      matchedText: url,
      title: config.botName,
      description: String(config.brand || config.botName).split(' · ').pop(),
      previewType: 0,
      ...(jpegThumbnail ? { jpegThumbnail } : {}),
      inviteLinkGroupTypeV2: 0,
      contextInfo
    }
  }
}

/** Kirim kartu. return { key, done, edit(text), finish(text) } atau null kalau gagal kirim. */
export async function startCard({ sock, from, config }, text) {
  if (config.progress?.kartu === false) return null // 1 perintah = 1 pesan balasan
  if (typeof sock.relayMessage !== 'function') return null
  try {
    const B = await import('zammsdev-baileys')
    const jpg = await cardThumb(config)
    const quoted = statusQuote(sock, config, menuThumb(config))
    const id = B.generateMessageIDV2?.(sock.user?.id) || B.generateMessageID()
    await sock.relayMessage(from, build(config, text, quoted, jpg), { messageId: id })
    const key = { remoteJid: from, fromMe: true, id }
    let chain = Promise.resolve()
    const card = {
      key,
      done: false,
      edit(t, mentions) {
        if (card.done) return Promise.resolve(false)
        chain = chain.then(async () => {
          try {
            if (mentions?.length) { const r = await rapikanTag(sock, from, t, mentions); t = r.text; mentions = r.mentions }
            await sock.relayMessage(from, { protocolMessage: { key, type: 14, editedMessage: build(config, t, quoted, jpg, mentions), timestampMs: Date.now() } }, { additionalAttributes: { edit: '1' } })
            return true
          } catch (e) { console.log('[PROSES] edit gagal:', e?.message || e); return false }
        })
        return chain
      },
      async finish(t, mentions) {
        if (card.done) return false
        const last = card.edit(t, mentions)
        card.done = true
        const ok = await last
        if (!ok) card.done = false
        return ok
      }
    }
    return card
  } catch (e) {
    console.log('[PROSES] kartu gagal dikirim:', e?.message || e)
    return null
  }
}

/** API lama progress({ title, steps }) yang dipakai command, sekarang memakai kartu yang sama. */
export async function startProgress(base, { title = 'Memproses', steps = [], note = '' } = {}) {
  const card = base.card || await startCard(base, q([`⏳ ${title}...`]))
  let extra = note
  let label = title
  const lines = (first) => q(extra ? [first, extra] : [first])
  const push = () => card ? card.edit(lines(`⏳ ${label}...`)) : Promise.resolve(false)
  const end = async (first, n) => {
    if (n) extra = n
    if (base.config.progress?.kartu === false && first.startsWith('✦')) return
    if (!card || !(await card.finish(lines(first)))) await base.sock.sendMessage(base.from, { text: lines(first) })
  }
  return {
    key: card?.key,
    step(i, text) { label = text || steps[i] || title; return push() },
    set(text) { label = text; return push() },
    update(n) { extra = n; return push() },
    done: (n = '') => end(`✦ ✅ Berhasil — ${title}`, n),
    fail: (n = '') => end(`✧ ❌ Gagal — ${title}`, n)
  }
}
