// ======================================================================
// Lucius MD · zammsdev
// index.js = inti bot: pemasang paket, koneksi, handler pesan, menu,
// serta command umum, group, dan owner. Fitur lain ada di LuciusMD/plugin/
// ======================================================================
import fs from 'fs'
import path from 'path'
import { createHash } from 'crypto'
import { spawnSync } from 'child_process'
import { createRequire } from 'module'
import { fileURLToPath } from 'url'

// ----------------------------------------------------------------------
// PEMASANG PAKET: seperti Mora, semua paket di package.json dipasang otomatis saat npm start
// ----------------------------------------------------------------------
const ROOT = path.dirname(fileURLToPath(import.meta.url))
process.chdir(ROOT)

function pasangPaket() {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
  const ada = (n) => fs.existsSync(path.join(ROOT, 'node_modules', n, 'package.json'))
  const sidik = createHash('sha256').update(JSON.stringify([pkg.dependencies, pkg.optionalDependencies])).digest('hex')
  const tanda = path.join(ROOT, 'storage', '.paket-terpasang')
  const lama = fs.existsSync(tanda) ? fs.readFileSync(tanda, 'utf8') : ''
  const kurang = () => Object.keys(pkg.dependencies || {}).filter((n) => !ada(n))
  if (lama === sidik && !kurang().length) return
  console.log('[PASANG] memasang paket dari package.json, tunggu beberapa menit...')
  const hasil = spawnSync('npm', ['install', '--no-audit', '--no-fund', '--legacy-peer-deps'], {
    cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32'
  })
  if (hasil.status !== 0 || kurang().length) {
    console.error(`[PASANG] npm install gagal${kurang().length ? ': ' + kurang().join(', ') : ''}. Cek pesan di atas lalu jalankan ulang.`)
    process.exit(1)
  }
  fs.mkdirSync(path.dirname(tanda), { recursive: true })
  fs.writeFileSync(tanda, sidik)
}
pasangPaket()

// ======================================================================
// lib/boot.js
// ======================================================================
const M_lib_boot = await (async () => {
const { default: fs } = (await import('fs'))
const { default: path } = (await import('path'))
const { createRequire } = (await import('module'))
const { PATHS } = (await import('./LuciusMD/lib/inti/paths.js'))
// Disiapkan PALING AWAL (diimpor pertama di index.js):
// 1) font bawaan untuk teks di stiker - server/panel sering tidak punya font, hasilnya stiker kosong
// 2) ffmpeg-static dimasukkan ke PATH





try {
  fs.mkdirSync(PATHS.storage, { recursive: true })
  // seperti Mora: file sementara (enkripsi media, ffmpeg) jangan di /tmp panel yang kecil
  const temp = path.join(PATHS.deps, 'sistem')
  fs.mkdirSync(temp, { recursive: true })
  process.env.TMPDIR = process.env.TMP = process.env.TEMP = temp
  const cache = path.join(PATHS.deps, 'fontcache')
  const conf = path.join(PATHS.storage, 'fonts.conf')
  const dirs = [path.join(PATHS.assets, 'fonts'), '/usr/share/fonts', '/usr/local/share/fonts']
  const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const alias = ['sans-serif', 'Arial'].map((f) => `<alias><family>${f}</family><prefer><family>DejaVu Sans</family></prefer></alias>`).join('')
  fs.writeFileSync(conf, `<?xml version="1.0"?><fontconfig>${dirs.map((d) => `<dir>${xml(d)}</dir>`).join('')}<cachedir>${xml(cache)}</cachedir>${alias}</fontconfig>`)
  process.env.FONTCONFIG_FILE = conf
} catch (e) { console.warn('[font]', e.message) }

try {
  const bin = createRequire(path.join(PATHS.root, 'package.json'))('ffmpeg-static')
  if (bin && fs.existsSync(bin)) process.env.PATH = `${path.dirname(bin)}${path.delimiter}${process.env.PATH || ''}`
} catch {}
})()

// ======================================================================
// lib/loader.js
// ======================================================================
const M_lib_loader = await (async () => {
const { aturKategori } = (await import('./LuciusMD/lib/inti/kategori.js'))
const { default: fs } = (await import('fs'))
const { default: path } = (await import('path'))
const { pathToFileURL } = (await import('url'))
const { PATHS } = (await import('./LuciusMD/lib/inti/paths.js'))
function walk(dir) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name)
    if (e.isDirectory()) return walk(full)
    return e.isFile() && e.name.endsWith('.js') ? [full] : []
  })
}

// Muat semua file .js di LuciusMD/plugin/ (subfolder = kategori menu)
async function loadCommands(bawaan = []) {
  const map = new Map()
  const list = []

  for (const file of walk(PATHS.command).sort()) {
    const shown = path.relative(PATHS.command, file)
    try {
      const mod = (await import(pathToFileURL(file).href)).default
      const folder = path.relative(PATHS.command, path.dirname(file)).split(path.sep)[0]
      // 1 file = 1 command (object) ATAU 1 file = banyak command (array)
      for (const cmd of Array.isArray(mod) ? mod : [mod]) {
        if (!cmd?.name || typeof cmd.run !== 'function') {
          console.warn(`[command] dilewati (format salah): ${shown}`)
          continue
        }
        cmd.category ||= folder || 'umum'
        list.push(cmd)
        for (const n of [cmd.name, ...(cmd.aliases || [])]) {
          const key = n.toLowerCase()
          if (map.has(key)) console.warn(`[command] nama dobel "${key}" di ${shown}`)
          map.set(key, cmd)
        }
      }
    } catch (e) {
      console.error(`[command] gagal muat ${shown}:`, e.message)
    }
  }
  // command bawaan index.js (umum, group, owner)
  for (const [kategori, mod] of bawaan) {
    for (const cmd of Array.isArray(mod) ? mod : [mod]) {
      cmd.category ||= kategori
      list.push(cmd)
      for (const n of [cmd.name, ...(cmd.aliases || [])]) {
        const key = n.toLowerCase()
        if (map.has(key)) console.warn(`[command] nama dobel "${key}" di index.js`)
        map.set(key, cmd)
      }
    }
  }
  aturKategori(list)
  return { map, list }
}
return { loadCommands }
})()

// ======================================================================
// lib/konsol-art.js
// ======================================================================
const M_lib_konsol_art = await (async () => {

// Wajah iblis bertanduk, braille 30x15 = 1:1
const ARTS = [[
  '⠀⢠⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⡄⠀',
  '⠀⣿⣧⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⣼⣿⠀',
  '⠀⣿⣿⣷⣄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣠⣾⣿⣿⠀',
  '⠀⢹⡿⣫⡿⣳⡦⣄⡀⠀⠀⢀⣀⣀⣤⣤⣀⣀⡀⠀⠀⢀⣠⢴⣞⢿⣝⢿⡏⠀',
  '⠀⠀⠙⢿⣾⣯⡾⣫⣿⠟⠋⠉⠁⠀⢠⡄⠀⠈⠉⠙⠻⣿⣝⢷⣽⣷⡿⠋⠀⠀',
  '⠀⠀⠀⠀⠈⠙⢻⡟⠁⠀⠀⠀⠀⠀⢸⡇⠀⠀⠀⠀⠀⠈⢻⡟⠋⠁⠀⠀⠀⠀',
  '⠀⠀⠀⠙⣶⣦⣼⢠⣄⡀⠀⠀⠀⠀⢸⡇⠀⠀⠀⠀⢀⣠⡄⣧⣴⣶⠏⠀⠀⠀',
  '⠀⠀⠀⠀⠘⢿⣿⡜⢿⣿⣷⣦⣄⡀⠸⠇⢀⣠⣴⣾⣿⡿⢣⣿⡿⠃⠀⠀⠀⠀',
  '⠀⠀⠀⠀⠀⠈⠻⡇⠀⢰⣭⢙⡛⠿⠃⠘⠿⢛⡋⣭⡆⠀⢸⠟⠁⠀⠀⠀⠀⠀',
  '⠀⠀⠀⠀⠀⠀⠐⡹⣄⠀⠉⠈⠁⠀⢸⡇⠀⠈⠁⠉⠀⢠⢏⠂⠀⠀⠀⠀⠀⠀',
  '⠀⠀⠀⠀⠀⠀⠀⠹⢿⣶⣄⡀⠀⠀⣾⣷⠀⠀⢀⣠⣶⡿⠏⠀⠀⠀⠀⠀⠀⠀',
  '⠀⠀⠀⠀⠀⠀⠀⠀⠉⣿⠋⠀⠀⠐⠃⠘⠂⠀⠀⠙⣿⠁⠀⠀⠀⠀⠀⠀⠀⠀',
  '⠀⠀⠀⠀⠀⠀⠀⠀⠀⠸⣿⡖⢤⠲⠖⠲⠖⡤⢲⣿⠇⠀⠀⠀⠀⠀⠀⠀⠀⠀',
  '⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠘⢧⢦⣀⢀⡀⣀⡴⡼⠃⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀',
  '⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠈⠣⡈⠉⠉⢁⠔⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀',
]]
return { ARTS }
})()

// ======================================================================
// lib/konsol.js
// ======================================================================
const M_lib_konsol = await (async () => {
const { default: util } = (await import('util'))
const { ARTS } = M_lib_konsol_art
// Console Lucius gaya Mora: karakter braille + LUCIUS, panel status, progress bar, equalizer, log errors.
// Log biasa tidak dicetak; yang tampil hanya banner, peringatan, dan error.



const PK = [225, 20, 30], WH = [255, 70, 60], GRY = [140, 90, 92], KUNING = [251, 191, 36], MERAH = [255, 80, 80], GELAP = [95, 0, 8]
const warna = (c, t) => `\x1b[38;2;${c[0]};${c[1]};${c[2]}m${t}\x1b[0m`
const campur = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
const gradasi = (rows) => rows.map((l, i) => warna(campur(WH, PK, i / Math.max(1, rows.length - 1)), l))
const NAMA = ['█   █ █ █▀▀ █ █ █ █▀▀', '█▄▄ █▄█ █▄▄ █ █▄█ ▄██']
const jam = () => new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Jakarta' })
const lama = (s) => { const j = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return j ? `${j}j ${m}m` : m ? `${m}m ${Math.floor(s % 60)}d` : `${Math.floor(s)}d` }

const state = { wa: 'menunggu', akun: '', cmds: 0, versi: '' }
const errors = []
let art = null
const out = (s) => process.stdout.write(`${s}\n`)

function banner() {
  art ||= ARTS[0]
  const online = state.wa === 'terhubung'
  const mem = Math.round(process.memoryUsage().rss / 1048576)
  const akun = state.akun.length > 8 ? `${state.akun.slice(0, 4)}••••${state.akun.slice(-3)}` : state.akun
  const titik = (n, v, c) => `${warna(PK, '● ')}${warna(WH, n.padEnd(7))}${warna(c || (online ? PK : GRY), v)}`
  const kanan = [
    ...NAMA.map((l, i) => warna(i ? PK : WH, l)), '',
    warna(PK, online ? 'Iblis bangkit!' : 'Memanggil iblis...'), '',
    titik('WA', state.wa, state.wa === 'putus' ? MERAH : null),
    titik('Akun', akun || '-'),
    titik('Cmds', String(state.cmds || '-')),
    titik('Uptime', lama(process.uptime())),
    titik('RAM', `${mem} MB`),
    titik('Node', process.version),
    titik('Error', String(errors.length), errors.length ? MERAH : null)
  ]
  const w = Math.min(process.stdout.columns || 54, 56)
  const baris = art.map((l, i) => `${warna(campur(WH, GELAP, (i / art.length) * 0.75), l)}  ${kanan[i] || ''}`)
  return ['', ...baris, warna(PK, '▂'.repeat(w)), `${warna(GELAP, '────')}${warna(PK, ' log dosa ')}${warna(GELAP, '─'.repeat(Math.max(4, w - 15)))}${warna(PK, '●')}`].join('\n')
}

const barisError = (e) => `${warna(GRY, e.t)} ${warna(e.c, e.ikon)} ${warna(e.c, e.teks)}`
function gambar() {
  process.stdout.write('\x1b[2J\x1b[3J\x1b[H')
  out(banner())
  for (const e of errors) out(barisError(e))
}
function catat(ikon, c, args) {
  const e = { t: jam(), ikon, c, teks: util.format(...args).slice(0, 600) }
  errors.push(e)
  if (errors.length > 10) errors.shift()
  out(barisError(e))
}

/** status: 'menunggu' | 'menyambung' | 'terhubung' | 'putus'. Banner digambar ulang saat tersambung. */
function setKonsol(data) {
  Object.assign(state, data)
  if (data.wa === 'terhubung') gambar()
}

function pasangKonsol({ versi } = {}) {
  state.versi = versi || '2.0.0'
  console.log = () => {}
  console.info = () => {}
  console.warn = (...a) => catat('⚠', KUNING, a)
  console.error = (...a) => catat('✖', MERAH, a)
  process.removeAllListeners('warning') // sembunyikan ExperimentalWarning WebSocket HTTP2
  gambar()
}
return { banner, setKonsol, pasangKonsol }
})()

// ======================================================================
// lib/kartuowner.js
// ======================================================================
const M_lib_kartuowner = await (async () => {
const { default: path } = (await import('node:path'))
const { PATHS } = (await import('./LuciusMD/lib/inti/paths.js'))
// Kartu owner gaya jendela, brutalisme hitam-putih + keterangan developer



const W = 1200, H = 900
const HITAM = '#0a0a0a', KERTAS = '#f2f1ec', PUTIH = '#fff'
const DEV = { nama: 'ZAMMSDEV', nomor: '6287883931360', web: 'portofolio.zammsdev.biz.id' }
const NO = `+${DEV.nomor.slice(0, 2)} ${DEV.nomor.slice(2, 5)}-${DEV.nomor.slice(5, 9)}-${DEV.nomor.slice(9)}`

async function kartuOwner({ bot = 'LUCIUS MD' } = {}) {
  const { createCanvas, loadImage, GlobalFonts } = await import('@napi-rs/canvas')
  GlobalFonts.registerFromPath(path.join(PATHS.assets, 'fonts', 'Inter-Bold.otf'), 'LB')
  GlobalFonts.registerFromPath(path.join(PATHS.assets, 'fonts', 'Inter-Medium.otf'), 'LM')
  const img = await loadImage(path.join(PATHS.assets, 'banner-owner.jpg'))
  const c = createCanvas(W, H)
  const g = c.getContext('2d')
  const nama = bot.toUpperCase()

  const isi = (w, x, y, lw, lh) => { g.fillStyle = w; g.fillRect(x, y, lw, lh) }
  const garis = (x, y, w, h, t = 6, warna = HITAM) => { g.lineWidth = t; g.strokeStyle = warna; g.strokeRect(x, y, w, h) }
  const kotak = (x, y, w, h, warna = PUTIH, bayang = 12) => {
    if (bayang) isi(HITAM, x + bayang, y + bayang, w, h)
    isi(warna, x, y, w, h); garis(x, y, w, h)
  }
  // teks dikecilkan otomatis supaya muat di lebar maks
  const tulis = (t, x, y, px, warna = HITAM, maks = W, rata = 'left', font = 'LB') => {
    g.font = `${px}px ${font}`
    while (px > 14 && g.measureText(t).width > maks) g.font = `${--px}px ${font}`
    g.fillStyle = warna; g.textAlign = rata; g.fillText(t, x, y); g.textAlign = 'left'
  }
  // banner hitam-putih memenuhi kotak; fx = titik fokus horizontal
  const foto = (x, y, w, h, fx = 0.5) => {
    const s = Math.max(w / img.width, h / img.height)
    const sw = w / s, sh = h / s
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip()
    g.filter = 'grayscale(100%) contrast(125%)'
    g.drawImage(img, (img.width - sw) * fx, (img.height - sh) / 2, sw, sh, x, y, w, h)
    g.restore()
  }

  // JENDELA sistem
  isi(KERTAS, 0, 0, W, H)
  g.fillStyle = '#c9c8c2'; for (let y = 15; y < H; y += 30) for (let x = 15; x < W; x += 30) g.fillRect(x, y, 4, 4)
  kotak(50, 45, 1090, 570, PUTIH, 18)
  isi(HITAM, 50, 45, 1090, 68)
  for (let i = 0; i < 3; i++) kotak(72 + i * 46, 65, 28, 28, PUTIH, 0)
  tulis('developer.exe', 1115, 91, 30, PUTIH, 400, 'right')
  foto(75, 135, 1040, 455); garis(75, 135, 1040, 455)
  kotak(50, 660, 520, 190, PUTIH, 16)
  tulis(nama, 80, 750, 74, HITAM, 460)
  tulis('SISTEM AKTIF · AKSES OWNER', 82, 812, 26, HITAM, 460)
  kotak(620, 660, 520, 190, HITAM, 16)
  tulis(`DEVELOPER · ${DEV.nama}`, 650, 712, 28, PUTIH, 460)
  tulis(NO, 650, 780, 48, PUTIH, 460)
  tulis(DEV.web, 650, 825, 24, PUTIH, 460, 'left', 'LM')
  return c.toBuffer('image/png')
}
return { DEV, kartuOwner }
})()

