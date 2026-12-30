// AI Rich: tabel dan blok kode tampil sebagai kartu WhatsApp. Diporting dari Mora MD (Zammsdev).
import { markdownToBlocks, tokenizeCode, generateMessageIDV2, generateMessageID } from 'zammsdev-baileys'
import { perbaikiJawaban } from './mdfix.js'

const CAPABILITIES = [34, 58, 29, 1, 67, 60, 55, 8]
const BOT_JID = '867051314767696@bot'
const newId = (sock) => generateMessageIDV2?.(sock?.user?.id) || generateMessageID()
const polos = (c) => String(c ?? '').replace(/\n/g, ' ').replace(/\*\*|__|`/g, '').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1 ($2)').trim() || '–'
const kosong = (c) => /^[-–—]*$/.test(String(c ?? '').trim())

function baris(b) {
  const all = [b.headers || [], ...(b.rows || [])].filter((r) => r.length)
  const n = Math.max(0, ...all.map((r) => r.length))
  let keep = [...Array(n).keys()].filter((i) => all.some((r) => !kosong(r[i])))
  if (!keep.length) keep = [...Array(n).keys()]
  return all.map((r, i) => ({ items: keep.map((k) => polos(r[k])), isHeading: i === 0 && !!b.headers?.length }))
}
const bagian = (b) => {
  if (b.type === 'table') return { messageType: 4, tableMetadata: { title: b.title || '', rows: baris(b) } }
  if (b.type === 'code') return { messageType: 5, codeMetadata: { codeLanguage: b.language || '', codeBlocks: tokenizeCode(b.code) } }
  return { messageType: 2, messageText: b.text }
}

export function adaTabelKode(md) {
  const s = perbaikiJawaban(md || '')
  if (!/\||```/.test(s)) return false
  try { return markdownToBlocks(s).some((b) => b.type === 'table' || b.type === 'code') } catch { return false }
}

export function buildAiRich(md) {
  const blocks = markdownToBlocks(perbaikiJawaban(md)).filter((b) => b && (b.type !== 'text' || String(b.text || '').trim()))
  if (!blocks.length) throw new Error('isi rich kosong')
  return {
    messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2, botMetadata: { capabilityMetadata: { capabilities: CAPABILITIES } } },
    botForwardedMessage: { message: { richResponseMessage: {
      messageType: 1,
      submessages: blocks.map(bagian),
      contextInfo: { forwardingScore: 1, isForwarded: true, forwardedAiBotMessageInfo: { botJid: BOT_JID }, forwardOrigin: 4 }
    } } }
  }
}

/** Kirim AI Rich. Melempar galat kalau gagal (pemanggil kirim teks biasa). */
export async function kirimRich(sock, jid, md) {
  const payload = buildAiRich(md)
  const id = newId(sock)
  await sock.relayMessage(jid, payload, { messageId: id })
  // edit diri sendiri supaya klien menampilkan kartunya penuh
  const edit = { botForwardedMessage: { message: { protocolMessage: { key: { remoteJid: jid, fromMe: true, id }, type: 14, editedMessage: payload } } } }
  setTimeout(() => sock.relayMessage(jid, edit, { messageId: newId(sock) }).catch(() => {}), 250).unref?.()
  return { key: { remoteJid: jid, fromMe: true, id } }
}
