// Werewolf grup (Lucius MD · Zammsdev). Peran: serigala, peramal, penjaga, warga.
import { digits } from '../inti/utils.js'

export const ruang = new Map() // chat grup -> game
export const MIN = 4
const acak = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
export const nomorDari = (...ids) => ids.map(digits).filter(Boolean)
export const cariPemain = (g, ids) => g.pemain.find((p) => p.ids.some((i) => ids.includes(i)))
const hidup = (g) => g.pemain.filter((p) => p.hidup)
export const daftar = (g) => g.pemain.map((p, i) => `${i + 1}. @${digits(p.jid)}${p.hidup ? '' : ' ☠️'}`).join('\n')
const grup = (g, text) => g.sock.sendMessage(g.chat, { text, mentions: g.pemain.map((p) => p.jid) }).catch(() => {})
const dm = (g, p, text) => g.sock.sendMessage(p.jid, { text }).catch(() => {})
export const WAKTU = { malam: 75_000, siang: 120_000 }

function jadwal(g, ms, fn) { clearTimeout(g.timer); g.timer = setTimeout(() => fn().catch((e) => console.log('[ww]', e?.message || e)), ms); g.timer.unref?.() }
export function bubar(chat) { clearTimeout(ruang.get(chat)?.timer); return ruang.delete(chat) }

export function buat(sock, chat, host) {
  if (ruang.has(chat)) return null
  const g = { sock, chat, host: host.jid, fase: 'lobi', pemain: [{ ...host, hidup: true }] }
  ruang.set(chat, g)
  jadwal(g, 10 * 60_000, async () => { bubar(chat); await grup(g, '♛ Lobi werewolf ditutup (10 menit).') })
  return g
}

export async function mulaiGame(g) {
  const n = g.pemain.length
  const peran = acak([...Array(n >= 7 ? 2 : 1).fill('serigala'), 'peramal', ...(n >= 5 ? ['penjaga'] : []), ...Array(n).fill('warga')].slice(0, n))
  g.pemain.forEach((p, i) => (p.peran = peran[i]))
  await grup(g, `🐺 Game dimulai. Cek chat pribadi untuk peranmu.\n${daftar(g)}`)
  const serigala = g.pemain.filter((p) => p.peran === 'serigala')
  for (const p of g.pemain) await dm(g, p, `♛ Peranmu: *${p.peran.toUpperCase()}*${p.peran === 'serigala' && serigala.length > 1 ? `\nKawanan: ${serigala.map((s) => digits(s.jid)).join(', ')}` : ''}`)
  await malam(g)
}

async function malam(g) {
  Object.assign(g, { fase: 'malam', aksi: {}, suara: {} })
  await grup(g, `🌙 Malam tiba. Yang punya peran, balas di chat pribadi bot (${WAKTU.malam / 1000} detik).`)
  const list = hidup(g).map((p) => `${g.pemain.indexOf(p) + 1}. ${digits(p.jid)}`).join('\n')
  const cara = { serigala: '.ww bunuh <nomor urut>', peramal: '.ww cek <nomor urut>', penjaga: '.ww jaga <nomor urut>' }
  for (const p of hidup(g)) if (cara[p.peran]) await dm(g, p, `🌙 Balas: ${cara[p.peran]}\n${list}`)
  jadwal(g, WAKTU.malam, () => pagi(g))
}

const menang = async (g) => {
  const s = hidup(g).filter((p) => p.peran === 'serigala').length
  const w = hidup(g).length - s
  if (s && s < w) return false
  bubar(g.chat)
  await grup(g, `🏆 ${s ? 'SERIGALA' : 'WARGA'} menang!\n${g.pemain.map((p, i) => `${i + 1}. @${digits(p.jid)} · ${p.peran}`).join('\n')}`)
  return true
}

async function pagi(g) {
  if (ruang.get(g.chat) !== g || g.fase !== 'malam') return
  g.fase = 'siang'
  const korban = g.aksi.bunuh
  let kabar = 'Malam ini tidak ada korban.'
  if (korban && korban !== g.aksi.jaga) { korban.hidup = false; kabar = `@${digits(korban.jid)} dimangsa. Perannya: ${korban.peran}.` }
  if (await menang(g)) return
  await grup(g, `☀️ ${kabar}\n${daftar(g)}\n\nVoting: .ww vote <nomor> (${WAKTU.siang / 1000} detik)`)
  jadwal(g, WAKTU.siang, () => gantung(g))
}

async function gantung(g) {
  if (ruang.get(g.chat) !== g || g.fase !== 'siang') return
  g.fase = 'proses'
  const hitung = new Map()
  for (const t of Object.values(g.suara)) hitung.set(t, (hitung.get(t) || 0) + 1)
  const urut = [...hitung].sort((a, b) => b[1] - a[1])
  if (urut.length && urut[0][1] !== urut[1]?.[1]) { urut[0][0].hidup = false; await grup(g, `⚖️ @${digits(urut[0][0].jid)} digantung. Perannya: ${urut[0][0].peran}.`) } else await grup(g, '⚖️ Suara seri, tidak ada yang digantung.')
  if (await menang(g)) return
  await malam(g)
}

/** aksi malam dari chat pribadi. Return teks balasan */
export async function aksi(ids, jenis, no) {
  const butuh = { bunuh: 'serigala', cek: 'peramal', jaga: 'penjaga' }[jenis]
  for (const g of ruang.values()) {
    const p = cariPemain(g, ids)
    if (!p) continue
    if (g.fase !== 'malam' || !p.hidup || p.peran !== butuh) return '♛ Kamu tidak bisa melakukan itu sekarang.'
    const t = g.pemain[no - 1]
    if (!t?.hidup) return '♛ Nomor tidak valid.'
    if (jenis === 'cek' && g.aksi.cek) return '♛ Kamu sudah mengecek malam ini.'
    if (jenis === 'bunuh' && t.peran === 'serigala') return '♛ Itu kawananmu.'
    g.aksi[jenis] = t
    const ada = (r) => hidup(g).some((x) => x.peran === r)
    if (g.aksi.bunuh && (g.aksi.cek || !ada('peramal')) && (g.aksi.jaga || !ada('penjaga'))) jadwal(g, 2000, () => pagi(g))
    return jenis === 'cek' ? `🔮 ${digits(t.jid)} adalah ${t.peran === 'serigala' ? 'SERIGALA' : 'bukan serigala'}.` : '✅ Tercatat.'
  }
  return '♛ Kamu tidak sedang main.'
}

export async function vote(g, ids, no) {
  const p = cariPemain(g, ids)
  if (g.fase !== 'siang' || !p?.hidup) return '♛ Kamu tidak bisa vote sekarang.'
  const t = g.pemain[no - 1]
  if (!t?.hidup) return '♛ Nomor tidak valid.'
  g.suara[p.jid] = t
  const n = Object.keys(g.suara).length
  if (n >= hidup(g).length) jadwal(g, 2000, () => gantung(g))
  return `✅ Suara masuk (${n}/${hidup(g).length}).`
}