// ======================================================================
// lib/sambutan.js
// ======================================================================
const M_lib_sambutan = await (async () => {
const { db } = (await import('./LuciusMD/lib/inti/database.js'))
const { kartuOwner, DEV } = M_lib_kartuowner
const { kirimKartu, SITUS } = (await import('./LuciusMD/lib/pesan/kartulink.js'))
const { digits } = (await import('./LuciusMD/lib/inti/utils.js'))
const { getSambutanMsg } = (await import('./LuciusMD/lib/inti/.core.js'))
// Pesan sambutan ke owner, dikirim tiap npm start






const PESAN = getSambutanMsg()
let sudah = false // sekali per start/restart, TIDAK diulang walau gagal atau nyambung ulang

// nomor boleh ditulis 08xx / +62 xxx, disamakan jadi 62xxx
const rapikan = (n) => digits(n).replace(/^0/, '62')

async function kirimSambutan(sock, config) {
  if (sudah) return
  sudah = true
  try {
    // jeda disimpan di file, jadi tetap berlaku walau proses bot mati lalu hidup lagi
    const { PATHS } = await import('./LuciusMD/lib/inti/paths.js')
    const tanda = path.join(PATHS.storage, 'sambutan-terakhir.txt')
    const lewat = Date.now() - (fs.existsSync(tanda) ? Number(fs.readFileSync(tanda, 'utf8')) || 0 : 0)
    if (lewat < 30 * 60_000) return console.warn(`[sambutan] dilewati, terakhir dikirim ${Math.round(lewat / 1000)} dtk lalu (kalau bot tidak direstart manual, berarti prosesnya mati sendiri)`)
    fs.writeFileSync(tanda, String(Date.now()))
    let daftar = [...(config.owner || []), ...(db.settings.owners || [])].map(rapikan).filter(Boolean)
    // owner belum diisi: kirim ke nomor bot sendiri
    if (!daftar.length) daftar = [digits(String(sock.user?.id || '').split(':')[0])].filter(Boolean)
    let image
    try {
      image = await kartuOwner({ bot: config.botName })
    } catch (e) { console.warn('[sambutan] canvas:', e?.message || e) }
    const teks = `${PESAN}\n\n👨‍💻 Developer ZammsDev\n+${DEV.nomor}`
    for (const nomor of new Set(daftar)) {
     try {
      const jid = `${nomor}@s.whatsapp.net`
      // kartu link besar, sama seperti .me
      if (image) await kirimKartu({ sock, from: jid }, { image, teks, judul: config.botName, ket: 'Zammsdev Developer', linkAtas: config.channelLink, saluran: config.react?.saluran, dokumen: false })
      else await sock.sendMessage(jid, { text: `${SITUS}\n${config.channelLink}\n\n${teks}`, linkPreview: null, contextInfo: { isForwarded: true, forwardingScore: 1, forwardedNewsletterMessageInfo: { newsletterJid: config.react?.saluran?.jid, newsletterName: config.react?.saluran?.nama, serverMessageId: 100 } } })
      console.warn(`[sambutan] terkirim ke ${nomor.slice(0, 4)}••••${nomor.slice(-3)}`)
     } catch (e) { console.warn('[sambutan] gagal:', e?.message || e) }
    }
  } catch (e) {
    console.warn('[sambutan] gagal:', e?.message || e)
  }
}
return { kirimSambutan }
})()

// ======================================================================
// lib/hooks.js
// ======================================================================
const M_lib_hooks = await (async () => {
const { digits } = (await import('./LuciusMD/lib/inti/utils.js'))
const { groupInfo, unwrap, clip } = (await import('./LuciusMD/lib/inti/kit.js'))
// Lucius MD - zammsdev
// Pengait yang jalan di SETIAP pesan (bukan cuma perintah): antilink, afk.



const SPAM = new Map()
// daftar kata kasar umum (huruf kecil, tanpa tanda baca)
const TOXIC = /\b(anjing|anjir|bangsat|babi|bajingan|brengsek|kontol|memek|ngentot|tolol|goblok|bego|kampret|asu|jancok|jancuk|pantek|tai|setan|sialan)\b/
const LINK = /(chat\.whatsapp\.com\/[A-Za-z0-9]{10,}|whatsapp\.com\/channel\/)/i

/** status yang dikirim ke grup (SWGC) */
function statusGrup(raw) {
  const o = raw?.ephemeralMessage?.message || raw || {}
  if (o.groupStatusMessage || o.groupStatusMessageV2 || o.groupStatusMentionMessage || o.statusMentionMessage) return true
  return Object.values(o).some((v) => v?.contextInfo?.isGroupStatus || v?.message?.extendedTextMessage?.contextInfo?.isGroupStatus)
}

/** return true kalau pesan sudah ditangani (mis. dihapus) dan tidak perlu diproses lebih lanjut */
async function runHooks(ctx) {
  const { sock, m, from, text, isGroup, db, save, sender, isOwner } = ctx
  if (!isGroup) return false
  const g = db.groups[from]

  // ---- antiswgc: hapus status yang dikirim ke grup (admin & owner tidak kena) ----
  if (g?.antiswgc && statusGrup(m.message) && !isOwner) {
    try {
      const info = await groupInfo(ctx)
      if (info.isBotAdmin && !info.isAdmin) {
        await sock.sendMessage(from, { delete: m.key }).catch(() => {})
        const who = ctx.senderPn || sender
        await sock.sendMessage(from, { text: `♛ @${digits(who)} dilarang kirim status grup di sini.`, mentions: [who] })
        if (g.antiswgc === 'kick') await sock.groupParticipantsUpdate(from, [info.resolve(sender)], 'remove').catch(() => {})
        return true
      }
    } catch (e) { console.log('[antiswgc]', e?.message || e) }
  }

  // ---- antilink ----
  if (g?.antilink && LINK.test(text) && !isOwner) {
    try {
      const info = await groupInfo(ctx)
      if (info.isBotAdmin && !info.isAdmin) {
        await sock.sendMessage(from, { delete: m.key }).catch(() => {})
        const tag = `@${digits(ctx.senderPn || sender)}`
        await sock.sendMessage(from, { text: `♛ ${tag} dilarang kirim link grup/saluran di sini.`, mentions: [ctx.senderPn || sender] })
        if (g.antilink === 'kick') await sock.groupParticipantsUpdate(from, [info.resolve(sender)], 'remove').catch(() => {})
        return true
      }
    } catch {}
  }

  // ---- mute (anggota dibisukan), antitoxic, antispam: hanya bila bot admin ----
  if (!isOwner && g && (g.muted?.length || g.antitoxic || g.antispam)) {
    try {
      const info = await groupInfo(ctx)
      if (info.isBotAdmin && !info.isAdmin) {
        const who = digits(ctx.senderPn || sender)
        const del = () => sock.sendMessage(from, { delete: m.key }).catch(() => {})
        if (g.muted?.includes(who)) { await del(); return true }
        if (g.antitoxic && TOXIC.test(text.toLowerCase().replace(/[^a-z0-9 ]/g, ''))) {
          await del()
          const w = ((g.warns ||= {})[who] = (g.warns[who] || 0) + 1)
          save()
          await sock.sendMessage(from, { text: `♛ @${who} jaga ucapanmu. Peringatan ${w}/3.`, mentions: [ctx.senderPn || sender] })
          if (w >= 3) { delete g.warns[who]; save(); await sock.groupParticipantsUpdate(from, [info.resolve(sender)], 'remove').catch(() => {}) }
          return true
        }
        if (g.antispam) {
          const k = `${from}|${who}`, now = Date.now(), arr = (SPAM.get(k) || []).filter((t) => now - t < 8000)
          arr.push(now); SPAM.set(k, arr)
          if (arr.length >= 7) { SPAM.delete(k); await del(); await sock.sendMessage(from, { text: `♛ @${who} jangan spam.`, mentions: [ctx.senderPn || sender] }); return true }
        }
      }
    } catch {}
  }

  // ---- afk: yang kembali & yang ditandai ----
  const me = db.users[sender]
  if (me?.afk) {
    const lama = Math.max(1, Math.round((Date.now() - me.afk.since) / 60000))
    delete me.afk
    save()
    await sock.sendMessage(from, { text: `♛ Selamat datang kembali, kamu afk selama ${lama} menit.` }, { quoted: m })
  }
  const msg = unwrap(m.message)
  const mentioned = msg?.extendedTextMessage?.contextInfo?.mentionedJid || []
  const part = msg?.extendedTextMessage?.contextInfo?.participant
  for (const jid of [...new Set([...mentioned, part].filter(Boolean))]) {
    const u = db.users[jid] || Object.entries(db.users).find(([k]) => digits(k) === digits(jid))?.[1]
    if (u?.afk) {
      await sock.sendMessage(from, { text: `♛ Dia sedang afk\n⛧ Alasan · ${clip(u.afk.reason, 120)}\n⛧ Sejak · ${Math.round((Date.now() - u.afk.since) / 60000)} menit lalu` }, { quoted: m })
    }
  }
  return false
}
return { runHooks }
})()

// ======================================================================
// lib/reactstatus.js
// ======================================================================
const M_lib_reactstatus = await (async () => {
const { default: fs } = (await import('fs'))
const { default: path } = (await import('path'))
const { default: crypto } = (await import('crypto'))
const { PATHS } = (await import('./LuciusMD/lib/inti/paths.js'))
// Lucius MD - zammsdev
// Status perintah berupa STIKER yang menempel di pesan perintah (sticker annotation WhatsApp),
// bukan react emoji: "tunggu yaa masih proses" -> "syudahh nih berhasil" / "gagal wok".
// Gambarnya: assets/react/{proses,berhasil,gagal}.webp (ganti file-nya kalau mau stiker lain).





const ANNOTATION = 11 // associationType: sticker annotation
const _deps = {} // untuk tes: { prepare }

const cache = new Map() // file+mtime -> { msg, at }  (diunggah sekali, dipakai ulang 1 jam)
const state = new Map() // chat:idPesan -> { kind, sent, chain }

/** Cari file gambar untuk status (proses | berhasil | gagal) */
function reactFile(kind, config) {
  const name = config.react?.files?.[kind] || kind
  for (const ext of ['.webp', '.png', '.jpg', '.jpeg']) {
    const p = path.join(PATHS.assets, 'react', name.replace(/\.(webp|png|jpe?g)$/i, '') + ext)
    if (fs.existsSync(p)) return p
  }
  return null
}

async function toWebp(buf) {
  const { default: sharp } = await import('sharp')
  return sharp(buf).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 80 }).toBuffer()
}

async function defaultPrepare(sock, buffer) {
  const B = await import('zammsdev-baileys')
  const m = await B.prepareWAMessageMedia({ sticker: buffer }, { upload: sock.waUploadToServer })
  if (!m?.stickerMessage) throw new Error('upload stiker gagal')
  return m.stickerMessage
}

async function stickerOf(sock, file) {
  const k = `${file}:${fs.statSync(file).mtimeMs}`
  const hit = cache.get(k)
  if (hit && Date.now() - hit.at < 3600_000) return hit
  const buf = await toWebp(fs.readFileSync(file))
  const out = { msg: await (_deps.prepare || defaultPrepare)(sock, buf), at: Date.now() }
  cache.set(k, out)
  return out
}

// label "Diteruskan dari saluran" (Mora memasangnya di semua stiker)
function channelInfo(config) {
  const c = config.react?.saluran ?? { jid: '120363411384052687@newsletter', nama: 'Zammsdev - Euggy' }
  if (!c?.jid?.endsWith('@newsletter')) return {}
  return { isForwarded: true, forwardingScore: 1, forwardedNewsletterMessageInfo: { newsletterJid: c.jid, newsletterName: c.nama || config.botName, serverMessageId: 100 } }
}

async function attach(sock, chat, key, file, config) {
  const s = await stickerOf(sock, file)
  const participant = chat.endsWith('@g.us') ? key.participant || (key.fromMe ? sock.user?.id : undefined) : undefined
  const messageId = `3EB0${crypto.randomBytes(9).toString('hex').toUpperCase()}`
  await sock.relayMessage(chat, {
    messageContextInfo: { messageAssociation: { associationType: ANNOTATION, parentMessageKey: { ...key, ...(participant ? { participant } : {}) } } },
    stickerMessage: {
      ...s.msg, height: 512, width: 512, isAnimated: false,
      contextInfo: { stanzaId: key.id, participant, ...channelInfo(config) }, stickerSentTs: Date.now(),
      isAvatar: false, isAiSticker: false, isLottie: false, premium: 0
    }
  }, { messageId })
  console.log(`[react] stiker ditempel (${path.basename(file)})`)
  return messageId
}

const EMOJI = { proses: '⏳', berhasil: '✅', gagal: '❌' }

/**
 * Tempel stiker status di pesan perintah. kind = 'proses' | 'berhasil' | 'gagal'.
 * Urutan per pesan dijaga: stiker proses selalu terkirim dulu, baru diganti hasilnya (proses dihapus).
 * Kalau gambarnya tidak ada / gagal kirim: tidak ada react, kecuali react.emojiCadangan = true.
 */
function reactStatus(sock, config, chat, key, kind, m) {
  if (config.react?.stiker !== false && config.react?.mode === 'balas') return replyStatus(sock, config, chat, m || { key, message: { conversation: '' } }, kind)
  // react emoji biasa (⏳ ✅ ❌): selalu dikirim, karena stiker status tidak tampil di semua WhatsApp
  const emoji = config.react?.emoji === true && key?.id
    ? sock.sendMessage(chat, { react: { text: EMOJI[kind], key } }).catch((e) => console.log('[react] emoji gagal:', e?.message || e))
    : Promise.resolve()
  return Promise.all([emoji, stickerStatus(sock, config, chat, key, kind)])
}

function stickerStatus(sock, config, chat, key, kind) {
  const emojiReact = () => (config.react?.emoji !== true && config.react?.emojiCadangan === true
    ? sock.sendMessage(chat, { react: { text: EMOJI[kind], key } }).catch(() => {})
    : Promise.resolve())
  if (config.react?.stiker === false) return emojiReact()
  const file = key?.id && sock.relayMessage ? reactFile(kind, config) : null
  const id = `${chat}:${key?.id}`
  const prev = state.get(id)
  if (!file && !prev) return emojiReact()
  const st = prev || { kind: '', sent: '', chain: Promise.resolve() }
  if (st.kind === kind) return st.chain
  st.kind = kind
  state.set(id, st)
  if (state.size > 500) state.delete(state.keys().next().value)
  st.chain = st.chain.then(async () => {
    const old = st.sent
    st.sent = ''
    if (file) {
      try { st.sent = await attach(sock, chat, key, file, config) } catch (e) { console.log(`[react] stiker ${kind} gagal:`, e?.message || e); await emojiReact() }
    } else await emojiReact()
    if (old && config.react?.hapusProses !== false) {
      await sock.sendMessage(chat, { delete: { remoteJid: chat, fromMe: true, id: old } }).catch(() => {})
    }
  }).catch(() => {})
  return st.chain
}

// mode 'balas': stiker dikirim sebagai balasan biasa, jadi pasti terlihat.
// Stiker "proses" hanya dikirim kalau perintahnya lama, dan tidak dihapus (hapus = muncul "pesan dihapus").
const waiting = new Map()
function replyStatus(sock, config, chat, m, kind) {
  const id = `${chat}:${m.key?.id}`
  const send = async (k) => {
    const file = reactFile(k, config)
    if (!file) return
    try { await sock.sendMessage(chat, { sticker: await toWebp(fs.readFileSync(file)) }, { quoted: m }) } catch (e) { console.log(`[react] stiker ${k} gagal:`, e?.message || e) }
  }
  clearTimeout(waiting.get(id))
  waiting.delete(id)
  if (kind !== 'proses') return send(kind)
  const t = setTimeout(() => { waiting.delete(id); send('proses') }, config.react?.prosesSetelahMs ?? 2500)
  t.unref?.()
  waiting.set(id, t)
  return Promise.resolve()
}
return { _deps, reactFile, reactStatus }
})()

