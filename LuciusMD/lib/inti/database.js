// Database per folder, boleh diedit manual (juga saat bot jalan). Lihat database/BACA-SAYA.txt
import fs from 'fs'
import path from 'path'
import { PATHS } from './paths.js'

const DIR = PATHS.database
const LAMA = path.join(DIR, 'db.json')
const DAFTAR = { owner: 'owners', premium: 'premium', banned: 'banned' } // folder -> db.settings.<kunci>
const PN = '@s.whatsapp.net', GRUP = '@g.us'
for (const d of [...Object.keys(DAFTAR), 'user', 'group', 'setting', 'stats', 'lain']) fs.mkdirSync(path.join(DIR, d), { recursive: true })

export const db = { users: {}, groups: {}, settings: {}, stats: { pesan: 0, command: 0 } }

const tahu = new Map() // file -> isi terakhir yang dibaca / ditulis bot
const rusak = new Set() // JSON salah ketik: jangan ditimpa
// ID "@lid" jadi alias tersembunyi: tidak ikut terhitung di peringkat / daftar user
const alias = (peta, lid, data) => Object.defineProperty(peta, lid, { value: data, enumerable: false, writable: true, configurable: true })
const objek = (v) => v && typeof v === 'object' && !Array.isArray(v)

/** gabung isi file ke objek lama (referensi objek tetap sama) */
function gabung(lama, baru) {
  if (!objek(lama) || !objek(baru)) return baru
  for (const k of Object.keys(lama)) if (!(k in baru)) delete lama[k]
  for (const [k, v] of Object.entries(baru)) lama[k] = gabung(lama[k], v)
  return lama
}

const nomor = (n) => String(n).replace(/\D/g, '').replace(/^0/, '62')
const namaFile = (jid) => encodeURIComponent(jid.endsWith(PN) ? jid.slice(0, -PN.length) : jid.endsWith(GRUP) ? jid.slice(0, -GRUP.length) : jid) + '.json'
const jidDari = (folder, file, isi) => {
  if (isi.jid) return isi.jid
  const n = decodeURIComponent(file.slice(0, -5))
  if (n.includes('@')) return n
  return folder === 'group' ? n + GRUP : nomor(n) + PN
}

/** hanya file yang berubah di disk yang dibaca ulang */
function baca(file, pakai) {
  let teks
  try { teks = fs.readFileSync(file, 'utf8') } catch { return }
  if (tahu.get(file) === teks) return
  try {
    pakai(JSON.parse(teks))
    tahu.set(file, teks)
    rusak.delete(file)
  } catch (e) {
    if (!rusak.has(file)) console.warn(`[db] ${path.relative(PATHS.root, file)} salah format, belum dipakai: ${e.message}`)
    rusak.add(file)
  }
}

function muat() {
  for (const [folder, kunci] of Object.entries(DAFTAR)) {
    baca(path.join(DIR, folder, `${folder}.json`), (v) => {
      if (!Array.isArray(v)) throw new Error('harus berupa daftar, contoh ["628xxx"]')
      db.settings[kunci] = v.map(nomor).filter(Boolean)
    })
  }
  baca(path.join(DIR, 'setting', 'setting.json'), (v) => {
    for (const k of Object.values(DAFTAR)) if (db.settings[k]) v[k] = db.settings[k]
    gabung(db.settings, v)
  })
  baca(path.join(DIR, 'stats', 'stats.json'), (v) => gabung(db.stats, v))
  for (const f of fs.readdirSync(path.join(DIR, 'lain'))) if (f.endsWith('.json')) baca(path.join(DIR, 'lain', f), (v) => { const k = f.slice(0, -5); db[k] = gabung(db[k], v) })
  for (const [folder, peta] of [['user', db.users], ['group', db.groups]]) {
    const dir = path.join(DIR, folder)
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.json')) continue
      baca(path.join(dir, f), (v) => {
        if (!objek(v)) throw new Error('harus berupa objek { }')
        const jid = jidDari(folder, f, v)
        const { jid: _j, ...isi } = v
        peta[jid] = gabung(peta[jid], isi)
        if (isi.lid) alias(peta, isi.lid, peta[jid])
      })
    }
    // file dihapus manual = datanya ikut dihapus
    for (const file of tahu.keys()) {
      if (path.dirname(file) !== dir || fs.existsSync(file)) continue
      const jid = jidDari(folder, path.basename(file), JSON.parse(tahu.get(file)))
      const hilang = peta[jid]
      for (const k of Object.getOwnPropertyNames(peta)) if (peta[k] === hilang) delete peta[k]
      tahu.delete(file)
    }
  }
}

