import { menuThumb } from '../inti/assets.js'

const cache = new Map()
const TTL = 10 * 60_000

async function shrink(buf) {
  try {
    const sharp = (await import('sharp')).default
    return await sharp(buf).resize(640, 640, { fit: 'cover' }).jpeg({ quality: 70 }).toBuffer()
  } catch {
    return buf
  }
}

async function fetchPP(sock, jid) {
  try {
    const url = await sock.profilePictureUrl(jid, 'image')
    if (!url) return null
    const res = await fetch(url)
    if (!res.ok) return null
    return await shrink(Buffer.from(await res.arrayBuffer()))
  } catch {
    return null // tidak ada foto / disembunyikan
  }
}

const botJid = (sock) => `${String(sock?.user?.id || '0').split(':')[0].split('@')[0]}@s.whatsapp.net`

/** Foto profil user (kecil, JPEG). Tidak ada -> foto profil bot -> thumbnail menu. */
export async function profileThumb(sock, jid, config) {
  for (const id of [jid, botJid(sock)]) {
    if (!id) continue
    const hit = cache.get(id)
    if (hit && Date.now() - hit.at < TTL) { if (hit.buf) return hit.buf; continue }
    const buf = await fetchPP(sock, id)
    cache.set(id, { at: Date.now(), buf })
    if (buf) return buf
  }
  return menuThumb(config)
}