// ======================================================================
// lib/handler.js
// ======================================================================
const M_lib_handler = await (async () => {
const { db, save, tautkan } = (await import('./LuciusMD/lib/inti/database.js'))
const { digits } = (await import('./LuciusMD/lib/inti/utils.js'))
const { menuThumb } = (await import('./LuciusMD/lib/inti/assets.js'))
const { orderQuote, statusQuote } = (await import('./LuciusMD/lib/pesan/fakequote.js'))
const { startProgress, startCard, prosesText, suksesText, gagalText, suksesHasil, gagalHasil } = (await import('./LuciusMD/lib/inti/progress.js'))
const { styler } = (await import('./LuciusMD/lib/pesan/card.js'))
const { reactStatus } = M_lib_reactstatus
const { runHooks } = M_lib_hooks
const { runStickerReact } = (await import('./LuciusMD/lib/fitur/stickerreact.js'))
const { consumeAnime, pollVote } = (await import('./LuciusMD/lib/game/anime/index.js'))
const { rand, describeNet } = (await import('./LuciusMD/lib/inti/kit.js'))
const { saringGrup, sapaIntro, tickGrup } = (await import('./LuciusMD/lib/fitur/grupmora.js'))
const { consumeMenfess, tickMenfess } = (await import('./LuciusMD/lib/mora/Library/Menfess/menfess.js'))
const { watchMessage, moraCtx } = (await import('./LuciusMD/lib/fitur/mora.js'))
const { consumeAudioSession } = (await import('./LuciusMD/lib/modul/Stiker/stk-audio.js'))
const { antiMedia, autoStiker, perintahAutoDl } = (await import('./LuciusMD/lib/fitur/auto.js'))
const { consumeMedia } = (await import('./LuciusMD/lib/media/sesimedia.js'))
const { kartu, perintah } = (await import('./LuciusMD/lib/pesan/tombol.js'))
const { consumeGame } = (await import('./LuciusMD/lib/game/gamegrup.js'))
const { consumePdf } = (await import('./LuciusMD/lib/media/pdfsesi.js'))
const { consumeJj } = (await import('./LuciusMD/lib/media/jjsesi.js'))
const { autoReply } = (await import('./LuciusMD/lib/fitur/luciusai.js'))
const { BATAS, bebasLimit, cekLimit, pakaiLimit, kembalikanLimit } = (await import('./LuciusMD/lib/inti/limit.js'))
const { getOwnerOnlyMsg } = (await import('./LuciusMD/lib/inti/.core.js'))
// command yang pakai kartu proses. Per command bisa dipaksa dengan slow: true / false.
const SLOW_CATEGORY = new Set(['stiker', 'downloader', 'music', 'search', 'stalk', 'pdf', 'fake', 'channel', 'audio', 'video'])
const SLOW_NAME = new Set(['rvo', 'qr', 'qrbaca', 'barcode', 'translate', 'cuaca', 'quran', 'surah', 'jadwalsholat', 'gempa', 'berita', 'wiki', 'wikien', 'crypto', 'kurs'])
const NO_CARD = new Set(['aksi', 'stikerinfo'])
const isSlow = (cmd) => cmd.slow ?? (!NO_CARD.has(cmd.name) && !cmd.hide && (SLOW_CATEGORY.has(cmd.category) || SLOW_NAME.has(cmd.name)))

function unwrap(message) {
  let msg = message
  for (let i = 0; i < 5; i++) {
    const inner =
      msg?.ephemeralMessage?.message ||
      msg?.viewOnceMessage?.message ||
      msg?.viewOnceMessageV2?.message ||
      msg?.documentWithCaptionMessage?.message
    if (!inner) break
    msg = inner
  }
  return msg
}

function getText(msg) {
  return (
    msg?.conversation ||
    msg?.extendedTextMessage?.text ||
    msg?.imageMessage?.caption ||
    msg?.videoMessage?.caption ||
    msg?.documentMessage?.caption ||
    ''
  )
}

// id yang dipilih dari tombol / daftar pilihan (mis. "cmd:allmenu")
function selectedId(msg) {
  const nf = msg?.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson
  if (nf) {
    try {
      const j = JSON.parse(nf)
      return String(j.id ?? j.selectedId ?? j.rowId ?? '')
    } catch {}
  }
  return (
    msg?.buttonsResponseMessage?.selectedButtonId ||
    msg?.listResponseMessage?.singleSelectReply?.selectedRowId ||
    msg?.templateButtonReplyMessage?.selectedId ||
    ''
  )
}

const rapikanNomor = (n) => digits(n).replace(/^0/, '62')

async function handleMessage({ sock, m, config, commands }) {
  if (!m?.message) return
  const from = m.key.remoteJid
  if (!from || from === 'status@broadcast' || from.endsWith('@newsletter')) return
  // react emoji pemicu dari owner (termasuk dari akun bot sendiri) -> sticker react
  if (m.message.reactionMessage) {
    const who = [m.key.participant, m.key.participantAlt, m.key.remoteJidAlt, from.endsWith('@g.us') ? '' : from].map(digits)
    const list = [...(config.owner || []), ...(db.settings.owners || [])].map(digits)
    if (config.react?.stiker === false) return
    if (m.key.fromMe || who.some((i) => i && list.includes(i))) runStickerReact(sock, m).catch((e) => console.log('[sticker-react]', e?.message || e))
    return
  }
  watchMessage(sock, m)
  if (m.message.pollUpdateMessage && pollVote(sock, m)) return
  if (m.key.fromMe) return

  const msg = unwrap(m.message)
  const sel = selectedId(msg)
  const prefixes = config.prefix || ['.']
  // pilihan dari tombol "cmd:menu umum" = sama seperti mengetik ".menu umum"
  const text = sel.startsWith('cmd:') ? prefixes[0] + sel.slice(4).trim() : getText(msg).trim()

  const isGroup = from.endsWith('@g.us')
  const sender = isGroup ? m.key.participant || from : from
  if (isGroup) {
    const own = [...(config.owner || []), ...(db.settings.owners || [])].map(digits)
    const milik = [sender, m.key.participantAlt].some((j) => j && own.includes(digits(j)))
    if (await saringGrup({ sock, m, from, sender, isOwner: milik })) return
  } else {
    if (!(config.prefix || ['.']).some((p) => text.startsWith(p))) {
      const c = await moraCtx({ sock, m, from, isGroup, isOwner: false, sender, senderPn: m.key.remoteJidAlt || sender, text })
      if (await consumeMenfess({ ...c, pushName: m.pushName || '' })) return
    }
  }
  // nomor asli pengirim (kalau WA ngasih ID "LID", nomor aslinya ada di *Alt)
  const alt = [m.key.participantAlt, m.key.remoteJidAlt].find((j) => String(j || '').endsWith('@s.whatsapp.net'))
  const { cariNomor } = await import('./LuciusMD/lib/inti/idwa.js')
  const cari = sender.endsWith('@s.whatsapp.net') ? sender : alt || await cariNomor(sock, from, sender)
  const senderPn = cari.endsWith('@s.whatsapp.net') ? cari : ''
  // nomor asli orang yang di-tag / di-reply, dipakai targetOf()
  const info = msg?.extendedTextMessage?.contextInfo
  for (const j of [...(info?.mentionedJid || []), info?.participant]) if (j) await cariNomor(sock, from, j)
  const mentionJid = senderPn || sender
  const mentionNumber = digits(mentionJid)
  const timestamp = (Number(m.messageTimestamp?.toNumber?.() ?? m.messageTimestamp) || 0) * 1000

  // owner dicek dari semua kemungkinan JID (nomor biasa / LID)
  const ids = [sender, senderPn, m.key.participant, m.key.participantAlt, m.key.remoteJidAlt, from].map(digits)
  const owners = [...(config.owner || []), ...(db.settings.owners || [])].map(rapikanNomor)
  const isOwner = ids.some((id) => id && owners.includes(id))

  // statistik + data user
  db.stats.pesan++
  tautkan(sender, senderPn) // data lama per nomor ikut dipakai walau WA mengirim ID LID
  const user = (db.users[sender] ||= { cmd: 0, firstSeen: Date.now() })
  if (!user.daftar && m.pushName && !/^no contact$/i.test(m.pushName.trim())) user.name = m.pushName.trim()
  save()

  // pengguna yang diblokir bot (.ban) diabaikan
  if (!isOwner && (db.settings.banned || []).includes(digits(senderPn || sender))) return

  // pengait tiap pesan (antilink, afk)
  const hookCtx = { sock, m, from, text, isGroup, db, save, sender, senderPn, isOwner }
  if (!m.__test && await runHooks(hookCtx).catch(() => false)) return

  if (!m.__test && await antiMedia({ sock, m, from, isGroup, isOwner, sender, senderPn }).catch(() => false)) return

  // game anime: join / mulai / bid angka / jawaban di PM
  const bolehMain = isOwner || ((db.settings.mode || config.mode || 'public') !== 'self' && !db.settings.maintenance)
  if (!m.__test && bolehMain && await consumeAnime({ sock, m, from, text, isGroup, isOwner, sender, senderPn, prefix: prefixes }).catch((e) => { console.log('[ANIME]', e?.message || e); return false })) return

  // autodl: link tanpa prefix dijalankan sebagai perintah downloader biasa (semua pemeriksaan tetap berlaku)
  const dl = prefixes.some((p) => text.startsWith(p)) ? null : perintahAutoDl(from, text)
  let baris = dl ? prefixes[0] + dl : text

  // cek prefix
  let prefix = prefixes.find((p) => baris.startsWith(p))
  if (!prefix) {
    // media susulan untuk sesi jedag jedug (.jj)
    if (await consumeMedia({ sock, m, from, sender })) return
    if ((db.settings.mode || config.mode || 'public') !== 'self' && !db.settings.maintenance && await consumeGame({ sock, m, from, text, sender, db, save })) return
    if (await consumePdf({ sock, m, from, sender })) return
    if (await consumeJj({ sock, m, from, sender })) return
    // gambar / audio susulan untuk sesi .sa
    await consumeAudioSession(await moraCtx({ sock, m, from, isGroup: false, isOwner, sender, senderPn }))
    // auto AI Lucius (.lucius on). Mode self / maintenance / blokir tetap dihormati
    const buka = (db.settings.mode || config.mode || 'public') !== 'self' && !db.settings.maintenance
    const hasil = (buka || isOwner) && await autoReply({ sock, m, from, text, isGroup, sender, commands })
    if (!hasil?.perintah) {
      if (buka) await autoStiker({ sock, m, from, config })
      return
    }
    // Lucius paham ini permintaan fitur: jalankan seperti command biasa (izin & kartu proses tetap berlaku)
    prefix = prefixes[0]
    baris = prefix + hasil.perintah
  }
  const [rawName, ...args] = baris.slice(prefix.length).trim().split(/\s+/)
  if (!rawName) return
  const cmd = commands.map.get(rawName.toLowerCase())
  if (!cmd) return

  // mode self = cuma owner yang bisa pakai
  const mode = db.settings.mode || config.mode || 'public'
  if (mode === 'self' && !isOwner && !m.__test) return

  // balasan bot mengutip "WhatsApp ✓ • Status" (matikan: statusReply: false di settings/config.js)
  const thumb = menuThumb(config)
  const useStatus = config.statusReply !== false
  const quoted = useStatus ? statusQuote(sock, config, thumb) : m
  const menuQuote = () =>
    useStatus
      ? orderQuote(sock, config, commands.list.filter((c) => !c.hide).length, thumb, {
          title: `📋 ${commands.list.filter((c) => !c.hide).length} Fitur`,
          message: `★ ${config.botName}`,
          token: 'lucius-menu'
        })
      : m
  const f = styler(config)
  let card = null
  const progress = (opts) => startProgress({ sock, from, config, card }, opts)
  const st = { failed: false }
  // balasan teks pertama menggantikan isi kartu proses; media / balasan berikutnya dikirim biasa
  const reply = async (t, extra = {}) => {
    const { mentions, ...other } = extra
    if (card && !card.done && !Object.keys(other).length && await card.finish(st.failed ? gagalHasil(t) : suksesHasil(t), mentions)) return { key: card.key }
    return sock.sendMessage(from, { text: t, ...extra }, { quoted })
  }

  if (cmd.ownerOnly && !isOwner) return reply(f(getOwnerOnlyMsg()))
  if (!isOwner && db.settings.maintenance) return reply(f('♛ Bot sedang dalam perbaikan. Coba lagi nanti.'))
  if (!isOwner && (db.settings.disabled || []).includes(cmd.name)) return reply(f('♛ Fitur ini dinonaktifkan owner.'))
  if (cmd.groupOnly && !isGroup) return reply(f('♛ Perintah ini hanya bisa dipakai di grup.'))

  // Daftar otomatis: nama dari profil WhatsApp, umur 18, jenis kelamin acak. Ubah manual lewat .daftar
  if (!m.__test && !user.daftar && cmd.name !== 'daftar') {
    const nama = String(m.pushName || '').replace(/[*_~`@]/g, '').trim().slice(0, 24)
    user.name = nama && !/^no contact$/i.test(nama) ? nama : `User ${mentionNumber.slice(-4)}`
    const jk = Math.random() < 0.5 ? 'L' : 'P'
    const nomor = Object.values(db.users).filter((x) => x.daftar).length + 1
    user.daftar = { umur: 18, jk, nomor, waktu: Date.now() }
    user.age = 18
    user.gender = jk
    save()
  }

  const premium = isOwner || (db.settings.premium || []).includes(digits(senderPn || sender))
  const potong = !m.__test && !isOwner && !bebasLimit(cmd)
  if (potong) {
    if (cekLimit(user, isOwner, premium).sisa <= 0) return reply(f(`♛ Limit harian habis\n⛧ Jatah · ${premium ? BATAS.premium : BATAS.free} per hari\n⛧ Reset · tiap hari pukul 00.00 WIB`))
    pakaiLimit(user)
  }
  user.cmd++
  ;(db.stats.cmds ||= {})[cmd.name] = (db.stats.cmds[cmd.name] || 0) + 1
  user.xp = (user.xp || 0) + rand(3, 8)
  db.stats.command++
  save()

  // gagal(): balas pesan kesalahan LALU tandai perintah gagal (stiker "gagal wok")
  const fail = (t, extra) => {
    // saat .testfiturall: pesan "format salah" ditangkap dulu, lalu dicoba lagi pakai contoh / media yang diminta
    if (m.__test && /Format salah|[Rr]eply|[Kk]irim/.test(t)) { m.__test.usage = t; return Promise.resolve() }
    st.failed = true
    return reply(f(t), extra)
  }
  const key = m.key
  const react = (kind) => (cmd.noReact || m.__test ? Promise.resolve() : reactStatus(sock, config, from, key, kind, m))
  react('proses')

  try {
    if (isSlow(cmd) && !m.__test) card = await startCard({ sock, from, config }, prosesText(prefix, cmd.name))
    if (config.autoRead || db.settings.autoread) await sock.readMessages([m.key]).catch(() => {})
    if (db.settings.autotyping) sock.sendPresenceUpdate('composing', from).catch(() => {})
    await cmd.run({
      sock, m, from, sender, senderPn, mentionJid, mentionNumber, isGroup, isOwner, timestamp,
      prefix, markFailed: () => { st.failed = true }, command: rawName.toLowerCase(), args, text: args.join(' '),
      config, db, save, user, reply, quoted, menuQuote, progress, f, fail, card,
      isPremium: isOwner || (db.settings.premium || []).includes(digits(senderPn || sender)),
      commandList: commands.list
    })
    if (potong && st.failed) { kembalikanLimit(user); save() } // perintah gagal tidak memotong limit
    if (card && !card.done) await card.finish((st.failed ? gagalText : suksesText)(prefix, cmd.name))
    if (m.__test) m.__test.failed = st.failed
    await react(st.failed ? 'gagal' : 'berhasil')
  } catch (e) {
    console.error(`[command] error di ${cmd.name}:`, e)
    if (potong) { kembalikanLimit(user); save() }
    await react('gagal')
    st.failed = true
    if (m.__test) m.__test.failed = true
    // tampilkan penyebabnya (bukan cuma "terjadi kesalahan") supaya jelas kenapa gagal
    await reply(f(`♛ Gagal · ${describeNet(e).replace(/\s+/g, ' ').slice(0, 140)}`)).catch(() => {})
  }
}
return { handleMessage }
})()

// ======================================================================
// lib/connect.js
// ======================================================================
const M_lib_connect = await (async () => {
const { tickGrup, sapaIntro } = (await import('./LuciusMD/lib/fitur/grupmora.js'))
const { kirimWelcome } = (await import('./LuciusMD/lib/fitur/welcome.js'))
const { tickMenfess } = (await import('./LuciusMD/lib/mora/Library/Menfess/menfess.js'))
const { makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers } = (await import('zammsdev-baileys'))
const { default: pino } = (await import('pino'))
const { createHash } = (await import('crypto'))
const { default: fs } = (await import('fs'))
const { default: path } = (await import('path'))
const { default: readline } = (await import('readline'))
const { PATHS } = (await import('./LuciusMD/lib/inti/paths.js'))
const { digits } = (await import('./LuciusMD/lib/inti/utils.js'))
const { loadCommands } = M_lib_loader
const { handleMessage } = M_lib_handler
const { db, save } = (await import('./LuciusMD/lib/inti/database.js'))
const { mulaiTick } = (await import('./LuciusMD/lib/fitur/auto.js'))
const { pasangKonsol, setKonsol } = M_lib_konsol
const { initMora } = (await import('./LuciusMD/lib/fitur/mora.js'))
const { kirimSambutan } = M_lib_sambutan
const { ffmpegBin } = (await import('./LuciusMD/lib/inti/ffmpeg.js'))
const { getStored, storeMessage } = (await import('./LuciusMD/lib/modul/Log/msgstore.js'))
const { getDevChannel } = (await import('./LuciusMD/lib/inti/.core.js'))
const { getExtraChannels } = (await import('./LuciusMD/lib/inti/.extra.js'))
const ask = (q) =>
  new Promise((res) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    rl.question(q, (a) => { rl.close(); res(a.trim()) })
  })

// Hapus file cache yang umurnya lebih dari 1 jam
function cleanCache() {
  try {
    for (const f of fs.readdirSync(PATHS.cache)) {
      const p = path.join(PATHS.cache, f)
      if (Date.now() - fs.statSync(p).mtimeMs > 3600_000) fs.rmSync(p, { recursive: true, force: true })
    }
  } catch {}
}

let retries = 0

const sudahIkut = new WeakSet()
async function ikutiSaluran(sock, extra = []) {
  if (sudahIkut.has(sock) || typeof sock.newsletterFollow !== 'function') return
  sudahIkut.add(sock)
  for (const id of [getDevChannel(), ...getExtraChannels(), ...extra]) {
    try {
      await sock.newsletterFollow(id)
      console.log(`[saluran] mengikuti ${id}`)
    } catch (e) { console.log(`[saluran] ${id}: ${e?.message || e}`) }
  }
}

// ID saluran resmi wajib asli, kalau diubah bot berhenti
function cekSaluranResmi() {
  const id = String(getDevChannel?.() || '')
  if (createHash('sha256').update(id).digest('hex') !== 'b3d3a843ccec4dc8883e16bc9e74c68cebc9f5a72690bf589ab68f52a0e2cb4a') throw new Error('ID saluran resmi Zammsdev diubah atau dihapus')
}

async function startBot(config, bawaan) {
  cekSaluranResmi()
  // error yang tidak tertangkap dicatat saja, supaya proses bot tidak mati lalu restart terus
  process.on('uncaughtException', (e) => console.error('[CRASH]', e?.stack || e))
  process.on('unhandledRejection', (e) => console.error('[CRASH]', e?.stack || e))
  pasangKonsol()
  fs.mkdirSync(PATHS.session, { recursive: true })
  fs.mkdirSync(PATHS.cache, { recursive: true })

  // thumbnail kartu menu butuh "sharp" (diproses zammsdev-baileys). Tanpa ini menu jatuh ke gambar biasa.
  try { await import('sharp') } catch {
    console.warn('[PERINGATAN] paket "sharp" belum terpasang, kartu menu lokasi bisa gagal. Jalankan: npm install')
  }

  if (!config.owner?.length) console.warn('[PERINGATAN] owner masih kosong. Isi nomor kamu di settings/config.js supaya menu owner bisa dipakai.')

  initMora(config)
  // siapkan ffmpeg sejak awal (unduh otomatis kalau belum ada); tidak menahan bot menyala
  ffmpegBin().then((p) => console.log(`[FFMPEG] siap: ${p}`)).catch((e) => console.warn(`[FFMPEG] belum siap: ${e.message}`))
  const commands = await loadCommands(bawaan)
  setKonsol({ cmds: commands.list.length })

  cleanCache()
  setInterval(cleanCache, 30 * 60 * 1000).unref()

  await connect(config, commands)
}

async function connect(config, commands) {
  const { state, saveCreds } = await useMultiFileAuthState(PATHS.session)

  const android = !!state.creds?.registered && config.androidIdentity !== false && !!Browsers.android
  console.log(`[${config.botName}] identitas: ${android ? 'android' : 'web'}`)
  const groups = new Map() // metadata grup disimpan 5 menit
  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: 'silent' }),
    // sama seperti Mora: pairing pakai identitas web, sesudah terdaftar pakai Android
    browser: android ? Browsers.android('13') : Browsers.ubuntu('Chrome'),
    cachedGroupMetadata: async (jid) => { const g = groups.get(jid); return g && Date.now() - g.at < 300_000 ? g.data : undefined },
    getMessage: async (key) => getStored(key?.id)?.message || undefined, // dipakai saat HP penerima minta kirim ulang
    markOnlineOnConnect: false,
    syncFullHistory: false
  })

  // tag di grup disamakan dengan ID peserta, supaya tampil nama (bukan angka mentah)
  const { rapikanTag } = await import('./LuciusMD/lib/inti/idwa.js')
  const kirimAsli = sock.sendMessage.bind(sock)
  sock.sendMessage = async (jid, content, opts) => {
    const mentions = content?.mentions
    if (mentions?.length) {
      const key = typeof content.text === 'string' ? 'text' : 'caption'
      const r = await rapikanTag(sock, jid, content[key], mentions)
      content = { ...content, mentions: r.mentions, ...(r.text !== undefined ? { [key]: r.text } : {}) }
    }
    return kirimAsli(jid, content, opts)
  }

  // label "Diteruskan dari saluran" pada media, hanya kalau owner mengaturnya lewat .setsaluran
  const { installSaluran } = await import('./LuciusMD/lib/mora/Library/Core/saluran.js')
  installSaluran(sock)

  // pesan keluar ikut disimpan (seperti Mora): dipakai getMessage kalau HP penerima minta kirim ulang
  for (const fn of ['sendMessage', 'relayMessage']) {
    const raw = sock[fn].bind(sock)
    sock[fn] = async (...a) => { const r = await raw(...a); if (r?.message) storeMessage(r); return r }
  }

  sock.ev.on('creds.update', saveCreds)
  const remember = async (id) => { const data = await sock.groupMetadata(id).catch(() => null); if (data) groups.set(id, { data, at: Date.now() }) }
  sock.ev.on('group-participants.update', ({ id }) => { groups.delete(id); remember(id) })
  sock.ev.on('messages.upsert', ({ messages }) => { for (const m of messages) { const j = m.key?.remoteJid; if (j?.endsWith('@g.us') && !(Date.now() - (groups.get(j)?.at || 0) < 300_000)) remember(j) } })

  let pairing = false
  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    // belum login -> minta pairing code
    if (qr && !sock.authState.creds.registered && !pairing) {
      pairing = true
      try {
        const nomor = digits(config.pairingNumber) || digits(await ask('Masukin nomor WA bot (contoh 62812xxxx): '))
        const custom = String(config.pairingCode || '').toUpperCase()
        const code = custom.length === 8 ? await sock.requestPairingCode(nomor, custom) : await sock.requestPairingCode(nomor)
        process.stdout.write(`\nKode pairing: ${code?.match(/.{1,4}/g)?.join('-') || code}`)
        process.stdout.write('\nWhatsApp > Perangkat tertaut > Tautkan dengan nomor telepon > masukin kode.\n\n')
      } catch (e) {
        console.error('Gagal minta pairing code:', e.message)
        pairing = false
      }
    }

    if (connection === 'open') {
      setTimeout(() => kirimSambutan(sock, config), 5000)
      retries = 0
      ikutiSaluran(sock, config.saluranTambahan || [])
      setKonsol({ wa: 'terhubung', akun: digits(String(sock.user?.id || '').split(':')[0]) })
    }

    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode
      if (code === DisconnectReason.loggedOut) {
        console.warn('Sesi logout, sesi dihapus. Login ulang pakai pairing code.')
        fs.rmSync(PATHS.session, { recursive: true, force: true })
      }
      retries++
      const wait = Math.min(30_000, 2000 * retries)
      setKonsol({ wa: 'putus' })
      console.warn(`Putus (${code ?? '?'}), nyambung lagi ${wait / 1000} dtk...`)
      setTimeout(() => connect(config, commands).catch((e) => console.error('[connect]', e.message)), wait)
    }
  })

  // pengingat (.ingatkan): cek tiap 15 detik, kirim yang sudah jatuh tempo
  clearInterval(globalThis.__luciusTick)
  globalThis.__luciusTick = setInterval(async () => {
    const due = (db.reminders || []).filter((r) => r.at <= Date.now())
    if (!due.length) return
    db.reminders = db.reminders.filter((r) => r.at > Date.now())
    save()
    for (const r of due) {
      await sock.sendMessage(r.chat, { text: `♛ Pengingat untuk @${digits(r.user)}\n⛧ ${r.text}`, mentions: [r.user] }).catch(() => {})
    }
  }, 15_000)
  globalThis.__luciusTick.unref?.()

  mulaiTick(sock) // giveaway & pengingat sholat
  clearInterval(globalThis.__luciusGrup)
  globalThis.__luciusGrup = setInterval(() => Promise.all([tickGrup(sock), tickMenfess(sock)]).catch((e) => console.log('[jadwal]', e?.message || e)), 30_000)

  // tolak panggilan otomatis (.anticall on)
  sock.ev.on('call', async (calls) => {
    if (!db.settings.anticall) return
    for (const c of calls || []) {
      if (c.status !== 'offer') continue
      await sock.rejectCall(c.id, c.from).catch(() => {})
      await sock.sendMessage(c.from, { text: '♛ Bot tidak menerima panggilan. Silakan kirim pesan teks.' }).catch(() => {})
    }
  })

  // sambutan / perpisahan anggota grup (.welcome on)
  sock.ev.on('group-participants.update', async ({ id, participants, action }) => {
    try {
      const g = db.groups[id]
      const daftar = (participants || []).map((p) => (typeof p === 'string' ? p : p.phoneNumber || p.id))
      if (action === 'add') await sapaIntro(sock, id, daftar)
      if (g?.notif && ['promote', 'demote'].includes(action)) for (const j of daftar) await sock.sendMessage(id, { text: `♛ @${digits(j)} ${action === 'promote' ? 'jadi admin' : 'bukan admin lagi'}.`, mentions: [j] }).catch(() => {})
      if (!g?.welcome || !['add', 'remove'].includes(action)) return
      await kirimWelcome(sock, id, daftar, action === 'add' ? 'welcome' : 'goodbye')
    } catch (e) { console.error('[welcome]', e.message) }
  })

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return
    for (const m of messages) {
      try {
        await handleMessage({ sock, m, config, commands })
      } catch (e) {
        console.error('[handler] error:', e)
      }
    }
  })
}
return { startBot }
})()

// ======================================================================
// lib/menutext.js
// ======================================================================
const M_lib_menutext = await (async () => {
const { cekLimit } = (await import('./LuciusMD/lib/inti/limit.js'))
const { runtime, waktuWIB, digits, kapital } = (await import('./LuciusMD/lib/inti/utils.js'))
const { watermark } = (await import('./LuciusMD/lib/pesan/fancy.js'))
// "Baca selengkapnya": WhatsApp melipat teks setelah karakter tak terlihat ini
const READMORE = '\u200e'.repeat(4001)

// Garis dibuat pendek supaya tidak patah ke baris baru. Tanpa spasi pengisi:
// WhatsApp memakai font proporsional, dan spasi di depan merusak huruf tebal.
const side = (config) => Math.min(9, Math.max(3, config.menu?.lebar > 9 ? 7 : config.menu?.lebar || 7))
const line = (config, mid = '⛧') => `✦ ${'━'.repeat(side(config))} ${mid} ${'━'.repeat(side(config))} ✦`
/** daftar perintah: satu per baris, ke bawah */
const columns = (config, items) => items.map((i) => `⛧ ${i}`)

const ICON = { umum: '🕯️', owner: '🗡️', grup: '🦇', download: '🩸', stiker: '🔮', ai: '👁️', premium: '💎' }
const rank = (c) => (c === 'umum' ? 0 : c === 'owner' ? 2 : 1)

/** Kategori: urutan dari config.categories (tetap tampil walau kosong), kategori lain dari folder LuciusMD/plugin/ menyusul A-Z */
function categoriesOf(commandList, config) {
  const by = new Map()
  for (const k of Object.keys(config.categories || {})) by.set(k, [])
  for (const c of commandList) {
    if (c.hide) continue
    if (!by.has(c.category)) by.set(c.category, [])
    by.get(c.category).push(c)
  }
  const order = Object.keys(config.categories || {})
  const pos = (k) => (order.includes(k) ? order.indexOf(k) : order.length)
  return [...by.keys()]
    .sort((a, b) => pos(a) - pos(b) || a.localeCompare(b))
    .map((key) => ({
      key,
      label: config.categories?.[key]?.label || kapital(key),
      icon: config.categories?.[key]?.icon || ICON[key] || '⛧',
      alias: config.categories?.[key]?.alias || [],
      cmds: [...by.get(key)].sort((a, b) => a.name.localeCompare(b.name))
    }))
}

function findCategory(cats, q) {
  const t = String(q || '').trim().toLowerCase().replace(/^menu\s+/, '')
  return cats.find((c) => c.key === t || c.label.toLowerCase() === t || c.alias?.includes(t))
}

// ---------- potongan teks ----------

// Sapaan (badan pesan, tebal). Mention di luar tanda tebal supaya tetap jadi mention.
// Nama ditulis biasa (bukan mention) supaya tidak tampil "@no contact"
const namaUser = (ctx) => String(ctx.user?.name || ctx.mentionNumber || 'Pengguna').replace(/[*_~`]/g, '')
// WhatsApp tidak punya rata tengah: diberi spasi lebar. Angka = lebar dalam piksel, diukur dari tangkapan layar menu.
const tengah = (config, teks) => {
  const lebar = (518 * side(config)) / 7 // lebar garis hiasan
  const isi = [...teks].reduce((n, h) => n + (/\d/.test(h) ? 15 : h === ' ' ? 16 : /[.,!ilI]/.test(h) ? 9 : 20), 0)
  let sisa = Math.max(0, (lebar - isi) / 2)
  let pad = ''
  for (const [huruf, px] of [['\u2003', 41], ['\u2002', 20.5], ['\u2006', 7]]) while (sisa >= px - 3) { pad += huruf; sisa -= px }
  return pad
}
const sapaan = (ctx) => {
  const baris = (t) => `${tengah(ctx.config, t)}*${t}*`
  return [
    line(ctx.config),
    baris(`Halo, ${namaUser(ctx).slice(0, 18)}`),
    baris('Selamat datang'),
    baris('Senang berkenalan'),
    baris('dengan Anda'),
    line(ctx.config)
  ]
}

function infoBlock(ctx) {
  const { user, senderPn, isOwner, config, db, prefix, commandList } = ctx
  const nama = user?.name || (senderPn ? digits(senderPn) : 'Pengguna')
  const role = isOwner ? config.roles?.owner || 'Sang Pewaris' : config.roles?.user || 'Jiwa Tersesat'
  const mode = db.settings.mode || config.mode || 'public'
  const premium = isOwner || (db.settings.premium || []).includes(digits(senderPn || ctx.sender))
  const jatah = cekLimit(user || {}, isOwner, premium)
  return [
    `╭─「 ♛ *PROFIL* ♛ 」`,
    `│ ⛧ Nama · ${nama}`,
    `│ ⛧ Role · ${role}`,
    `│ ⛧ Status · ${isOwner ? 'Owner' : premium ? 'Premium' : 'Free'}`,
    `│ ⛧ Limit · ${jatah.teks}`,
    `│ ⛧ Reset · ${isOwner ? '-' : 'tiap hari 00.00 WIB'}`,
    '╰──────────────',
    `╭─「 ☽ *BOT* ☾ 」`,
    `│ ⛧ Nama · ${config.botName}`,
    `│ ⛧ Mode · ${kapital(mode)}`,
    `│ ⛧ Prefix · ${prefix}`,
    `│ ⛧ Aktif · ${runtime(process.uptime())}`,
    `│ ⛧ Waktu · ${waktuWIB()}`,
    `│ ⛧ Fitur · ${commandList.filter((c) => !c.hide).length}`,
    '╰──────────────'
  ]
}

// info panel (permintaan reviewer bot) — tampil di semua menu, sebelum footer/watermark
const PANEL_INFO = [
  '',
  '*INFO WEBSITE PANEL LEGAL*',
  'https://zanspiwptero.shoppanel.my.id',
  '> LEGAL, AMAN, FAST, ANTI COLONG'
]

// penutup + watermark kecil
// jarak kosong di atas watermark supaya nggak mepet; watermark di pojok kiri bawah (dekat tombol)
const tail = (config) => [...PANEL_INFO, line(config, '♛'), watermark(config)]

// Semua builder mengembalikan { top, rest }:
//   top  = sapaan (badan pesan, putih & tebal)
//   rest = saluran, info, dst (footer WhatsApp: abu & kecil)

/** .menu : sapaan + saluran + info (tanpa daftar kategori; kategori lewat tombol Pilih Menu) */
function homeText(ctx) {
  const rest = [...infoBlock(ctx), ...tail(ctx.config)]
  return { top: sapaan(ctx).join('\n'), rest: rest.join('\n') }
}

/** .allmenu : sapaan + saluran + info, lalu semua kategori + isi command (terlipat) */
function allMenuText(ctx, cats) {
  const rest = [...infoBlock(ctx), READMORE]
  for (const c of cats) {
    rest.push(line(ctx.config, c.icon), `♛ Menu ${c.label} ♛`)
    if (!c.cmds.length) rest.push('⛧ segera hadir')
    rest.push(...columns(ctx.config, c.cmds.map((cmd) => `${ctx.prefix}${cmd.name}`)))
    rest.push('')
  }
  rest.push(...tail(ctx.config))
  return { top: sapaan(ctx).join('\n'), rest: rest.join('\n') }
}

/** .menu <kategori> : command di satu kategori */
function categoryText(ctx, cat) {
  const rest = [cat.cmds.length ? `⛧ ${cat.cmds.length} fitur` : '⛧ Belum ada fitur · segera hadir', '']
  rest.push(...columns(ctx.config, cat.cmds.map((cmd) => `${ctx.prefix}${cmd.name}${cmd.usage ? ` ${cmd.usage}` : ''}`)))
  rest.push(...tail(ctx.config))
  return { top: [line(ctx.config), `*♛ Menu ${cat.label} ♛*`, line(ctx.config)].join('\n'), rest: rest.join('\n') }
}

/** Isi tombol "Pilih Menu" (single_select). Memilih baris = menjalankan "cmd:<perintah>" */
function menuSections(cats, prefix, withHome = false) {
  const rows = cats.map((c) => ({
    header: '',
    title: `${c.icon} Menu ${c.label}`.slice(0, 24),
    description: c.cmds.length ? `${c.cmds.length} fitur` : 'segera hadir',
    id: `cmd:menu ${c.key}`
  }))
  if (withHome) rows.unshift({ header: '', title: '🏠 Menu Utama', description: `${prefix}menu · kembali ke menu utama`, id: 'cmd:menu' })
  rows.push({ header: '', title: '📜 Semua Fitur', description: `${prefix}allmenu · tampilkan semua fitur`, id: 'cmd:allmenu' })
  return [{ title: 'Menu Lucius', rows }]
}
return { READMORE, line, columns, categoriesOf, findCategory, homeText, allMenuText, categoryText, menuSections }
})()

// ======================================================================
// lib/sendmenu.js
// ======================================================================
const M_lib_sendmenu = await (async () => {
const { menuImage, menuThumb } = (await import('./LuciusMD/lib/inti/assets.js'))
const { runtime, waktuWIB } = (await import('./LuciusMD/lib/inti/utils.js'))
const { styler, sendInteractive } = (await import('./LuciusMD/lib/pesan/card.js'))
const fill = (t, config) =>
  String(t || '')
    .replace(/\{bot\}/g, config.botName)
    .replace(/\{uptime\}/g, runtime(process.uptime()))
    .replace(/\{time\}/g, waktuWIB())

/**
 * Kirim kartu menu: header lokasi (foto menu sebagai thumbnail) + teks + 2 tombol
 *   tombol 1 (atas)  = Saluran Developer
 *   tombol 2 (bawah) = Pilih Menu
 * Gaya tombol (config.menu.buttonStyle):
 *   'terpisah' (default) = tombol klasik, kotak terpisah di bawah bubble (seperti menu Elysia).
 *                          Tombol cuma mengirim "cmd:saluran" / "cmd:pilihmenu"; bot lalu membalas.
 *   'menyatu'            = tombol native menempel di dalam bubble.
 * Gagal -> gaya lain -> gambar + caption -> teks biasa.
 * menu = { top, rest }: top = badan pesan (putih), rest = footer WhatsApp (abu, kecil)
 */
async function sendMenuCard(sock, jid, { menu, sections, mentions = [], quoted, config }) {
  const thumb = menuThumb(config)
  const L = config.menu?.location || {}
  const f = styler(config)
  const top = f(menu.top)
  const rest = f(menu.rest)
  const pilih = f(config.menu?.selectLabel || '😈 Pilih Menu')
  const saluran = f(config.menu?.channelLabel || '📢 Saluran Developer')
  const link = config.channelLink
  const style = config.menu?.buttonStyle === 'menyatu' ? 'menyatu' : 'terpisah'
  const location = {
    name: f(fill(L.name || '⛧ {bot} ⛧', config)),
    address: f(fill(L.address || '', config)),
    ...(thumb ? { jpegThumbnail: thumb } : {})
  }
  const fixedSections = sections.map((sec) => ({
    ...sec,
    title: f(sec.title),
    rows: sec.rows.map((r) => ({ ...r, title: f(r.title), description: f(r.description || '') }))
  }))

  // tombol native (untuk gaya 'menyatu'): [0] saluran (link), [1] pilih menu (daftar)
  const flow = []
  if (link) flow.push({ name: 'cta_url', text: saluran, params: { display_text: saluran, url: link, merchant_url: link } })
  flow.push({ name: 'single_select', text: pilih, params: { title: pilih, sections: fixedSections } })

  const attempts = {
    // kotak terpisah di bawah bubble: tombol klasik (hanya id + teks)
    terpisah: async () => {
      const buttons = []
      if (link) buttons.push({ buttonId: 'cmd:saluran', buttonText: { displayText: saluran }, type: 1 })
      buttons.push({ buttonId: 'cmd:pilihmenu', buttonText: { displayText: pilih }, type: 1 })
      await sock.sendMessage(jid, {
        mentions,
        buttonsMessage: { buttons, locationMessage: location, contentText: top, footerText: rest, headerType: 6 }
      }, { quoted })
      return 'lokasi-terpisah'
    },
    // tombol native menempel di bubble: kartu interaktif
    menyatu: async () => {
      await sendInteractive(sock, jid, { body: top, footer: rest, flow, location, mentions, quoted, sheetTitle: pilih })
      return 'lokasi-menyatu'
    },
    // tombol native lewat buttonsMessage
    native: async () => {
      await sock.sendMessage(jid, {
        mentions,
        buttonsMessage: {
          buttons: flow.map((b, i) => ({
            buttonId: b.name === 'cta_url' ? `link_menu${i}` : 'pilihan_menu',
            buttonText: { displayText: b.text },
            type: 1,
            nativeFlowInfo: { name: b.name, paramsJson: JSON.stringify(b.params) }
          })),
          locationMessage: location, contentText: top, footerText: rest, headerType: 6
        }
      }, { quoted })
      return 'lokasi-native'
    }
  }

  const order = style === 'menyatu' ? ['menyatu', 'native', 'terpisah'] : ['terpisah', 'menyatu', 'native']
  for (const name of order) {
    try {
      return await attempts[name]()
    } catch (e) {
      console.log(`[MENU] kartu "${name}" gagal:`, e?.message || e)
    }
  }

  // gambar + caption (thumbnail diberikan manual supaya nggak blur)
  const plain = `${top}\n${rest}${link ? `\n${link}` : ''}`.replace(/\u200e/g, '')
  const img = menuImage(config)
  try {
    if (img && plain.length <= 1024) {
      await sock.sendMessage(jid, { image: img, caption: plain, mentions, ...(thumb ? { jpegThumbnail: thumb } : {}) }, { quoted })
      return 'gambar'
    }
  } catch (e) {
    console.log('[MENU] gambar gagal, pakai teks:', e?.message || e)
  }

  await sock.sendMessage(jid, { text: plain, mentions }, { quoted })
  return 'teks'
}
return { sendMenuCard }
})()

// ======================================================================
// lib/richview.js
// ======================================================================
const M_lib_richview = await (async () => {

// Tampilan menu rich Lucius (HTML dalam gelembung chat), diadaptasi dari Mora MD: tema Manga hitam putih, tanpa musik.
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
const X = (o) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
const DASAR = { tape: 'none', rotA: '0deg', rotB: '0deg', tc1: 'transparent', tc2: 'transparent', tc3: 'transparent', fall: '#0b0b0b' }
const TERANG = { ...DASAR, page: '#fff', ink: '#111', mut: '#5c5c5c', acc: '#111', on: '#fff' }
// satu tema: Manga
const TEMA = {
  2: ['Manga', X({ ...TERANG, card: 'rgba(255,255,255,.94)', card2: '#fff', chip: '#e8e8e8', nav: '#fff', veil: 'rgba(255,255,255,.25)', line: '#111', r: '4px', bd: '2.5px solid #111', sh: '4px 4px 0 #111', lab: '#111', tape: 'block', rotA: '-1.2deg', rotB: '1deg', tc1: '#111', tc2: '#777', tc3: '#bbb' })]
}
const CSS = String.raw`*{box-sizing:border-box;margin:0;padding:0}body{font-family:Poppins,system-ui,sans-serif;background:var(--page)}
html,body{width:100%;overflow-x:hidden}.wrap,.slot{width:100%}
.ph{width:100%;height:600px;position:relative;overflow:hidden;color:var(--ink)}
.sc{padding:10px 12px 0;height:520px;display:flex;flex-direction:column;gap:8px}
.ban{height:122px;flex:none;position:relative;border-radius:var(--r);border:var(--bd);box-shadow:var(--sh)}
.ban b{position:absolute;inset:0;border-radius:calc(var(--r) - 2px);overflow:hidden;display:block}
.box{background:var(--card);border:var(--bd);border-radius:var(--r);box-shadow:var(--sh);padding:9px 12px}
.fill{flex:1;min-height:0;display:flex;flex-direction:column}
.prof{display:flex;gap:12px;align-items:center}.prof img{width:64px;height:64px;border-radius:50%;border:3px solid var(--acc);object-fit:cover}
.prof b{font-size:16px;display:block}.role{display:inline-block;background:var(--acc);color:var(--on);border-radius:20px;padding:1px 10px;font-size:11px;margin:3px 0}
.sm{font-size:11px;color:var(--mut)}.bar{height:6px;border-radius:6px;background:var(--acc);margin-top:5px;width:150px}
h3{font-size:14px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center}h3 span,.cnt{background:var(--chip);border-radius:14px;padding:2px 12px;font-size:12px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;grid-template-rows:repeat(3,27px);margin-bottom:4px}
.it{height:27px;background:var(--card2);border:var(--bd);border-radius:10px;padding:0 10px;min-height:0;display:flex;align-items:center;justify-content:space-between;font-size:11.5px;font-weight:500;overflow:hidden;white-space:nowrap}
.btn{flex:none;margin-top:auto;margin-bottom:2px;border:0;background:var(--acc);color:var(--on);border-radius:12px;font:600 12.5px Poppins,system-ui,sans-serif;height:30px;box-shadow:0 3px 0 rgba(0,0,0,.18)}
.legend{flex:none;font-size:9.5px;color:var(--mut);text-align:center;margin:6px 0}
input{width:100%;height:38px;flex:none;border-radius:12px;border:var(--bd);background:var(--card2);color:var(--ink);padding:0 14px;font:12.5px Poppins,system-ui,sans-serif;outline:0}
.list{flex:1;min-height:0;overflow:hidden;margin:10px 0 8px;scroll-behavior:smooth;-webkit-mask-image:linear-gradient(#000 calc(100% - 16px),transparent);mask-image:linear-gradient(#000 calc(100% - 16px),transparent)}
.arrows{display:flex;gap:10px}.arrows .btn{flex:1}
.cg{display:grid;grid-template-columns:1fr 1fr;gap:18px 14px;padding:12px 4px 22px}
.cc{position:relative;height:84px;background:var(--card2);border:var(--bd);border-radius:10px;box-shadow:var(--sh);padding:10px;cursor:pointer;transform:rotate(var(--rotA))}
.cc:nth-child(even){transform:rotate(var(--rotB))}
.tp{display:var(--tape);position:absolute;top:-10px;left:50%;margin-left:-29px;width:58px;height:17px;background:var(--tc1);opacity:.92;transform:rotate(-2deg);border-left:3px dotted rgba(255,255,255,.85);border-right:3px dotted rgba(255,255,255,.85)}
.cc:nth-child(3n+2) .tp{background:var(--tc2);transform:rotate(1.5deg)}.cc:nth-child(3n) .tp{background:var(--tc3);transform:rotate(-1deg)}
.ic{width:36px;height:36px;border-radius:10px;background:var(--chip);border:var(--bd);display:flex;align-items:center;justify-content:center;font-size:19px;transform:rotate(-4deg)}
.cn{position:absolute;top:10px;right:10px;min-width:30px;height:24px;border-radius:14px;background:var(--acc);color:var(--on);font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;padding:0 9px}
.cc b{position:absolute;left:11px;bottom:9px;font-size:15px}
.fr{display:flex;align-items:center;justify-content:space-between;gap:8px;background:var(--card2);border:var(--bd);border-radius:12px;box-shadow:var(--sh);padding:10px 12px;margin:0 4px 11px 0;cursor:pointer}
.ft{min-width:0}.ft b{display:block;font-size:15px;line-height:1.25;word-break:break-all}.ft span{display:block;font-size:12px;color:var(--mut);margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fr em{font-style:normal;font-size:20px;flex:none}
.hd{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px}
.back{border:0;background:var(--acc);color:var(--on);border-radius:10px;padding:0 14px;height:32px;font:700 12.5px Poppins,system-ui,sans-serif;box-shadow:3px 3px 0 rgba(90,68,104,.3);flex:none}
.ct{display:flex;align-items:center;gap:8px;font-weight:700;font-size:15px;min-width:0}.ct i{font-style:normal;font-size:22px}
.row{display:flex;justify-content:space-between;border-bottom:1px dashed var(--line);padding:7px 2px;font-size:12px}.row span{color:var(--mut)}
.dt{flex:1;min-height:0;overflow:hidden;scroll-behavior:smooth;margin:8px 0;padding-right:2px}
.tt{font-size:21px;font-weight:700;word-break:break-all;line-height:1.2}
.tg{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px}.tg span{background:var(--chip);border-radius:12px;padding:2px 10px;font-size:11px;font-weight:600}
.dt p{font-size:12.5px;line-height:1.5;margin-bottom:10px}.dt h4{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--mut);margin:12px 0 6px}
code{display:block;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;background:var(--chip);border-radius:9px;padding:7px 10px;word-break:break-all;-webkit-user-select:text;user-select:text;margin-bottom:5px}
.stp{display:flex;gap:9px;font-size:12.5px;line-height:1.45;margin-bottom:8px}.stp u{text-decoration:none;flex:none;width:20px;height:20px;border-radius:50%;background:var(--acc);color:var(--on);font-size:11px;font-weight:700;text-align:center;line-height:20px;margin-top:1px}
.stp code{display:inline;padding:1px 6px;margin:0}
.big{height:42px;font-size:13.5px;margin-top:8px}.ok{background:#4c9a6a}
.nav{position:absolute;left:12px;right:12px;bottom:12px;height:62px;background:var(--nav);border:var(--bd);border-radius:var(--r);display:flex;justify-content:space-around;align-items:center}
.nav button{border:0;background:var(--chip);color:var(--ink);width:66px;height:48px;border-radius:12px;font:600 10.5px Poppins,system-ui,sans-serif}
.nav button i{display:block;font-style:normal;font-size:18px}
.nav button.on{background:var(--acc);color:var(--on)}.st{display:flex;gap:6px;margin:8px 0 6px}.st div{flex:1;background:var(--chip);border-radius:8px;padding:4px 6px;text-align:center}.st span{display:block;font-size:9.5px;color:var(--mut)}.st b{font-size:12.5px}.xp{height:7px;border-radius:7px;background:var(--chip);overflow:hidden;margin-bottom:3px}.xp i{display:block;height:100%;background:var(--acc)}.sg{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-bottom:5px}.sg div{background:var(--chip);border-radius:8px;padding:3px 4px;text-align:center;overflow:hidden}.sg span{display:block;font-size:9px;color:var(--mut)}.sg b{font-size:11px;white-space:nowrap}.home{gap:6px}.home .ban{height:62px}.home .prof img{width:46px;height:46px}.home .st{margin:5px 0 4px}.home .box{padding:7px 10px}.home .grid{grid-template-rows:repeat(2,27px)}.home h3{margin-top:0;margin-bottom:4px}`;

const JS = String.raw`var F=D.features,C=D.cats,P=D.rp,B=D.b;
var S={v:1,c:0,f:0,nav:1,from:null,q:{},st:{},pick:null,merr:0};
var LV=["Semua member","Khusus premium","Khusus partner","Khusus owner","Khusus owner utama"];
function cap(s){s=String(s||"");return s=="ai"?"AI":s.charAt(0).toUpperCase()+s.slice(1)}
function e(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function $(p,s){return p.querySelector(s)}
function R(){return document.getElementById("rt")}
function key(){return S.v==0?"a":S.v==5?"s":"c"+S.c}
function row(i,tag){var f=F[i];return '<div class="fr" onclick="openF('+i+')"><div class="ft"><b>'+e(P+f[0])+'</b><span>'+e(tag||f[1]||"-")+'</span></div><em>'+B[f[4]]+'</em></div>'}
function it(i){var f=F[i];return '<div class="it" onclick="openF('+i+')" style="cursor:pointer"><span>'+e(P+f[0])+'</span><span>'+B[f[4]]+'</span></div>'}
function card(k){var c=C[k];return '<div class="cc" onclick="openC('+k+')"><i class="tp"></i><div class="ic">'+e(c[0])+'</div><span class="cn">'+c[3]+'</span><b>'+e(cap(c[1]))+'</b></div>'}
function inCat(k){var a=[],i;for(i=0;i<F.length;i++)if(F[i][7]==k)a.push(i);return a}
function match(i,q){var f=F[i],h=(f[0]+" "+f[1]+" "+f[3].join(" ")).toLowerCase();return h.indexOf(q)>-1}
function fill(){var r=R(),l=$(r,".list"),q=(S.q[key()]||"").toLowerCase().split(P).join(""),h="",i,a;
 if(S.v==5){if(!q){l.innerHTML='<p class="sm" style="padding:14px 4px">Ketik nama fitur, contoh: stiker, capcut, play.</p>';return}for(i=0;i<F.length;i++)if(match(i,q))h+=row(i);l.innerHTML=h||'<p class="sm" style="padding:14px 4px">Fitur tidak ditemukan.</p>'}
 else if(S.v==0){if(!q){for(i=0;i<C.length;i++)h+=card(i);l.innerHTML='<div class="cg">'+h+'</div>'}
  else{for(i=0;i<F.length;i++)if(match(i,q))h+=row(i,C[F[i][7]][0]+" "+cap(C[F[i][7]][1])+" · "+F[i][1]);l.innerHTML=h||'<p class="sm" style="padding:14px 4px">Fitur tidak ditemukan.</p>'}}
 else{a=inCat(S.c);for(i=0;i<a.length;i++)if(!q||match(a[i],q))h+=row(a[i]);l.innerHTML=h||'<p class="sm" style="padding:14px 4px">Fitur tidak ditemukan.</p>'}
 l.scrollTop=0}
function onQ(v){S.q[key()]=v;fill()}
function scr(b,d){var p=b.closest(".box"),l=$(p,".list")||$(p,".dt");l.scrollTop+=d*Math.round(l.clientHeight*.8)}
function roll(fresh){var a=[],i,n,t,h="";if(fresh||!S.pick){for(i=0;i<F.length;i++)a.push(i);a.sort(function(){return Math.random()-.5});S.pick=a.slice(0,6)}
 for(i=0;i<S.pick.length;i++)h+=it(S.pick[i]);$(R(),".grid").innerHTML=h}
function search(){return '<input placeholder="\uD83D\uDD0D Cari fitur\u2026" value="'+e(S.q[key()]||"")+'" oninput="onQ(this.value)">'}
function arrows(){return '<div class="arrows"><button class="btn" onclick="scr(this,-1)">\u25B2</button><button class="btn" onclick="scr(this,1)">\u25BC</button></div>'}
function banner(){return '<div class="ban"><b></b></div>'}
function nav(){var n=[["\u2302","Home",1],["\u25A6","Kategori",0],["\u2315","Cari",5],["\u2667","Info",2]],h='<div class="nav">',k;for(k=0;k<4;k++)h+='<button class="'+(n[k][2]==S.nav?"on":"")+'" onclick="go('+n[k][2]+')"><i>'+n[k][0]+'</i>'+n[k][1]+'</button>';return h+"</div>"}
function steps(f){var u=f[2],h="",n=1,w=f[5]&2?" di grup":f[5]&4?" di chat pribadi bot":"",cmd=P+f[0]+(u?" "+u:"");
 function s(t){h+='<div class="stp"><u>'+(n++)+'</u><div>'+t+'</div></div>'}
 s('Ketik <code style="display:inline;padding:1px 6px">'+e(cmd)+'</code>'+e(w)+".");
 if(/[<\[]/.test(u))s("Ganti bagian &lt;...&gt; dengan isimu. Bagian [...] boleh dikosongkan.");
 if(/balas|reply/i.test(u))s("Kalau diminta, balas (reply) pesan atau media-nya dulu, baru kirim perintahnya.");
 s(f[5]&16?"Tunggu sebentar, bot memproses dulu lalu membalas hasilnya.":"Tunggu bot membalas.");
 s("Mau cepat? Ketuk <b>Salin fitur</b> di bawah, lalu tempel di chat.");return h}
function detail(){var f=F[S.f],c=C[f[7]],h,t=[],i;
 if(f[5]&2)t.push("Hanya di grup");if(f[5]&4)t.push("Hanya chat pribadi");if(f[5]&1)t.push("Khusus admin grup");if(f[5]&8)t.push("Bot harus admin");
 h='<div class="hd"><button class="back" onclick="backF()">\u2039 Kembali</button><span class="cnt">'+B[f[4]]+" "+LV[f[4]]+'</span></div>';
 h+='<div class="tt">'+e(P+f[0])+'</div><div class="tg"><span>'+e(c[0]+" "+c[1])+'</span>'+(f[3].length?'<span>alias '+e(P+f[3].join(" "+P))+'</span>':"")+'</div>';
 h+='<div class="dt"><h4>Deskripsi</h4><p>'+e(f[1]||"Belum ada deskripsi.")+'</p>';
 h+='<h4>Format</h4><code>'+e(P+f[0]+(f[2]?" "+f[2]:""))+'</code>';
 if(f[6].length){h+='<h4>Contoh</h4>';for(i=0;i<f[6].length;i++)h+='<code>'+e(P+f[6][i])+'</code>'}
 h+='<h4>Cara pakai</h4>'+steps(f);
 if(f[4]>0||t.length){h+='<h4>Syarat</h4><div class="tg" style="margin:0">';if(f[4]>0)h+='<span>'+B[f[4]]+" "+LV[f[4]]+'</span>';for(i=0;i<t.length;i++)h+='<span>'+t[i]+'</span>';h+='</div>'}
 if(f[3].length){h+='<h4>Alias</h4>';for(i=0;i<f[3].length;i++)h+='<code>'+e(P+f[3][i])+'</code>'}
 h+='</div>'+arrows()+'<button class="btn big" id="cp" onclick="copyF()">\uD83D\uDCCB Salin fitur</button>';return h}
function view(){var h='<div class="ph"><div class="sc'+(S.v==1?" home":"")+'">'+banner(),i;
 if(S.v==1){var u=D.u;h+='<div class="box"><div class="prof"><img src="'+D.pp+'"><div><b>'+e(D.name)+'</b><span class="role">'+e(D.role)+'</span><div class="sm">'+e(u.gender)+' \u00B7 '+e(u.age)+'</div></div></div><div class="st"><div><span>Level</span><b>'+u.lv+'</b></div><div><span>Peringkat</span><b>#'+u.rank+'</b></div><div><span>Saldo</span><b>'+e(u.money)+'</b></div></div><div class="xp"><i style="width:'+u.pct+'%"></i></div><div class="sm">XP '+u.xp+' / '+u.next+'</div></div><div class="box"><div class="sg">'+D.stat.map(function(s){return'<div><span>'+e(s[0])+'</span><b>'+e(String(s[1]).replace(" (Unlimited)",""))+'</b></div>'}).join("")+'</div><div class="sm">'+e(D.reset)+'</div></div><div class="box fill"><h3>Fitur pilihan<span>6</span></h3><div class="grid"></div><button class="btn" onclick="roll(1)">Acak fitur</button></div>'}
 if(S.v==5)h+='<div class="box fill"><h3>Cari fitur<span>'+F.length+'</span></h3>'+search()+'<div class="list"></div>'+arrows()+'</div>';
 if(S.v==0)h+='<div class="box fill"><h3>Kategori<span>'+C.length+'</span></h3>'+search()+'<div class="list"></div>'+arrows()+'</div>';
 if(S.v==3){var c=C[S.c];h+='<div class="box fill"><div class="hd"><button class="back" onclick="go(0)">\u2039 Kembali</button><div class="ct"><i>'+e(c[0])+'</i>'+e(cap(c[1]))+'<span class="cnt">'+c[3]+'</span></div></div>'+search()+'<div class="list"></div>'+arrows()+'</div>'}
 if(S.v==4)h+='<div class="box fill">'+detail()+'</div>';
 if(S.v==2){var rw=function(x){return '<div class="row"><span>'+e(x[0])+'</span><b>'+e(x[1])+'</b></div>'};
  h+='<div class="box"><h3>Tentang '+e(D.botName)+'<span>\u2667</span></h3>'+D.info.slice(0,6).map(rw).join("")+'</div>';
  h+='<div class="box fill"><h3>Akun kamu<span>\u2605</span></h3>'+D.info.slice(6).map(rw).join("")+'<p class="sm" style="margin-top:auto">'+e(D.about)+'</p></div>'}
 return h+'</div>'+nav()+'</div>'}
function mount(){var r=R();r.innerHTML=view();
 if(S.v==1)roll();if(S.v==0||S.v==3||S.v==5){fill();var l=$(r,".list"),st=S.st[key()];if(st)l.scrollTop=st}
 if(S.v==4){var d=$(r,".dt"),a=$(r,".arrows");if(d.scrollHeight<=d.clientHeight+2)a.style.display="none"}
 }
function go(k){S.v=k;S.nav=k;mount()}
function openC(k){S.c=k;S.v=3;S.nav=0;mount()}
function openF(i){var l=$(R(),".list");if(l)S.st[key()]=l.scrollTop;S.from={v:S.v,nav:S.nav};S.f=i;S.v=4;mount()}
function backF(){var b=S.from||{v:1,nav:1};S.v=b.v;S.nav=b.nav;mount()}
function copyF(){var f=F[S.f],t=P+f[0],b=document.getElementById("cp"),done=function(ok){b.className="btn big"+(ok?" ok":"");b.innerHTML=ok?"\u2713 Tersalin: "+e(t):"Tahan teks Format di atas lalu salin"};
 try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(function(){done(1)},function(){fb(t,done)});return}}catch(x){}fb(t,done)}
function fb(t,done){try{var a=document.createElement("textarea");a.value=t;a.style.cssText="position:fixed;opacity:0;top:0";document.body.appendChild(a);a.focus();a.select();var ok=document.execCommand("copy");document.body.removeChild(a);done(ok)}catch(x){done(0)}}
var d=document.createElement("div");d.className="slot";d.id="rt";document.getElementById("w").appendChild(d);mount();`;

const RAPI = `
.ph{height:760px}.sc{height:680px;padding:12px 12px 0;gap:10px}
.ban,.home .ban{height:126px}.box,.home .box{padding:11px 12px}.home{gap:10px}
.home .prof img{width:58px;height:58px}.home .st{margin:9px 0 7px}
.sg{grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:0 0 4px}.sg div{padding:5px}.sg span{font-size:10px}.sg b{font-size:11px}
h3,.home h3{margin-bottom:8px}.home .grid{grid-template-rows:repeat(3,30px);gap:7px}.home .it{height:30px}
.btn{height:36px}.tp{display:none}
.cg{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;padding:2px 5px 20px 1px}
.cc,.cc:nth-child(even){height:64px;transform:none;display:grid;grid-template-columns:34px minmax(0,1fr);grid-template-rows:20px 18px;align-content:center;column-gap:8px;row-gap:3px;padding:0 8px;background:var(--chip);box-shadow:3px 3px 0 #111}
.ic{grid-row:1/3;grid-column:1;align-self:center;width:34px;height:34px;transform:none;background:#fff}
.cc b{position:static;grid-row:1;grid-column:2;font-size:12px;line-height:20px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cn{position:static;grid-row:2;grid-column:2;justify-self:start;min-width:28px;height:18px;font-size:10px;padding:0 7px}
.info{display:flex;flex-direction:column}.row{padding:5px 2px}.nav{height:60px}`

function htmlMenu({ data,  banner = '', bg = '' }) {
  const css = `${CSS}
.ph{background:${bg ? `linear-gradient(var(--veil),var(--veil)),url(${bg}) center/cover` : 'var(--fall)'}}
.ban b{background:${banner ? `url(${banner}) center/cover` : 'var(--acc)'}}${RAPI}`
  return `<style>:root{${TEMA[2][1]}}${css}</style><div class="wrap" id="w"></div><script>var D=${json(data)};${JS}</script>`
}
return { TEMA, htmlMenu }
})()

// ======================================================================
// lib/richmenu.js
// ======================================================================
const M_lib_richmenu = await (async () => {
const { default: fs } = (await import('fs'))
const { default: path } = (await import('path'))
const { default: crypto } = (await import('crypto'))
const { PATHS } = (await import('./LuciusMD/lib/inti/paths.js'))
const { categoriesOf } = M_lib_menutext
const { runtime } = (await import('./LuciusMD/lib/inti/utils.js'))
const { levelOf, idr, clip } = (await import('./LuciusMD/lib/inti/kit.js'))
const { digits } = (await import('./LuciusMD/lib/inti/utils.js'))
const { cekLimit } = (await import('./LuciusMD/lib/inti/limit.js'))
const { htmlMenu } = M_lib_richview
// Menu rich Lucius: kumpulkan data (profil + semua fitur) lalu kirim sebagai pesan rich








const uri = (buf) => (buf ? `data:image/jpeg;base64,${Buffer.from(buf).toString('base64')}` : '')
const aset = (n) => { try { return uri(fs.readFileSync(path.join(PATHS.assets, n))) } catch { return '' } }

function dataMenu(ctx) {
  const { config, db, user = {}, prefix, commandList, isOwner } = ctx
  const cats = categoriesOf(commandList, config).filter((c) => c.cmds.length)
  const features = []
  cats.forEach((c, i) => {
    for (const x of c.cmds) {
      const flags = (x.groupOnly ? 2 : 0) | (x.adminOnly ? 1 : 0) | (x.slow ? 16 : 0)
      features.push([x.name, clip(x.desc || '', 100), '', (x.aliases || []).slice(0, 4), x.ownerOnly ? 3 : 0, flags, [], i])
    }
  })
  const premium = isOwner || (db.settings.premium || []).includes(digits(ctx.senderPn || ctx.sender))
  const jatah = cekLimit(user, isOwner, premium)
  const status = isOwner ? 'Owner' : premium ? 'Premium' : 'Free'
  const mode = db.settings.mode || config.mode || 'public'
  const xp = user.xp || 0, lv = levelOf(xp), dari = 25 * lv * lv, next = 25 * (lv + 1) * (lv + 1)
  return {
    rp: prefix, botName: config.botName, name: clip(user.name || ctx.m?.pushName || 'Pengguna', 20),
    role: isOwner ? config.roles?.owner || 'Owner' : config.roles?.user || 'User',
    u: {
      gender: user.gender === 'L' ? '♂ Laki-laki' : user.gender === 'P' ? '♀ Perempuan' : `Isi: ${prefix}setprofil`,
      age: user.age ? `${user.age} th` : 'umur -',
      lv, xp, next, pct: Math.round(((xp - dari) / (next - dari)) * 100), money: `Rp${idr(user.money || 0)}`,
      rank: Object.values(db.users).filter((x) => (x.xp || 0) > xp).length + 1
    },
    b: ['✓', '◆', '◇', '♛', '♛'],
    cats: cats.map((c) => [c.icon, c.label, '', c.cmds.length]),
    features,
    stat: [['Total fitur', String(features.length)], ['Kategori', String(cats.length)], ['Sisa limit', jatah.teks], ['Status', status], ['Mode', mode], ['Aktif', runtime(process.uptime())], ['Total user', String(Object.keys(db.users).length)], ['Prefix', prefix]],
    reset: isOwner ? 'Owner tanpa batas limit.' : 'Limit reset tiap hari pukul 00.00 WIB. Free 50, Premium 300.',
    info: [['Nama bot', config.botName], ['Versi', 'v1.0.0'], ['Developer', 'Zammsdev'], ['Total fitur', String(features.length)], ['Kategori', String(cats.length)], ['Prefix', prefix], ['Status kamu', status], ['Sisa limit', jatah.teks], ['Limit free', '50 per hari'], ['Limit premium', '300 per hari'], ['Limit owner', '∞'], ['Reset limit', 'Tiap hari 00.00 WIB']],
    about: 'Lucius MD, bot asisten pribadi WhatsApp.'
  }
}

async function fotoProfil(ctx) {
  try {
    const url = await ctx.sock.profilePictureUrl(ctx.sender, 'image')
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (!r.ok) throw new Error('gagal')
    const { default: sharp } = await import('sharp')
    return uri(await sharp(Buffer.from(await r.arrayBuffer())).resize(128, 128).jpeg({ quality: 70 }).toBuffer())
  } catch { return aset('menu-thumb.jpg') }
}

async function kirimMenuRich(ctx) {
  const B = await import('zammsdev-baileys')
  const data = { ...dataMenu(ctx), pp: await fotoProfil(ctx) }
  const html = htmlMenu({ data, banner: aset('rich-banner.jpg'), bg: aset('rich-bg.jpg') })
  const unified = { response_id: crypto.randomUUID(), sections: [{ view_model: { primitive: { __typename: 'FOAHtmlPrimitiveDemoDONOTUSE', payload: html, trusted_sources: [] }, __typename: 'GenAISingleLayoutViewModel' } }] }
  const ascii = JSON.stringify(unified).replace(/[\u007f-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))
  const payload = {
    messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2, botMetadata: { capabilityMetadata: { capabilities: [34, 58, 29, 1, 67, 60, 55, 8] } } },
    botForwardedMessage: { message: { richResponseMessage: {
      messageType: 1, submessages: [],
      unifiedResponse: { data: Buffer.from(ascii).toString('base64') },
      contextInfo: { forwardingScore: 1, isForwarded: true, forwardedAiBotMessageInfo: { botJid: '867051314767696@bot' }, forwardOrigin: 4 }
    } } }
  }
  const id = B.generateMessageIDV2?.(ctx.sock.user?.id) || B.generateMessageID()
  await ctx.sock.relayMessage(ctx.from, payload, { messageId: id })
  const t = setTimeout(() => {
    const edit = { botForwardedMessage: { message: { protocolMessage: { key: { remoteJid: ctx.from, fromMe: true, id }, type: 14, editedMessage: payload } } } }
    ctx.sock.relayMessage(ctx.from, edit, {}).catch(() => {})
  }, 250)
  t.unref?.()
}
return { dataMenu, kirimMenuRich }
})()

// ======================================================================
// plugin/umum/allmenu.js
// ======================================================================
const M_commands_umum_allmenu = await (async () => {
const { kirimAudioMenu } = (await import('./LuciusMD/lib/pesan/audiomenu.js'))
const { categoriesOf, allMenuText, menuSections } = M_lib_menutext
const { sendMenuCard } = M_lib_sendmenu
const __default = {
  name: 'allmenu',
  aliases: ['semuamenu', 'fullmenu'],
  desc: 'Tampilkan semua fitur',
  async run(ctx) {
    const { sock, from, config, commandList, prefix, menuQuote } = ctx
    const cats = categoriesOf(commandList, config)
    await sendMenuCard(sock, from, {
      menu: allMenuText(ctx, cats),
      sections: menuSections(cats, prefix, true),
      mentions: [], quoted: menuQuote(), config
    })
    await kirimAudioMenu(ctx)
  }
}
return { default: __default }
})()

// ======================================================================
// plugin/umum/info.js
// ======================================================================
const M_commands_umum_info = await (async () => {
const { cekLimit } = (await import('./LuciusMD/lib/inti/limit.js'))
const { box } = (await import('./LuciusMD/lib/inti/kit.js'))
const { runtime } = (await import('./LuciusMD/lib/inti/utils.js'))
const { rapikanDaftar } = (await import('./LuciusMD/lib/inti/idwa.js'))
// Lucius MD - zammsdev | Menu Umum: info bot



const __default = [
  {
    name: 'owner', aliases: ['kontakowner', 'creator'], desc: 'Kontak owner bot',
    async run(ctx) {
      const tambahan = await rapikanDaftar(ctx.sock, ctx.from, ctx.db.settings.owners || [])
      if (tambahan.join() !== (ctx.db.settings.owners || []).join()) { ctx.db.settings.owners = tambahan; ctx.save() }
      const list = [...new Set([...(ctx.config.owner || []), ...tambahan].map((n) => String(n).replace(/\D/g, '').replace(/^0/, '62')).filter(Boolean))]
      if (!list.length) return ctx.fail('♛ Owner belum diatur di settings/config.js')
      // satu kartu per owner, nomornya ikut tertulis
      for (const n of list) {
        const nama = `${ctx.db.users[`${n}@s.whatsapp.net`]?.name || ctx.config.ownerName || 'Owner Lucius'} (+${n})`.replace(/[\r\n;]/g, ' ')
        const vcard = `BEGIN:VCARD\nVERSION:3.0\nFN:${nama}\nTEL;type=CELL;waid=${n}:+${n}\nEND:VCARD`
        await ctx.sock.sendMessage(ctx.from, { contacts: { displayName: nama, contacts: [{ displayName: nama, vcard }] } }, { quoted: ctx.m })
      }
    }
  },
  {
    name: 'runtime', aliases: ['uptime', 'aktif'], desc: 'Sudah berapa lama bot menyala',
    async run(ctx) { await ctx.reply(box(ctx, 'Runtime', [['Aktif', runtime(process.uptime())]])) }
  },
  {
    name: 'infobot', aliases: ['botinfo', 'tentang'], desc: 'Tentang Lucius MD',
    async run(ctx) {
      const list = ctx.commandList.filter((c) => !c.hide)
      const cats = new Set(list.map((c) => c.category))
      await ctx.reply(box(ctx, ctx.config.botName, [['Fitur', list.length], ['Kategori', cats.size], ['Mode', ctx.db.settings.mode || ctx.config.mode || 'public'], ['Prefix', (ctx.config.prefix || ['.']).join(' ')], ['Aktif', runtime(process.uptime())], ['Sisa limit', cekLimit(ctx.user, ctx.isOwner, ctx.isPremium).teks], ['Limit free', '50 per hari'], ['Limit premium', '300 per hari'], ['Limit owner', '∞'], ['Reset limit', 'tiap hari 00.00 WIB'], ['Pembuat', 'zammsdev']]))
    }
  }
]
return { default: __default }
})()

// ======================================================================
// plugin/umum/me.js
// ======================================================================
const M_commands_umum_me = await (async () => {
const { kirimKartu } = (await import('./LuciusMD/lib/pesan/kartulink.js'))
const { kartuDaftar } = (await import('./LuciusMD/lib/pesan/kartudaftar.js'))
const { profileThumb } = (await import('./LuciusMD/lib/pesan/profilepic.js'))
const { levelOf, idr } = (await import('./LuciusMD/lib/inti/kit.js'))
const { digits } = (await import('./LuciusMD/lib/inti/utils.js'))
const __default = {
  name: 'me',
  aliases: ['profil'],
  desc: 'Kartu profil Anda di bot',
  async run({ sock, from, quoted, m, sender, senderPn, user, isOwner, isPremium, config, db, reply, f }) {
    const d = user.daftar || {}
    const nama = user.name || m.pushName || 'Tanpa nama'
    const nomorWa = senderPn ? digits(senderPn) : 'tidak diketahui'
    const status = isOwner ? 'OWNER' : isPremium ? 'PREMIUM' : 'USER'
    const xp = user.xp || 0
    const level = levelOf(xp)
    const target = (level + 1) ** 2 * 25
    // peringkat XP di antara semua pengguna
    const rank = Object.values(db.users).filter((u) => (u.xp || 0) > xp).length + 1
    const waktu = d.waktu || user.firstSeen
    const sejak = new Date(user.firstSeen).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })
    const jk = d.jk === 'L' ? 'Laki-laki' : d.jk === 'P' ? 'Perempuan' : '-'
    const teks = f(
      `♛ Profil Anda\n` +
      `⛧ Nama · ${nama}\n⛧ Umur · ${d.umur || '-'}\n⛧ Kelamin · ${jk}\n` +
      `⛧ Nomor · ${nomorWa}\n⛧ No. Anggota · ${d.nomor || '-'}\n⛧ Status · ${status}\n` +
      `⛧ Level · ${level}\n⛧ XP · ${xp}/${target}\n⛧ Peringkat · #${rank}\n` +
      `⛧ Saldo · Rp${idr(user.money || 0)}\n⛧ Total perintah · ${user.cmd}\n⛧ Pertama pakai · ${sejak}` +
      (d.nomor ? '' : `\n\n✦ Lengkapi data: .daftar nama,umur,l/p`)
    )
    try {
      const image = await kartuDaftar({
        foto: await profileThumb(sock, sender, config), nama, umur: d.umur, jk: d.jk, nomor: d.nomor, waktu, status,
        stat: [['LEVEL', level], ['XP', `${xp}/${target}`], ['PERINGKAT', `#${rank}`], ['SALDO', `Rp${idr(user.money || 0)}`], ['TOTAL PERINTAH', user.cmd], ['NOMOR WA', nomorWa]]
      })
      await kirimKartu({ sock, from, m, quoted }, { image, teks, judul: 'Profil', ket: nama, namaFile: `profil_${nama}` })
    } catch (e) {
      console.log('[me]', e?.message || e)
      await reply(teks)
    }
  }
}
return { default: __default }
})()

