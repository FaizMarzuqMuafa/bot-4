// Menu Fake (porting dari Mora): lobby FF & ML, chat iPhone, quote TikTok, gambar kode, tulisan tangan
import fs from 'fs'
import path from 'path'
import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas'
import { PATHS } from '../../lib/inti/paths.js'
import { usage, guard, clip, pick, unwrap, quotedOf, mediaOf, downloadMedia } from '../../lib/inti/kit.js'
import { kartu, daftar, perintah } from '../../lib/pesan/tombol.js'
import { digits } from '../../lib/inti/utils.js'
import { paket, require } from '../../lib/fitur/fake/paket.js'
import { letterAvatar } from '../../lib/fitur/fake/huruf.js'
import * as kode from '../../lib/fitur/fake/kode.js'
import * as iqc from '../../lib/fitur/fake/iqc.js'
import * as ttqc from '../../lib/fitur/fake/ttqc.js'

const isiPesan = (msg) => msg?.conversation || msg?.extendedTextMessage?.text || msg?.imageMessage?.caption || msg?.videoMessage?.caption || ''
const teksReply = (ctx) => String(isiPesan(quotedOf(ctx.m)?.message)).trim()
/** Teks asli setelah nama perintah (baris baru tidak hilang, penting untuk fakecode & nulis) */
function teksAsli(ctx) {
  const mentah = String(isiPesan(unwrap(ctx.m.message)))
  return ctx.args.length && mentah ? mentah.replace(/^\S+\s*/, '').trim() : ctx.text.trim()
}
const kirim = (ctx, image, caption) => ctx.sock.sendMessage(ctx.from, { image, caption }, { quoted: ctx.quoted })
const sementara = () => path.join(PATHS.cache, 'fake', `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
const baris = (title, cmd, description = '') => ({ header: '', title, description, id: `cmd:${cmd}` })
const menuFake = () => daftar('🎭 Menu Fake', [
  baris('🔫 Fake FF Solo', 'fakeff'), baris('🔫 Fake FF Duo', 'fakeff2'), baris('🔫 Fake FF Squad 4', 'fakeff4'), baris('🔫 Fake FF Squad 5', 'fakeff5'),
  baris('⚔️ Fake Lobby ML', 'fakeml'), baris('💬 Fake Chat iPhone', 'fakeiqc'), baris('🎵 Quote TikTok', 'fakettqc'),
  baris('🖥️ Gambar Kode', 'fakecode'), baris('📖 Fake Nulis', 'fakenulis'),
  ...['fakeff3', 'fakeml2', 'fakeboard', 'fakebook', 'fakenote', 'fakecam', 'fakecamvid', 'fakevhs', 'fakedownload', 'fakedj', 'fakedev', 'fakespotify'].map((c) => baris(c, c))
])

// ---------- Free Fire ----------
const FF = {
  fakeff: { label: 'Solo', lobbies: 30, slots: 1, fn: 'generateFF', pas: true, contoh: 'Mas Amba' },
  fakeff2: { label: 'Duo', lobbies: 37, slots: 2, fn: 'generateDuo', pas: true, contoh: 'Mas Amba | Ryan Gosling' },
  fakeff4: { label: 'Squad 4', lobbies: 17, slots: 4, fn: 'generateSquad4', contoh: 'Amba | Gatot | Rusdi | Fuad' },
  fakeff5: { label: 'Squad 5', lobbies: 24, slots: 5, fn: 'generateSquad5', contoh: 'Amba | Gatot | Leader | Rusdi | Fuad' }
}
const ff = ([cmd, m]) => ({
  name: cmd, usage: '<nama> [#lobby]', desc: `Fake lobby Free Fire ${m.label} (lobby 1-${m.lobbies})`,
  async run(ctx) {
    let text = ctx.text.trim() || teksReply(ctx)
    const bantuan = () => usage(ctx, `${cmd} ${m.contoh} #lobby (1-${m.lobbies}, boleh kosong)`, `${cmd} ${m.contoh} #3`)
    let lobby = null
    const mt = text.match(/\s*#\s*(\d{1,3})\s*$/)
    if (mt) { lobby = Number(mt[1]); text = text.slice(0, mt.index).trim() }
    if (!text) return bantuan()
    if (lobby !== null && (lobby < 1 || lobby > m.lobbies)) return ctx.fail(`♛ Lobby ${m.label} hanya 1-${m.lobbies}.`)
    const nama = m.slots === 1 ? [text] : text.split('|').map((s) => s.trim()).filter(Boolean)
    if (!nama.length || nama.length > m.slots || (m.pas && nama.length !== m.slots)) return bantuan()
    if (nama.some((n) => n.length > 20)) return ctx.fail('♛ Nama maksimal 20 karakter.')
    const lib = await paket(ctx, 'fake-ff-v2')
    if (!lib) return ctx.fail('♛ Paket fake-ff-v2 gagal dimuat. Cek log panel lalu restart bot.')
    const outputDir = sementara()
    try {
      fs.mkdirSync(outputDir, { recursive: true })
      const opt = { lobby, outputDir }
      if (m.slots === 1) opt.username = nama[0]
      else opt.usernames = Array.from({ length: m.slots }, (_, i) => nama[i] ?? '')
      const hasil = await lib[m.fn](opt)
      await kartu(ctx, [`♛ Fake Free Fire ♛`, `⛧ Mode · ${m.label}`, `⛧ Nama · ${nama.join(', ')}`, `⛧ Lobby · ${hasil.lobby}/${m.lobbies}`].join('\n'),
        [perintah('🎲 Lobby Acak Lagi', `${cmd} ${nama.join(' | ')}`), menuFake()], { image: fs.readFileSync(hasil.result) })
    } finally { fs.rm(outputDir, { recursive: true, force: true }, () => {}) }
  }
})

