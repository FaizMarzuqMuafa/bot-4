// Lucius MD - zammsdev | hook & jadwal fitur grup (data di database/group)
import { db, save } from '../inti/database.js'
import { digits } from '../inti/utils.js'
import { unwrap, groupInfo } from '../inti/kit.js'

export const gr = (chat) => (db.groups[chat] ||= {})
const LINK_GC = /chat\.whatsapp\.com\/[A-Za-z0-9]{15,}|whatsapp\.com\/channel\//i
export const PROTEKSI = {
  linkgc: (msg, teks) => LINK_GC.test(teks),
  tagsw: (msg) => !!msg?.groupStatusMentionMessage,
  virtex: (msg, teks) => teks.length > 8000,
  forward: (msg) => Object.values(msg || {}).some((v) => v?.contextInfo?.isForwarded),
  kontak: (msg) => !!(msg?.contactMessage || msg?.contactsArrayMessage),
  lokasi: (msg) => !!(msg?.locationMessage || msg?.liveLocationMessage),
  polling: (msg) => !!(msg?.pollCreationMessage || msg?.pollCreationMessageV3)
}

/** Dipanggil tiap pesan grup. true = pesan jangan diproses lagi. */
export async function saringGrup({ sock, m, from, sender, isOwner }) {
  const g = gr(from), now = Date.now()
  g.sejak ||= now
  g.aktif ||= {}
  const a = (g.aktif[sender] ||= { n: 0 })
  a.n++; a.at = now
  if (!(gr.simpan > now - 60_000)) { gr.simpan = now; save() }
  const msg = unwrap(m.message)
  const teks = msg?.conversation || msg?.extendedTextMessage?.text || msg?.imageMessage?.caption || msg?.videoMessage?.caption || ''
  const kena = Object.keys(g.proteksi || {}).find((k) => PROTEKSI[k]?.(msg, teks))
  if (!kena && !g.onlyAdmin) return false
  if (isOwner) return false
  let info
  try { info = await groupInfo({ sock, m, from, sender, isOwner }) } catch { return false }
  if (info.isAdmin) return false
  // onlyadmin: bot mengabaikan perintah anggota biasa (pesan tidak dihapus)
  if (kena && info.isBotAdmin) { await sock.sendMessage(from, { delete: m.key }).catch(() => {}); return true }
  return !!g.onlyAdmin
}

const jam = (now) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now)
const sudah = new Set()
export async function tickGrup(sock, now = new Date()) {
  const s = jam(now), hari = now.toISOString().slice(0, 10)
  for (const [chat, g] of Object.entries(db.groups)) {
    for (const [aksi, setting] of [['buka', 'not_announcement'], ['tutup', 'announcement']]) {
      const tanda = `${chat}|${hari}|${aksi}|${s}`
      if (g.jadwal?.[aksi] !== s || sudah.has(tanda)) continue
      sudah.add(tanda)
      try {
        await sock.groupSettingUpdate(chat, setting)
        await sock.sendMessage(chat, { text: `♛ Grup di${aksi} otomatis (${s} WIB).` })
      } catch (e) { console.log('[jadwal grup]', e?.message || e) }
    }
  }
}

/** Anggota baru: kirim intro kalau sudah diatur */
export async function sapaIntro(sock, id, jids) {
  const intro = db.groups[id]?.intro
  if (!intro) return
  for (const j of jids) await sock.sendMessage(id, { text: `♛ @${digits(j)} isi intro dulu ya\n\n${intro}`, mentions: [j] }).catch(() => {})
}