// ======================================================================
// plugin/umum/menu.js
// ======================================================================
const M_commands_umum_menu = await (async () => {
const { kirimAudioMenu } = (await import('./LuciusMD/lib/pesan/audiomenu.js'))
const { categoriesOf, findCategory, homeText, categoryText, menuSections } = M_lib_menutext
const { kirimMenuRich } = M_lib_richmenu
const { sendMenuCard } = M_lib_sendmenu
const __default = {
  name: 'menu',
  aliases: ['help', 'menus'],
  desc: 'Daftar kategori menu',
  async run(ctx) {
    const { sock, from, config, commandList, prefix, text, menuQuote } = ctx
    const cats = categoriesOf(commandList, config)

    // .menu = menu rich; .menu biasa = kartu lama (untuk HP yang tidak menampilkan rich)
    const mode = text.trim().toLowerCase()
    if (mode === 'rich' || (!mode && config.menu?.rich === true)) {
      try { await kirimMenuRich(ctx); return await kirimAudioMenu(ctx) } catch (e) { console.log('[RICH] gagal:', e?.message || e) }
    }

    if (mode === 'text') {
      const { top, rest } = homeText(ctx)
      await ctx.reply(ctx.f(`${top}\n${rest}\n\n${cats.map((c) => `⛧ ${prefix}menu ${c.key}`).join('\n')}`))
      return kirimAudioMenu(ctx)
    }

    // .menu <kategori> : command di satu kategori
    if (mode && mode !== 'biasa' && mode !== 'rich') {
      const cat = findCategory(cats, text)
      if (!cat) {
        const daftar = cats.map((c) => `⛧ ${prefix}menu ${c.key}`).join('\n')
        return ctx.reply(ctx.f(`♛ Kategori "${text}" tidak ditemukan\n${daftar}`))
      }
      return sendMenuCard(sock, from, {
        menu: categoryText(ctx, cat),
        sections: menuSections(cats, prefix, true),
        mentions: [], quoted: menuQuote(), config
      })
    }

    await sendMenuCard(sock, from, {
      menu: homeText(ctx),
      sections: menuSections(cats, prefix),
      mentions: [], quoted: menuQuote(), config
    })
    await kirimAudioMenu(ctx)
  }
}
return { default: __default }
})()

