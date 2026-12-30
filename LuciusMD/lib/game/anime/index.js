// Ctx bergaya Mora + pengait pesan untuk game anime
import { nomorDari } from '../../inti/idwa.js'
import { consumeBudgetAnime, budgetLobbyOpen } from './budgetAnime.js'
import { consumeBuatAnime, buatLobbyOpen, recordBuatPollVote } from './buatAnime.js'
import { quotedOf, unwrap, groupInfo } from '../../inti/kit.js'
import { digits } from '../../inti/utils.js'

const RUANG = ['join', 'gabung', 'mulai', 'start', 'keluar', 'batal', 'terima', 'tolak']
export const pollVote = (sock, m) => recordBuatPollVote(sock, m)

export async function animeCtx({ sock, m, from, isGroup, isOwner, sender, senderPn, args = [], text = '', body = '', cmd = '', prefix = '.' }) {
  const ids = [sender, senderPn, m.key.participant, m.key.participantAlt, m.key.remoteJidAlt].filter(Boolean)
  const msg = unwrap(m.message)
  let meta = null, isAdmin = isOwner
  if (isGroup && !isAdmin) { try { isAdmin = (await groupInfo({ sock, from, m, sender })).isAdmin } catch {} }
  const mentioned = msg?.extendedTextMessage?.contextInfo?.mentionedJid || []
  return {
    sock, m, jid: from, isGroup, isOwner, isAdmin, args, text, body, cmd, prefix, meta, mentioned,
    pushName: m.pushName || '', sender: { jid: sender, ids, number: digits(senderPn || sender) }, senderMention: senderPn || sender,
    reply: (t, extra = {}) => sock.sendMessage(from, { text: t, ...extra }, { quoted: m }),
    send: (content, opts) => sock.sendMessage(from, content, opts),
    react: (e) => sock.sendMessage(from, { react: { text: e, key: m.key } }).catch(() => {}),
    async target() {
      const jid = nomorDari(mentioned[0] || quotedOf(m)?.participant) || `${digits(args.find((a) => digits(a).length >= 8))}@s.whatsapp.net`
      return { ids: [jid], mentionJid: jid, number: digits(jid), name: '' }
    }
  }
}

/** Dipanggil handler untuk tiap pesan di grup / PM saat ada game. true = pesan sudah dipakai game */
export async function consumeAnime(base) {
  const { text, prefix, from } = base
  let body = text
  const p = prefix.find((x) => text.startsWith(x))
  if (p) {
    const kata = text.slice(p.length).trim().toLowerCase()
    if (!RUANG.includes(kata) || !(budgetLobbyOpen(from) || buatLobbyOpen(from))) return false
    body = kata
  }
  if (!body) return false
  const ctx = await animeCtx({ ...base, body, text: body, prefix: prefix[0] })
  return (await consumeBuatAnime(ctx)) || (await consumeBudgetAnime(ctx))
}
