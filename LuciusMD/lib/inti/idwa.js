// Lucius MD - zammsdev | ID WhatsApp: di grup, tag & pengirim sering berupa LID (angka acak), bukan nomor.
// Data bot (owner/premium/ban/mute/saldo) disimpan pakai NOMOR; tag yang dikirim pakai ID peserta grup.
import { digits } from './utils.js'

const PN = '@s.whatsapp.net'
const peta = new Map() // angka LID -> nomor
const grup = new Map() // jid grup -> { at, peserta }
const idsOf = (p) => [p?.id, p?.lid, p?.phoneNumber, p?.jid].filter(Boolean)

/** Nomor yang sudah diketahui untuk sebuah id LID. Selain itu dikembalikan apa adanya. */
export const nomorDari = (jid) => peta.get(digits(jid)) || jid

async function peserta(sock, jid) {
  const c = grup.get(jid)
  if (c && Date.now() - c.at < 30_000) return c.peserta
  const meta = await sock.groupMetadata(jid).catch(() => null)
  const list = meta?.participants || []
  if (list.length) grup.set(jid, { at: Date.now(), peserta: list })
  for (const p of list) {
    const pn = idsOf(p).find((i) => i.endsWith(PN))
    if (pn) for (const i of idsOf(p)) if (i.endsWith('@lid')) peta.set(digits(i), pn)
  }
  return list
}

/** Cari nomor asli dari id LID: peserta grup dulu, lalu pemetaan LID milik WhatsApp. */
export async function cariNomor(sock, from, jid) {
  if (!String(jid || '').endsWith('@lid')) return jid
  if (!peta.has(digits(jid)) && from?.endsWith('@g.us')) await peserta(sock, from)
  if (!peta.has(digits(jid))) {
    try {
      const pn = await sock.signalRepository?.lidMapping?.getPNForLID?.(jid)
      if (pn) peta.set(digits(jid), `${digits(pn)}${PN}`)
    } catch {}
  }
  return nomorDari(jid)
}

/** Angka tersimpan yang ternyata LID (data lama) diganti nomor asli. */
export async function rapikanDaftar(sock, from, list = []) {
  const hasil = []
  for (const d of list) {
    const n = digits(await cariNomor(sock, from, `${digits(d)}@lid`).then((j) => (j.endsWith(PN) ? j : d)))
    if (n && !hasil.includes(n)) hasil.push(n)
  }
  return hasil
}

/** Sebelum pesan dikirim ke grup: samakan mention & tulisan @angka dengan ID peserta grup. */
export async function rapikanTag(sock, jid, text, mentions) {
  if (!String(jid).endsWith('@g.us') || !mentions?.length) return { text, mentions }
  const list = await peserta(sock, jid)
  const men = mentions.map((m) => {
    const p = list.find((x) => idsOf(x).some((i) => digits(i) === digits(m)))
    if (!p?.id) return m
    if (text && digits(m) !== digits(p.id)) text = text.replace(new RegExp(`@${digits(m)}(?!\\d)`, 'g'), `@${digits(p.id)}`)
    return p.id
  })
  return { text, mentions: men }
}