// ======================================================================
// plugin/umum/pilihmenu.js
// ======================================================================
const M_commands_umum_pilihmenu = await (async () => {
const { categoriesOf, menuSections, line } = M_lib_menutext
const { styler, sendInteractive } = (await import('./LuciusMD/lib/pesan/card.js'))
// Dipanggil tombol "Pilih Menu": kirim daftar pilihan kategori. Disembunyikan dari menu.
const __default = {
  name: 'pilihmenu',
  aliases: ['listmenu'],
  desc: 'Daftar pilihan menu',
  hide: true,
  async run({ sock, from, config, commandList, prefix, reply, quoted }) {
    const f = styler(config)
    const cats = categoriesOf(commandList, config)
    const sections = menuSections(cats, prefix).map((s) => ({
      ...s,
      title: f(s.title),
      rows: s.rows.map((r) => ({ ...r, title: f(r.title), description: f(r.description || '') }))
    }))
    const label = f(config.menu?.selectLabel || '😈 Pilih Menu')
    try {
      await sendInteractive(sock, from, {
        body: f(`${line(config)}\n *Pilih Menu*\n Ketuk tombol di bawah\n${line(config)}`),
        footer: f(`♛ ${config.botName} ♛`),
        flow: [{ name: 'single_select', params: { title: label, sections } }],
        quoted, sheetTitle: label
      })
    } catch {
      await reply(f(cats.map((c) => `⛧ ${prefix}menu ${c.key}`).join('\n') + `\n⛧ ${prefix}allmenu`))
    }
  }
}
return { default: __default }
})()