// ---------- Mobile Legends ----------
const RANKS = { epic: 'Epic', glory: 'Glory', gm: 'Grandmaster', honor: 'Honor', imo: 'Immortal', legend: 'Legend', mawi: 'Mawi' }
const ALIAS = { grandmaster: 'gm', immortal: 'imo', mythic: 'mawi', mythicglory: 'mawi', mythicalglory: 'mawi', mythicalhonor: 'honor', mythichonor: 'honor' }

async function avatarML(ctx, username) {
  try {
    const med = mediaOf(ctx.m, ['imageMessage'])
    if (med) {
      const buf = await downloadMedia(ctx.sock, med)
      if (buf?.length && buf.length < 10 * 1024 * 1024) return [`data:${med.node.mimetype || 'image/jpeg'};base64,${buf.toString('base64')}`, 'dari gambar']
    }
  } catch {}
  try {
    const url = await ctx.sock.profilePictureUrl(quotedOf(ctx.m)?.participant || ctx.sender, 'image')
    if (url) return [url, 'foto profil']
  } catch {}
  return [letterAvatar(require, username), 'huruf depan']
}

const fakeml = {
  name: 'fakeml', aliases: ['fakemlbb', 'mllobby'], usage: '<nama> | [rank] | [border]', desc: 'Fake lobby Mobile Legends (nama, rank, border, avatar)',
  async run(ctx) {
    const [mentah = '', r = '', b = ''] = ctx.text.split('|').map((s) => s.trim())
    const username = mentah.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim()
    if (!username) return usage(ctx, `fakeml <nama> | [${Object.keys(RANKS).join('/')}] | [border 0-16]`, 'fakeml Lucius | imo | 11')
    if (username.length > 15) return ctx.fail('♛ Nama maksimal 15 karakter.')
    const rk = r.toLowerCase().replace(/\s+/g, '')
    const rank = rk ? (RANKS[rk] ? rk : ALIAS[rk]) : 'imo'
    if (!rank) return ctx.fail(`♛ Rank tidak ada. Pilih: ${Object.keys(RANKS).join(', ')}`)
    const border = b === '' ? 0 : Number(b)
    if (!Number.isInteger(border) || border < 0 || border > 16) return ctx.fail('♛ Border hanya 0-16.')
    const lib = await paket(ctx, 'fake-ml')
    if (!lib) return ctx.fail('♛ Paket fake-ml gagal dimuat. Cek log panel lalu restart bot.')
    const outputDir = sementara()
    try {
      fs.mkdirSync(outputDir, { recursive: true })
      const [avatar, sumber] = await avatarML(ctx, username)
      const hasil = await lib({ avatar, username, rank, border, outputDir })
      await kartu(ctx, [`♛ Fake Mobile Legends ♛`, `⛧ Nama · ${username}`, `⛧ Rank · ${RANKS[rank]}`, `⛧ Border · ${border || 'garis emas'}`, `⛧ Avatar · ${sumber}`].join('\n'),
        [daftar('🏅 Ganti Rank', Object.entries(RANKS).map(([k, v]) => baris(v, `fakeml ${username} | ${k} | ${border}`))),
          perintah('🎲 Border Acak', `fakeml ${username} | ${rank} | ${pick([...Array(17).keys()])}`), menuFake()], { image: fs.readFileSync(hasil.result) })
    } finally { fs.rm(outputDir, { recursive: true, force: true }, () => {}) }
  }
}

