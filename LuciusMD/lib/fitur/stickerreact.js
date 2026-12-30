// Lucius MD - Sticker React (cara Mora MD): owner react pesan dengan emoji pemicu -> bot menempelkan banyak stiker di pesan itu
import fs from 'fs'
import path from 'path'
import { db, save } from '../inti/database.js'
import { PATHS } from '../inti/paths.js'
import { digits } from '../inti/utils.js'

export const DIR = path.join(PATHS.database, 'react')
export const norm = (e) => String(e || '').replace(/\uFE0F/g, '').trim()
export const isEmoji = (e) => /^\p{Extended_Pictographic}/u.test(norm(e))
export function cfg() {
  const c = (db.settings.stickerReact ||= {})
  c.on ??= true; c.count ||= 15; c.delay ||= 300; c.rules ||= {}
  return c
}
export const fileOf = (name) => path.join(DIR, path.basename(String(name)))

export const _deps = {} // untuk tes: { prepare }
async function prepare(sock, buffer) {
  if (_deps.prepare) return _deps.prepare(sock, buffer)
  const B = await import('zammsdev-baileys')
  const m = await B.prepareWAMessageMedia({ sticker: buffer }, { upload: sock.waUploadToServer })
  return m.stickerMessage
}
const busy = new Set()

/** dipanggil handler untuk pesan reaksi dari owner */
export async function runStickerReact(sock, m) {
  const r = m.message?.reactionMessage
  const c = cfg()
  const file = c.rules[norm(r?.text)]
  const chat = m.key.remoteJid
  if (!c.on || !r?.key || !file || busy.has(chat) || !fs.existsSync(fileOf(file))) return 0
  busy.add(chat)
  try {
    const buf = fs.readFileSync(fileOf(file))
    const msg = await prepare(sock, buf)
    const t = r.key
    const group = chat.endsWith('@g.us')
    const mine = [sock.user?.id, sock.user?.lid].map(digits).filter(Boolean)
    // key dari sudut pandang bot (di chat pribadi, fromMe milik pe-react harus dibalik)
    const fromMe = group ? mine.includes(digits(t.participant)) : m.key.fromMe ? !!t.fromMe : !t.fromMe
    const participant = group ? t.participant || (fromMe ? sock.user?.id : undefined) : undefined
    const parent = { remoteJid: chat, id: t.id, fromMe, ...(participant ? { participant } : {}) }
    let sent = 0
    for (let i = 0; i < c.count; i++) {
      await sock.relayMessage(chat, {
        messageContextInfo: { messageAssociation: { associationType: 11, parentMessageKey: parent } },
        stickerMessage: { ...msg, height: 512, width: 512, isAnimated: buf.includes('ANIM'), contextInfo: { stanzaId: t.id, participant }, stickerSentTs: Date.now() }
      }, {})
      sent++
      if (i < c.count - 1) await new Promise((ok) => setTimeout(ok, c.delay))
    }
    return sent
  } finally { busy.delete(chat) }
}