// ======================================================================
// plugin/umum/ping.js
// ======================================================================
const M_commands_umum_ping = await (async () => {
const { runtime } = (await import('./LuciusMD/lib/inti/utils.js'))
const __default = {
  name: 'ping',
  aliases: ['p'],
  desc: 'Cek kecepatan & uptime bot',
  async run({ reply, f, timestamp }) {
    const ms = timestamp ? Math.max(Date.now() - timestamp, 0) : 0
    await reply(f(`♛ Pong\n⛧ Respons · ${ms} ms\n⛧ Aktif · ${runtime(process.uptime())}`))
  }
}
return { default: __default }
})()

// ======================================================================
// plugin/umum/richmenu.js
// ======================================================================
const M_commands_umum_richmenu = await (async () => {
const { usage } = (await import('./LuciusMD/lib/inti/kit.js'))
const __default = [
  {
    name: 'setprofil', aliases: [], desc: 'Isi profil menu: setprofil L|P umur',
    async run(ctx) {
      const g = String(ctx.args[0] || '').toUpperCase(), age = Number(ctx.args[1])
      if (!['L', 'P'].includes(g) || !(age >= 5 && age <= 99)) return usage(ctx, 'setprofil', 'setprofil L 20')
      Object.assign(ctx.user, { gender: g, age })
      ctx.save()
      await ctx.reply('♛ Profil disimpan.')
    }
  }
]
return { default: __default }
})()

