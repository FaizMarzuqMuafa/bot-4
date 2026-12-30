// Lucius MD - zammsdev | Kirim sambutan / perpisahan anggota grup
import { db } from '../inti/database.js'
import { digits } from '../inti/utils.js'
import { kartuWelcome } from '../media/kartuwelcome.js'

const BAWAAN = {
  welcome: `☽ ⛧ ☾
𝓛𝓾𝓬𝓲𝓾𝓼 menyambutmu, {user}

⸸ Grup : {grup}
⸸ Jiwa ke : {jumlah}

Perjanjian sudah dibuat. Baca aturan sebelum melangkah.
{desc}`,
  goodbye: `☽ ⛧ ☾
Satu jiwa telah pergi: {user}

⸸ Grup : {grup}
⸸ Tersisa : {jumlah} jiwa

Gerbang tertutup. Sampai jumpa di kegelapan.`
}

async function ambilFoto(sock, jid) {
  try {
    const url = await sock.profilePictureUrl(jid, 'image')
    const r = await fetch(url, { signal: AbortSignal.timeout(10_000) })
    return r.ok ? Buffer.from(await r.arrayBuffer()) : null
  } catch { return null }
}

export async function kirimWelcome(sock, id, jids, jenis) {
  const g = db.groups[id] || {}
  const meta = await sock.groupMetadata(id).catch(() => null)
  const grup = meta?.subject || 'grup'
  const jumlah = meta?.participants?.length || 0
  const tpl = (jenis === 'welcome' ? g.welcomeText : g.leftText) || BAWAAN[jenis]
  for (const jid of jids) {
    const isi = { user: `@${digits(jid)}`, grup, jumlah: String(jumlah || '-'), desc: String(meta?.desc || '').slice(0, 500) }
    const teks = tpl.replace(/\{(user|grup|jumlah|desc)\}/g, (_, k) => isi[k])
    const nama = db.users?.[jid]?.name || `+${digits(jid)}`
    try {
      const image = await kartuWelcome({ jenis, nama, grup, jumlah, foto: await ambilFoto(sock, jid) })
      await sock.sendMessage(id, { image, caption: teks, mentions: [jid] })
    } catch (e) {
      console.log('[welcome] canvas gagal:', e?.message || e)
      await sock.sendMessage(id, { text: teks, mentions: [jid] }).catch(() => {})
    }
  }
}