function tulis(file, data) {
  if (rusak.has(file)) return
  const teks = JSON.stringify(data, null, 2)
  if (tahu.get(file) === teks && fs.existsSync(file)) return
  fs.writeFileSync(file + '.tmp', teks)
  fs.renameSync(file + '.tmp', file)
  tahu.set(file, teks)
}

function simpanSemua() {
  muat() // editan manual dibaca dulu supaya tidak tertimpa
  const { users, groups, settings, stats, ...lain } = db
  for (const [folder, kunci] of Object.entries(DAFTAR)) tulis(path.join(DIR, folder, `${folder}.json`), settings[kunci] || [])
  tulis(path.join(DIR, 'setting', 'setting.json'), Object.fromEntries(Object.entries(settings).filter(([k]) => !Object.values(DAFTAR).includes(k))))
  tulis(path.join(DIR, 'stats', 'stats.json'), stats)
  for (const [k, v] of Object.entries(lain)) if (v !== undefined) tulis(path.join(DIR, 'lain', `${k}.json`), v)
  for (const [folder, peta] of [['user', users], ['group', groups]]) {
    for (const [jid, data] of Object.entries(peta)) tulis(path.join(DIR, folder, namaFile(jid)), { jid, ...data })
  }
}

/** ID nomor & LID milik orang yang sama menunjuk satu data (1 orang = 1 file) */
export function tautkan(sender, senderPn) {
  if (!senderPn || senderPn === sender || !sender.endsWith('@lid')) return
  const data = db.users[senderPn] || db.users[sender]
  if (!data) return
  if (Object.prototype.propertyIsEnumerable.call(db.users, sender)) {
    const file = path.join(DIR, 'user', namaFile(sender))
    try { fs.rmSync(file, { force: true }) } catch {}
    tahu.delete(file)
    delete db.users[sender]
  }
  data.lid = sender
  db.users[senderPn] = data
  alias(db.users, sender, data)
}

let timer = null
export function save() {
  clearTimeout(timer)
  timer = setTimeout(() => {
    try { simpanSemua() } catch (e) { console.error('[db] gagal simpan:', e.message) }
  }, 1000)
}
export function flush() {
  clearTimeout(timer)
  try { simpanSemua() } catch {}
}

muat()
// pindahkan data lama (db.json) sekali saja; isian manual di folder tetap dipertahankan
if (fs.existsSync(LAMA)) {
  try {
    const lama = JSON.parse(fs.readFileSync(LAMA, 'utf8'))
    for (const k of ['users', 'groups']) db[k] = gabung({}, { ...(lama[k] || {}), ...db[k] })
    for (const k of Object.values(DAFTAR)) db.settings[k] = [...new Set([...(lama.settings?.[k] || []), ...(db.settings[k] || [])].map(nomor))]
    for (const [k, v] of Object.entries(lama.settings || {})) db.settings[k] ??= v
    Object.assign(db.stats, lama.stats || {})
    for (const [k, v] of Object.entries(lama)) db[k] ??= v
    simpanSemua()
    fs.renameSync(LAMA, LAMA + '.lama')
    console.log('[db] data lama db.json dipindah ke folder database/')
  } catch (e) { console.error('[db] gagal pindah db.json:', e.message) }
}
simpanSemua() // bikin file yang belum ada
setInterval(() => { try { muat() } catch (e) { console.error('[db]', e.message) } }, 5000).unref()

process.on('exit', flush)
process.once('SIGINT', () => { flush(); process.exit(0) })
process.once('SIGTERM', () => { flush(); process.exit(0) })