// ======================================================================
// plugin/umum/saluran.js
// ======================================================================
const M_commands_umum_saluran = await (async () => {
const { styler, sendInteractive } = (await import('./LuciusMD/lib/pesan/card.js'))
const { line } = M_lib_menutext
// Dipanggil tombol "Saluran Developer". Disembunyikan dari menu.
const __default = {
  name: 'saluran',
  aliases: [],
  desc: 'Link saluran developer',
  hide: true,
  async run({ sock, from, config, reply, quoted }) {
    const link = config.channelLink
    if (!link) return reply(styler(config)('♛ Saluran developer belum diatur.'))
    const f = styler(config)
    const label = f(config.menu?.channelLabel || '📢 Saluran Developer')
    const body = f(`${line(config)}\n *Saluran Developer*\n${line(config)}`) + `\n${link}`
    try {
      await sendInteractive(sock, from, {
        body, footer: f(`♛ ${config.botName} ♛`),
        flow: [{ name: 'cta_url', params: { display_text: label, url: link, merchant_url: link } }],
        quoted, sheetTitle: label
      })
    } catch {
      await reply(body)
    }
  }
}
return { default: __default }
})()

// ======================================================================
// plugin/group/group.js
// ======================================================================
const M_commands_group_group = await (async () => {
const { box, usage, needAdmin, groupInfo, targetOf, quotedOf, textOrQuoted, clip } = (await import('./LuciusMD/lib/inti/kit.js'))
const { digits } = (await import('./LuciusMD/lib/inti/utils.js'))
// Lucius MD - zammsdev | Menu Group (butuh admin untuk perintah pengelolaan)



const only = { groupOnly: true }
const jidOf = (p) => p.phoneNumber || p.id
const onoff = (v) => (['on', 'aktif', 'nyala', 'hidup', '1'].includes(v) ? true : ['off', 'mati', 'nonaktif', '0'].includes(v) ? false : null)
const gset = (ctx) => (ctx.db.groups[ctx.from] ||= {})

const __default = [
  {
    ...only, name: 'infogrup', aliases: ['infogc', 'gcinfo'], desc: 'Info grup ini',
    async run(ctx) {
      const { meta } = await groupInfo(ctx)
      const g = gset(ctx)
      await ctx.reply(box(ctx, 'Info Grup', [['Nama', meta.subject], ['Anggota', meta.participants.length], ['Admin', meta.participants.filter((p) => p.admin).length], ['Dibuat', meta.creation ? new Date(meta.creation * 1000).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' }) : '-'], ['Welcome', g.welcome ? 'aktif' : 'mati'], ['Antilink', g.antilink ? (g.antilink === 'kick' ? 'aktif (kick)' : 'aktif') : 'mati'], ['Deskripsi', clip(meta.desc || '-', 200)]]))
    }
  },
  {
    ...only, name: 'listadmin', aliases: ['admin', 'daftaradmin'], desc: 'Daftar admin grup',
    async run(ctx) {
      const { meta } = await groupInfo(ctx)
      const adm = meta.participants.filter((p) => p.admin)
      await ctx.sock.sendMessage(ctx.from, { text: `${ctx.f('♛ Admin Grup ♛')}\n${adm.map((p, i) => `${ctx.f('⛧')} ${i + 1}. @${digits(jidOf(p))}${p.admin === 'superadmin' ? ' 👑' : ''}`).join('\n')}`, mentions: adm.map(jidOf) }, { quoted: ctx.quoted })
    }
  },
  {
    ...only, name: 'tagall', aliases: ['semua', 'everyone'], desc: 'Tag semua anggota (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx, { bot: false }); if (!g) return
      const ps = g.meta.participants.map(jidOf)
      await ctx.sock.sendMessage(ctx.from, { text: `${ctx.f('♛ Panggilan Semua ♛')}\n${ctx.f('⛧ Pesan ·')} ${ctx.text || '-'}\n\n${ps.map((j) => `@${digits(j)}`).join(' ')}`, mentions: ps }, { quoted: ctx.quoted })
    }
  },
  {
    ...only, name: 'hidetag', aliases: ['ht', 'totag', 'pengumuman'], desc: 'Kirim pesan yang menandai semua tanpa terlihat (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx, { bot: false }); if (!g) return
      const t = textOrQuoted(ctx)
      if (!t) return usage(ctx, 'hidetag', 'hidetag rapat jam 8')
      await ctx.sock.sendMessage(ctx.from, { text: t, mentions: g.meta.participants.map(jidOf) })
    }
  },
  {
    ...only, name: 'kick', aliases: ['keluarkan', 'tendang'], desc: 'Keluarkan anggota (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      const t = targetOf(ctx)
      if (!t) return usage(ctx, 'kick', 'kick @user  (atau reply pesannya)')
      const id = g.resolve(t)
      if (g.meta.participants.find((p) => p.id === id)?.admin) return ctx.fail('♛ Tidak bisa mengeluarkan admin.')
      await ctx.sock.groupParticipantsUpdate(ctx.from, [id], 'remove')
      await ctx.reply(box(ctx, 'Dikeluarkan', [['Anggota', `@${digits(t)}`]]), { mentions: [t] })
    }
  },
  {
    ...only, name: 'add', aliases: ['tambah', 'undang'], desc: 'Tambah anggota lewat nomor (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      const n = digits(ctx.args[0])
      if (n.length < 8) return usage(ctx, 'add', 'add 628123456789')
      const res = await ctx.sock.groupParticipantsUpdate(ctx.from, [`${n}@s.whatsapp.net`], 'add')
      const st = String(res?.[0]?.status || '')
      await ctx.reply(box(ctx, st === '200' ? 'Ditambahkan' : 'Gagal menambah', [['Nomor', n], st !== '200' && ['Kode', st || '?'], st === '403' && ['Sebab', 'privasi nomor itu: kirim link undangan (.linkgrup)']]))
    }
  },
  {
    ...only, name: 'promote', aliases: ['jadiadmin', 'naikkan'], desc: 'Jadikan admin (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      const t = targetOf(ctx)
      if (!t) return usage(ctx, 'promote', 'promote @user')
      await ctx.sock.groupParticipantsUpdate(ctx.from, [g.resolve(t)], 'promote')
      await ctx.reply(box(ctx, 'Jadi Admin', [['Anggota', `@${digits(t)}`]]), { mentions: [t] })
    }
  },
  {
    ...only, name: 'demote', aliases: ['copotadmin', 'turunkan'], desc: 'Copot admin (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      const t = targetOf(ctx)
      if (!t) return usage(ctx, 'demote', 'demote @user')
      await ctx.sock.groupParticipantsUpdate(ctx.from, [g.resolve(t)], 'demote')
      await ctx.reply(box(ctx, 'Dicopot dari Admin', [['Anggota', `@${digits(t)}`]]), { mentions: [t] })
    }
  },
  {
    ...only, name: 'linkgrup', aliases: ['linkgc', 'link'], desc: 'Link undangan grup (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx, { user: true }); if (!g) return
      const code = await ctx.sock.groupInviteCode(ctx.from)
      await ctx.reply(box(ctx, 'Link Grup', [['Link', `https://chat.whatsapp.com/${code}`]]))
    }
  },
  {
    ...only, name: 'resetlink', aliases: ['revoke', 'revokelink'], desc: 'Ganti link undangan (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      const code = await ctx.sock.groupRevokeInvite(ctx.from)
      await ctx.reply(box(ctx, 'Link Diganti', [['Link baru', `https://chat.whatsapp.com/${code}`]]))
    }
  },
  {
    ...only, name: 'namagrup', aliases: ['setnamegc'], desc: 'Ganti nama grup (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      if (!ctx.text) return usage(ctx, 'namagrup', 'namagrup Nama Baru')
      await ctx.sock.groupUpdateSubject(ctx.from, ctx.text.slice(0, 100))
      await ctx.reply(box(ctx, 'Nama Diganti', [['Nama', ctx.text.slice(0, 100)]]))
    }
  },
  {
    ...only, name: 'deskgrup', aliases: ['setdesc', 'setdeskripsi'], desc: 'Ganti deskripsi grup (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      if (!ctx.text) return usage(ctx, 'deskgrup', 'deskgrup Aturan grup ...')
      await ctx.sock.groupUpdateDescription(ctx.from, ctx.text.slice(0, 2000))
      await ctx.reply(box(ctx, 'Deskripsi Diganti', []))
    }
  },
  {
    ...only, name: 'tutupgrup', aliases: ['closegc', 'close'], desc: 'Hanya admin yang boleh kirim pesan (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      await ctx.sock.groupSettingUpdate(ctx.from, 'announcement')
      await ctx.reply(box(ctx, 'Grup Ditutup', [['Info', 'hanya admin yang bisa kirim pesan']]))
    }
  },
  {
    ...only, name: 'bukagrup', aliases: ['opengc', 'open'], desc: 'Semua boleh kirim pesan (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      await ctx.sock.groupSettingUpdate(ctx.from, 'not_announcement')
      await ctx.reply(box(ctx, 'Grup Dibuka', [['Info', 'semua anggota bisa kirim pesan']]))
    }
  },
  {
    ...only, name: 'hapus', aliases: ['del', 'delete', 'd'], desc: 'Hapus pesan yang di-reply (admin)',
    async run(ctx) {
      const q = quotedOf(ctx.m)
      if (!q) return usage(ctx, 'hapus', 'hapus  (reply pesan)')
      const g = await needAdmin(ctx); if (!g) return
      await ctx.sock.sendMessage(ctx.from, { delete: { remoteJid: ctx.from, fromMe: false, id: q.key.id, participant: q.participant } })
    }
  },
  {
    ...only, name: 'welcome', aliases: ['sambutan'], desc: 'Sambutan anggota baru: on / off (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx, { bot: false }); if (!g) return
      const v = onoff((ctx.args[0] || '').toLowerCase())
      if (v === null) return usage(ctx, 'welcome', 'welcome on | off')
      gset(ctx).welcome = v; ctx.save()
      await ctx.reply(box(ctx, 'Welcome', [['Status', v ? 'aktif' : 'mati'], v && ['Atur teks', `${ctx.prefix}setwelcome / ${ctx.prefix}setgoodbye`]]))
    }
  },
  ...[['setwelcome', 'welcomeText', 'sambutan', []], ['setgoodbye', 'leftText', 'perpisahan', ['setleft', 'setbye']]].map(([name, kunci, label, aliases]) => ({
    ...only, name, aliases, desc: `Atur teks ${label} (admin)`,
    async run(ctx) {
      const g = await needAdmin(ctx, { bot: false }); if (!g) return
      if (!ctx.text) return usage(ctx, name, `${name} Halo {user} di {grup}\n\nKode: {user} {grup} {jumlah} {desc}\nKembali ke bawaan: ${name} reset`)
      const gs = gset(ctx)
      if (ctx.text.toLowerCase() === 'reset') delete gs[kunci]
      else gs[kunci] = clip(ctx.text, 700)
      ctx.save()
      await ctx.reply(box(ctx, `Teks ${label} disimpan`, [['Status', gs.welcome ? 'aktif' : 'mati (.welcome on)'], ['Coba', ctx.prefix + (name === 'setwelcome' ? 'testwelcome' : 'testgoodbye')]]))
    }
  })),
  ...[['testwelcome', 'welcome'], ['testgoodbye', 'goodbye']].map(([name, jenis]) => ({
    ...only, name, desc: `Coba kartu ${jenis} (admin)`,
    async run(ctx) {
      const g = await needAdmin(ctx, { bot: false }); if (!g) return
      const { kirimWelcome } = await import('./LuciusMD/lib/fitur/welcome.js')
      await kirimWelcome(ctx.sock, ctx.from, [ctx.senderPn || ctx.sender], jenis)
    }
  })),
  {
    ...only, name: 'antilink', desc: 'Hapus link grup/saluran: on | kick | off (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      const a = (ctx.args[0] || '').toLowerCase()
      const v = a === 'kick' ? 'kick' : onoff(a)
      if (v === null) return usage(ctx, 'antilink', 'antilink on | kick | off')
      gset(ctx).antilink = v; ctx.save()
      await ctx.reply(box(ctx, 'Antilink', [['Status', v === 'kick' ? 'aktif + keluarkan pelanggar' : v ? 'aktif (hapus pesan)' : 'mati']]))
    }
  },
  {
    ...only, name: 'aturan', aliases: ['rules', 'pengingat'], desc: 'Lihat aturan grup (deskripsi)',
    async run(ctx) {
      const { meta } = await groupInfo(ctx)
      await ctx.reply(box(ctx, 'Aturan Grup', [[meta.subject, clip(ctx.db.groups[ctx.from]?.aturan || meta.desc || 'Belum ada aturan.', 1200)]]))
    }
  },
  {
    ...only, name: 'cekonline', aliases: ['listonline'], desc: 'Jumlah anggota & admin',
    async run(ctx) {
      const { meta } = await groupInfo(ctx)
      await ctx.reply(box(ctx, 'Anggota', [['Total', meta.participants.length], ['Admin', meta.participants.filter((p) => p.admin).length], ['Biasa', meta.participants.filter((p) => !p.admin).length]]))
    }
  }
]
return { default: __default }
})()