// ---------- chat, quote, kode, nulis ----------
let fontNulis = false
const cmds = [
  {
    name: 'fake', aliases: ['menufake'], desc: 'Menu fake bertombol',
    async run(ctx) {
      const p = ctx.prefix
      await kartu(ctx, ['♛ Menu Fake ♛', '', `⛧ ${p}fakeff · ${p}fakeff2 · ${p}fakeff4 · ${p}fakeff5`, `⛧ ${p}fakeml <nama>`, `⛧ ${p}fakeiqc <teks>`, `⛧ ${p}fakettqc <teks>`, `⛧ ${p}fakecode <kode>`, `⛧ ${p}fakenulis <teks>`, `⛧ ${p}fakeff3 · ${p}fakeml2 <nama>`, `⛧ ${p}fakeboard · ${p}fakebook · ${p}fakenote <teks>`, `⛧ ${p}fakecam · ${p}fakevhs · ${p}fakedownload (reply foto)`, `⛧ ${p}fakecamvid (reply video)`, `⛧ ${p}fakedj <teks> · ${p}fakedev <teks>`, `⛧ ${p}fakespotify <judul> | <artis>`].join('\n'), [menuFake()])
    }
  },
  ...Object.entries(FF).map(ff),
  fakeml,
  {
    name: 'fakecode', aliases: ['carbon', 'carbonify', 'carboncode'], usage: '<kode>', desc: 'Ubah kode jadi gambar ala Carbon',
    async run(ctx) {
      const text = teksAsli(ctx) || teksReply(ctx)
      if (!text) return usage(ctx, 'fakecode <kode> (atau reply)', 'fakecode console.log("Halo")')
      let buf
      try { buf = await kode.viaCarbon(text) } catch { buf = kode.viaCanvas(text) }
      await kirim(ctx, buf, '> 🖥️ Carbon Code')
    }
  },
  {
    name: 'fakeiqc', aliases: ['iqc', 'qc2'], usage: '<teks>', desc: 'Fake chat gaya iPhone',
    async run(ctx) {
      const text = teksAsli(ctx) || teksReply(ctx)
      if (!text) return usage(ctx, 'fakeiqc <teks> (atau reply)', 'fakeiqc teks kamu')
      let buf
      try { buf = await iqc.viaApi(text) } catch { buf = iqc.viaCanvas(text) }
      await kirim(ctx, buf, '> 💬 iOS Quote')
    }
  },
  {
    name: 'fakettqc', aliases: ['ttqc', 'tiktokquote', 'ttq'], usage: '<teks>', desc: 'Quote chat ala TikTok',
    async run(ctx) {
      const ketik = teksAsli(ctx)
      const text = ketik || teksReply(ctx)
      if (!text) return usage(ctx, 'fakettqc <teks> (atau reply)', 'fakettqc Hallo Dunia')
      // nama & foto orang lain hanya dipakai untuk pesan asli miliknya; teks ketikan memakai profil pengirim perintah
      const asli = !ketik && quotedOf(ctx.m)?.participant
      const jid = asli || ctx.sender
      const nama = asli ? ctx.db.users[asli]?.name || digits(asli) : ctx.m.pushName || 'User'
      let pp
      try {
        const url = await ctx.sock.profilePictureUrl(jid, 'image')
        const res = url && await fetch(url, { signal: AbortSignal.timeout(15000) })
        if (res?.ok) pp = Buffer.from(await res.arrayBuffer())
      } catch {}
      await kirim(ctx, await ttqc.render(nama, clip(text, 500), pp || ttqc.DEFAULT_AVATAR), '> 💬 TikTok Quote')
    }
  },
  {
    name: 'fakenulis', aliases: ['nulis', 'write'], usage: '<teks maks 500 huruf>', desc: 'Tulisan tangan di kertas',
    async run(ctx) {
      const text = teksAsli(ctx) || teksReply(ctx)
      if (!text) return usage(ctx, 'fakenulis <teks>', 'fakenulis Aku cinta kamu selamanya')
      if (text.length > 500) return ctx.fail('♛ Maksimal 500 karakter.')
      const aset = path.join(PATHS.assets, 'fake')
      if (!fontNulis) { try { GlobalFonts.registerFromPath(path.join(aset, 'Zahraaa.ttf'), 'Zahraaa') } catch {} fontNulis = true }
      const img = await loadImage(fs.readFileSync(path.join(aset, 'magernulis1.jpg')))
      const cv = createCanvas(img.width, img.height)
      const c = cv.getContext('2d')
      c.drawImage(img, 0, 0)
      const tgl = (o) => new Intl.DateTimeFormat('id-ID', { ...o, timeZone: 'Asia/Jakarta' }).format(new Date())
      c.fillStyle = '#1a1a2e'
      c.font = '20px Zahraaa, Arial'; c.fillText(tgl({ weekday: 'long' }), 806, 78)
      c.font = '18px Zahraaa, Arial'; c.fillText(tgl({ day: '2-digit', month: '2-digit', year: 'numeric' }), 806, 102)
      c.font = '20px Zahraaa, Arial'
      const lines = []
      for (const para of text.split('\n')) {
        let cur = ''
        for (const w of para.split(' ')) {
          const t = cur ? `${cur} ${w}` : w
          if (c.measureText(t).width > 600 && cur) { lines.push(cur); cur = w } else cur = t
        }
        lines.push(cur)
      }
      lines.forEach((l, i) => c.fillText(l, 344, 142 + i * 28))
      await kirim(ctx, cv.toBuffer('image/jpeg'), '> Hati-hati ketahuan! 📖')
    }
  }
]
export default cmds.map(guard)