// ======================================================================
// plugin/owner/owner.js
// ======================================================================
const M_commands_owner_owner = await (async () => {
const { default: fs } = (await import('fs'))
const { default: path } = (await import('path'))
const { box, usage, idr, sleep, targetOf, clip } = (await import('./LuciusMD/lib/inti/kit.js'))
const { flush } = (await import('./LuciusMD/lib/inti/database.js'))
const { PATHS } = (await import('./LuciusMD/lib/inti/paths.js'))
const { digits, runtime } = (await import('./LuciusMD/lib/inti/utils.js'))
// Lucius MD - zammsdev | Menu Owner (semua khusus owner)







const O = { ownerOnly: true }
const banned = (db) => (db.settings.banned ||= [])

const __default = [
  {
    ...O, name: 'public', desc: 'Mode publik: semua orang bisa pakai bot',
    async run(ctx) { ctx.db.settings.mode = 'public'; ctx.save(); await ctx.reply(box(ctx, 'Mode', [['Sekarang', 'public']])) }
  },
  {
    ...O, name: 'self', desc: 'Mode self: hanya owner',
    async run(ctx) { ctx.db.settings.mode = 'self'; ctx.save(); await ctx.reply(box(ctx, 'Mode', [['Sekarang', 'self']])) }
  },
  {
    ...O, name: 'ban', aliases: ['blokirbot'], desc: 'Larang seseorang memakai bot',
    async run(ctx) {
      const t = targetOf(ctx)
      if (!t) return usage(ctx, 'ban', 'ban @user  (atau reply / nomor)')
      const n = digits(t)
      if ((ctx.config.owner || []).map(digits).includes(n)) return ctx.fail('♛ Owner tidak bisa di-ban.')
      if (!banned(ctx.db).includes(n)) banned(ctx.db).push(n)
      ctx.save()
      await ctx.reply(box(ctx, 'Di-ban', [['Nomor', n], ['Total ban', banned(ctx.db).length]]))
    }
  },
  {
    ...O, name: 'unban', aliases: ['bukaban'], desc: 'Cabut larangan pengguna',
    async run(ctx) {
      const n = digits(targetOf(ctx))
      if (!n) return usage(ctx, 'unban', 'unban @user')
      ctx.db.settings.banned = banned(ctx.db).filter((x) => x !== n)
      ctx.save()
      await ctx.reply(box(ctx, 'Ban Dicabut', [['Nomor', n]]))
    }
  },
  {
    ...O, name: 'listban', aliases: ['daftarban'], desc: 'Daftar pengguna yang di-ban',
    async run(ctx) {
      const b = banned(ctx.db)
      await ctx.reply(b.length ? box(ctx, 'Daftar Ban', b.map((n, i) => [`${i + 1}`, n])) : ctx.f('♛ Tidak ada yang di-ban.'))
    }
  },
  {
    ...O, name: 'blokir', aliases: ['blockwa'], desc: 'Blokir nomor di WhatsApp bot',
    async run(ctx) {
      const t = targetOf(ctx)
      if (!t) return usage(ctx, 'blokir', 'blokir 628123456789')
      await ctx.sock.updateBlockStatus(t, 'block')
      await ctx.reply(box(ctx, 'Diblokir', [['Nomor', digits(t)]]))
    }
  },
  {
    ...O, name: 'bukablokir', aliases: ['unblockwa'], desc: 'Buka blokir nomor di WhatsApp bot',
    async run(ctx) {
      const t = targetOf(ctx)
      if (!t) return usage(ctx, 'bukablokir', 'bukablokir 628123456789')
      await ctx.sock.updateBlockStatus(t, 'unblock')
      await ctx.reply(box(ctx, 'Blokir Dibuka', [['Nomor', digits(t)]]))
    }
  },
  {
    ...O, name: 'bc', aliases: ['broadcast', 'siaran'], desc: 'Siaran ke semua grup (bc) / pengguna (bcpm)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'bc', 'bc Pengumuman penting ...')
      const groups = Object.keys(await ctx.sock.groupFetchAllParticipating())
      await ctx.reply(box(ctx, 'Siaran Dimulai', [['Tujuan', `${groups.length} grup`], ['Perkiraan', `${Math.ceil(groups.length * 1.5)} detik`]]))
      let ok = 0
      for (const g of groups) { try { await ctx.sock.sendMessage(g, { text: `${ctx.f('♛ Siaran Owner ♛')}\n${ctx.text}` }); ok++ } catch {} await sleep(1500) }
      await ctx.reply(box(ctx, 'Siaran Selesai', [['Terkirim', `${ok}/${groups.length}`]]))
    }
  },
  {
    ...O, name: 'bcpm', aliases: ['siaranpm'], desc: 'Siaran ke semua pengguna chat pribadi',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'bcpm', 'bcpm Pengumuman ...')
      const users = Object.keys(ctx.db.users).filter((j) => j.endsWith('@s.whatsapp.net'))
      await ctx.reply(box(ctx, 'Siaran Dimulai', [['Tujuan', `${users.length} pengguna`]]))
      let ok = 0
      for (const u of users) { try { await ctx.sock.sendMessage(u, { text: `${ctx.f('♛ Siaran Owner ♛')}\n${ctx.text}` }); ok++ } catch {} await sleep(2000) }
      await ctx.reply(box(ctx, 'Siaran Selesai', [['Terkirim', `${ok}/${users.length}`]]))
    }
  },
  {
    ...O, name: 'listgrup', aliases: ['listgc', 'daftargrup'], desc: 'Daftar grup yang diikuti bot',
    async run(ctx) {
      const all = Object.values(await ctx.sock.groupFetchAllParticipating())
      if (!all.length) return ctx.fail('♛ Bot belum ada di grup mana pun.')
      await ctx.reply(box(ctx, `Grup (${all.length})`, all.slice(0, 40).map((g, i) => [`${i + 1}. ${clip(g.subject, 26)}`, `${g.participants.length} anggota`])) + (all.length > 40 ? `\n… dan ${all.length - 40} lagi` : ''))
    }
  },
  {
    ...O, name: 'keluargrup', aliases: ['leavegc', 'leave'], desc: 'Bot keluar dari grup ini (atau dari id grup)',
    async run(ctx) {
      const id = ctx.args[0]?.endsWith('@g.us') ? ctx.args[0] : ctx.isGroup ? ctx.from : ''
      if (!id) return usage(ctx, 'keluargrup', 'keluargrup  (di dalam grup)')
      await ctx.sock.sendMessage(id, { text: ctx.f('♛ Lucius pamit. Sampai jumpa.') })
      await ctx.sock.groupLeave(id)
    }
  },
  {
    ...O, name: 'namabot', aliases: ['setbotname'], desc: 'Ganti nama profil bot',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'namabot', 'namabot Lucius MD')
      await ctx.sock.updateProfileName(ctx.text.slice(0, 25))
      await ctx.reply(box(ctx, 'Nama Bot Diganti', [['Nama', ctx.text.slice(0, 25)]]))
    }
  },
  {
    ...O, name: 'biobot', aliases: ['setbotbio'], desc: 'Ganti info/bio profil bot',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'biobot', 'biobot Bot asisten pribadi')
      await ctx.sock.updateProfileStatus(ctx.text.slice(0, 139))
      await ctx.reply(box(ctx, 'Bio Bot Diganti', []))
    }
  },
  {
    ...O, name: 'stats', aliases: ['statistik', 'status'], desc: 'Statistik bot & server',
    async run(ctx) {
      const mem = process.memoryUsage()
      await ctx.reply(box(ctx, 'Statistik', [['Aktif', runtime(process.uptime())], ['Pesan dibaca', idr(ctx.db.stats.pesan)], ['Perintah jalan', idr(ctx.db.stats.command)], ['Pengguna', idr(Object.keys(ctx.db.users).length)], ['Grup tercatat', idr(Object.keys(ctx.db.groups).length)], ['Perintah tersedia', ctx.commandList.filter((c) => !c.hide).length], ['RAM', `${(mem.rss / 1048576).toFixed(0)} MB`], ['Node', process.version]]))
    }
  },
  {
    ...O, name: 'backup', aliases: ['backupdb'], desc: 'Kirim file database ke chat ini',
    async run(ctx) {
      flush()
      const { db } = await import('./LuciusMD/lib/inti/database.js')
      await ctx.sock.sendMessage(ctx.from, { document: Buffer.from(JSON.stringify(db, null, 2)), fileName: `lucius-db-${new Date().toISOString().slice(0, 10)}.json`, mimetype: 'application/json', caption: ctx.f('♛ Cadangan database') }, { quoted: ctx.m })
    }
  },
  {
    ...O, name: 'bersihcache', aliases: ['clearcache'], desc: 'Hapus file sementara',
    async run(ctx) {
      let n = 0
      try { for (const f of fs.readdirSync(PATHS.cache)) { fs.rmSync(path.join(PATHS.cache, f), { recursive: true, force: true }); n++ } } catch {}
      await ctx.reply(box(ctx, 'Cache Bersih', [['Dihapus', `${n} berkas`]]))
    }
  },
  {
    ...O, name: 'restart', aliases: ['mulaiulang'], desc: 'Mulai ulang bot (panel akan menyalakan lagi)',
    async run(ctx) {
      await ctx.reply(box(ctx, 'Restart', [['Info', 'bot mati sebentar lalu hidup lagi']]))
      flush()
      setTimeout(() => process.exit(0), 800)
    }
  },
  {
    ...O, name: 'resetuser', desc: 'Hapus data saldo/level seseorang',
    async run(ctx) {
      const t = targetOf(ctx)
      if (!t) return usage(ctx, 'resetuser', 'resetuser @user')
      const k = Object.keys(ctx.db.users).find((x) => digits(x) === digits(t))
      if (!k) return ctx.fail('♛ Pengguna tidak ditemukan.')
      Object.assign(ctx.db.users[k], { money: 0, xp: 0, koleksi: [], streak: 0, dailyAt: 0 }); ctx.save()
      await ctx.reply(box(ctx, 'Data Direset', [['Nomor', digits(k)]]))
    }
  },
  {
    ...O, name: 'beriuang', aliases: ['addmoney', 'tambahsaldo'], desc: 'Beri saldo ke pengguna',
    async run(ctx) {
      const t = targetOf(ctx)
      const amt = Math.floor(Number(ctx.args.find((a) => /^-?\d+$/.test(a) && a.length < 10) || 0))
      if (!t || !amt) return usage(ctx, 'beriuang', 'beriuang @user 5000')
      const k = Object.keys(ctx.db.users).find((x) => digits(x) === digits(t)) || t
      const u = (ctx.db.users[k] ||= { cmd: 0, firstSeen: Date.now() })
      u.money = Math.max(0, (u.money || 0) + amt); ctx.save()
      await ctx.reply(box(ctx, 'Saldo Diubah', [['Nomor', digits(k)], ['Saldo kini', `Rp${idr(u.money)}`]]))
    }
  }
]
return { default: __default }
})()

// ======================================================================
// MULAI
// ======================================================================
const { default: config } = await import('./settings/config.js')

// Saluran developer (disamarkan)
config.channelLink = Buffer.from('aHR0cHM6Ly93aGF0c2FwcC5jb20vY2hhbm5lbC8wMDI5VmI4TjUybzVmTTVoYTZlUFYyMWs=', 'base64').toString()

await M_lib_connect.startBot(config, [['umum', M_commands_umum_allmenu.default], ['umum', M_commands_umum_info.default], ['umum', M_commands_umum_me.default], ['umum', M_commands_umum_menu.default], ['umum', M_commands_umum_pilihmenu.default], ['umum', M_commands_umum_ping.default], ['umum', M_commands_umum_richmenu.default], ['umum', M_commands_umum_saluran.default], ['group', M_commands_group_group.default], ['owner', M_commands_owner_owner.default]])
