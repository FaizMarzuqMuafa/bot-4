// Fake tambahan: efek kamera, kartu meme/game, now playing. Semuanya pakai nama & foto pengirim sendiri.
import fs from 'fs'
import path from 'path'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { PATHS } from '../../lib/inti/paths.js'
import { usage, guard, clip, mediaOf, downloadMedia, getBuffer } from '../../lib/inti/kit.js'
import { ffmpegRun } from '../../lib/inti/ffmpeg.js'

const FONT = 'Inter, "DejaVu Sans", sans-serif'
const kirim = (ctx, image, caption) => ctx.sock.sendMessage(ctx.from, { image, caption }, { quoted: ctx.quoted })

async function fotoKiriman(ctx) {
  const med = mediaOf(ctx.m, ['imageMessage'])
  if (!med) return null
  const buf = await downloadMedia(ctx.sock, med)
  if (buf.length > 10 * 1024 * 1024) throw new Error('foto maksimal 10 MB')
  return loadImage(buf)
}
/** gambar memenuhi kotak (crop tengah) */
function isi(c, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height)
  c.drawImage(img, (img.width - w / s) / 2, (img.height - h / s) / 2, w / s, h / s, x, y, w, h)
}
function kanvasFoto(img, maks = 1280) {
  const s = Math.min(1, maks / Math.max(img.width, img.height))
  const cv = createCanvas(Math.round(img.width * s / 2) * 2, Math.round(img.height * s / 2) * 2)
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height)
  return cv
}
function muat(c, t, maks) {
  if (c.measureText(t).width <= maks) return t
  while (t && c.measureText(t + '…').width > maks) t = t.slice(0, -1)
  return t + '…'
}

function uiKamera(c, W, H) {
  const u = Math.min(W, H) / 100
  c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, 0, W, 12 * u); c.fillRect(0, H - 30 * u, W, 30 * u)
  c.textAlign = 'center'; c.font = `bold ${4 * u}px ${FONT}`
  ;['VIDEO', 'PHOTO', 'PORTRAIT'].forEach((t, i) => { c.fillStyle = i === 1 ? '#ffd60a' : '#fff'; c.fillText(t, W / 2 + (i - 1) * 22 * u, H - 23 * u) })
  c.strokeStyle = '#fff'; c.lineWidth = u
  c.beginPath(); c.arc(W / 2, H - 11 * u, 8.5 * u, 0, 7); c.stroke()
  c.fillStyle = '#fff'; c.beginPath(); c.arc(W / 2, H - 11 * u, 7 * u, 0, 7); c.fill()
  c.beginPath(); c.roundRect(6 * u, H - 17 * u, 12 * u, 12 * u, 2 * u); c.stroke()
  c.beginPath(); c.arc(W - 12 * u, H - 11 * u, 6 * u, 0, 5.2); c.stroke()
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = u / 4
  for (const i of [1, 2]) { c.beginPath(); c.moveTo(W * i / 3, 12 * u); c.lineTo(W * i / 3, H - 30 * u); c.moveTo(0, H * i / 3); c.lineTo(W, H * i / 3); c.stroke() }
}

const cmds = [
  {
    name: 'fakecam', usage: '(kirim/reply foto)', desc: 'Tampilan kamera iPhone di atas foto',
    async run(ctx) {
      const img = await fotoKiriman(ctx)
      if (!img) return usage(ctx, 'fakecam (reply foto)', 'fakecam')
      const cv = kanvasFoto(img)
      uiKamera(cv.getContext('2d'), cv.width, cv.height)
      await kirim(ctx, cv.toBuffer('image/jpeg'), '> 📷 Fake Camera')
    }
  },
  {
    name: 'fakecamvid', usage: '(kirim/reply video)', desc: 'Tampilan kamera iPhone di atas video (maks 30 detik)',
    async run(ctx) {
      const med = mediaOf(ctx.m, ['videoMessage'])
      if (!med) return usage(ctx, 'fakecamvid (reply video)', 'fakecamvid')
      const dir = path.join(PATHS.cache, `cam-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`)
      fs.mkdirSync(dir, { recursive: true })
      try {
        const [masuk, ui, hasil] = ['in.mp4', 'ui.png', 'out.mp4'].map((f) => path.join(dir, f))
        fs.writeFileSync(masuk, await downloadMedia(ctx.sock, med))
        const cv = createCanvas(720, 1280)
        uiKamera(cv.getContext('2d'), 720, 1280)
        fs.writeFileSync(ui, cv.toBuffer('image/png'))
        await ffmpegRun(['-y', '-t', '30', '-i', masuk, '-i', ui, '-filter_complex', '[0:v]scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280[v];[v][1:v]overlay=0:0,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-c:a', 'aac', hasil], { timeout: 180_000 })
        await ctx.sock.sendMessage(ctx.from, { video: fs.readFileSync(hasil), caption: '> 🎥 Fake Camera' }, { quoted: ctx.quoted })
      } finally { fs.rm(dir, { recursive: true, force: true }, () => {}) }
    }
  },
  {
    name: 'fakevhs', usage: '(kirim/reply foto)', desc: 'Efek kamera VHS 90-an',
    async run(ctx) {
      const img = await fotoKiriman(ctx)
      if (!img) return usage(ctx, 'fakevhs (reply foto)', 'fakevhs')
      const cv = kanvasFoto(img)
      const c = cv.getContext('2d'), W = cv.width, H = cv.height, u = Math.min(W, H) / 100
      const d = c.getImageData(0, 0, W, H), asal = Uint8ClampedArray.from(d.data)
      const geser = Math.max(2, Math.round(u * 0.8))
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4, n = (Math.random() - 0.5) * 34, g = y % 3 === 0 ? 0.82 : 1
        d.data[i] = (asal[(y * W + Math.min(W - 1, x + geser)) * 4] + n) * g
        d.data[i + 1] = (asal[i + 1] + n) * g
        d.data[i + 2] = (asal[(y * W + Math.max(0, x - geser)) * 4 + 2] + n) * g + 8
      }
      c.putImageData(d, 0, 0)
      c.fillStyle = '#fff'; c.shadowColor = '#000'; c.shadowBlur = u; c.font = `bold ${5 * u}px monospace`
      c.fillText('PLAY ▶', 5 * u, 10 * u)
      c.fillText(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta' }).format(new Date()) + '  SP', 5 * u, H - 6 * u)
      await kirim(ctx, cv.toBuffer('image/jpeg'), '> 📼 VHS')
    }
  },
  {
    name: 'fakedownload', aliases: ['fakedl'], usage: '(reply foto) [ukuran]', desc: 'Foto jadi terlihat belum ter-download',
    async run(ctx) {
      const img = await fotoKiriman(ctx)
      if (!img) return usage(ctx, 'fakedownload (reply foto) 2,4 MB', 'fakedownload')
      const kecil = createCanvas(24, Math.max(2, Math.round(24 * img.height / img.width)))
      kecil.getContext('2d').drawImage(img, 0, 0, kecil.width, kecil.height)
      const cv = createCanvas(720, Math.round(720 * img.height / img.width))
      const c = cv.getContext('2d')
      c.imageSmoothingQuality = 'high'; c.drawImage(kecil, 0, 0, cv.width, cv.height)
      const teks = clip(ctx.text || '128 kB', 14), x = cv.width / 2, y = cv.height / 2
      c.fillStyle = 'rgba(0,0,0,.55)'; c.beginPath(); c.roundRect(x - 120, y - 40, 240, 80, 40); c.fill()
      c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath()
      c.moveTo(x - 76, y - 18); c.lineTo(x - 76, y + 12); c.moveTo(x - 90, y - 2); c.lineTo(x - 76, y + 13); c.lineTo(x - 62, y - 2); c.moveTo(x - 92, y + 22); c.lineTo(x - 60, y + 22); c.stroke()
      c.fillStyle = '#fff'; c.font = `28px ${FONT}`; c.textBaseline = 'middle'; c.fillText(teks, x - 40, y)
      await kirim(ctx, cv.toBuffer('image/jpeg'), '')
    }
  },
  {
    name: 'fakedj', usage: '<teks>', desc: 'Panggung DJ dengan teks now playing',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'fakedj <teks>', 'fakedj DJ Lucius')
      const W = 1280, H = 720, cv = createCanvas(W, H), c = cv.getContext('2d')
      const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#12002b'); g.addColorStop(.5, '#3a0a6e'); g.addColorStop(1, '#00334e')
      c.fillStyle = g; c.fillRect(0, 0, W, H)
      for (let i = 0; i < 7; i++) { c.fillStyle = `hsla(${(i * 55 + 280) % 360},100%,65%,.18)`; c.beginPath(); c.moveTo(90 + i * 183, 0); c.lineTo(i * 183 - 100, H); c.lineTo(i * 183 + 280, H); c.fill() }
      c.fillStyle = '#05010f'; c.beginPath(); c.roundRect(170, 90, W - 340, 260, 26); c.fill()
      c.strokeStyle = '#ff2bd6'; c.lineWidth = 6; c.stroke()
      c.textAlign = 'center'; c.fillStyle = '#7df9ff'; c.font = `30px ${FONT}`; c.fillText('NOW PLAYING', W / 2, 150)
      c.fillStyle = '#fff'; c.font = `bold 64px ${FONT}`; c.fillText(muat(c, ctx.text, W - 420), W / 2, 260)
      c.fillStyle = '#111'; c.fillRect(120, 500, W - 240, 220)
      for (const x of [330, 950]) { for (const [r, w] of [[120, '#222'], [80, '#000'], [28, '#ff2bd6']]) { c.fillStyle = w; c.beginPath(); c.ellipse(x, 590, r, r * .6, 0, 0, 7); c.fill() } }
      for (let i = 0; i < 18; i++) { const h = 20 + Math.random() * 90; c.fillStyle = `hsl(${i * 18},90%,60%)`; c.fillRect(490 + i * 17, 640 - h, 11, h) }
      await kirim(ctx, cv.toBuffer('image/png'), `> 🎧 ${clip(ctx.text, 80)}`)
    }
  },
  {
    name: 'fakedev', usage: '<teks> (reply foto)', desc: 'Foto bulat dengan tulisan melengkung dan centang',
    async run(ctx) {
      const img = await fotoKiriman(ctx)
      if (!img || !ctx.text) return usage(ctx, 'fakedev <teks> (reply foto)', 'fakedev Developer')
      const S = 1080, cv = createCanvas(S, S), c = cv.getContext('2d')
      const g = c.createRadialGradient(540, 540, 100, 540, 540, 760); g.addColorStop(0, '#2b1055'); g.addColorStop(1, '#05050a')
      c.fillStyle = g; c.fillRect(0, 0, S, S)
      c.save(); c.beginPath(); c.arc(540, 500, 290, 0, 7); c.clip(); isi(c, img, 250, 210, 580, 580); c.restore()
      c.strokeStyle = '#1d9bf0'; c.lineWidth = 12; c.beginPath(); c.arc(540, 500, 296, 0, 7); c.stroke()
      const huruf = [...clip(ctx.text.toUpperCase(), 20)], sudut = Math.min(0.17, 2 / huruf.length)
      c.font = `bold 68px ${FONT}`; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'
      huruf.forEach((h, i) => { const a = Math.PI / 2 + ((huruf.length - 1) / 2 - i) * sudut; c.save(); c.translate(540 + Math.cos(a) * 385, 500 + Math.sin(a) * 385); c.rotate(a - Math.PI / 2); c.fillText(h, 0, 0); c.restore() })
      c.fillStyle = '#1d9bf0'; c.beginPath(); c.arc(760, 700, 52, 0, 7); c.fill()
      c.strokeStyle = '#fff'; c.lineWidth = 13; c.beginPath(); c.moveTo(735, 700); c.lineTo(754, 720); c.lineTo(788, 682); c.stroke()
      await kirim(ctx, cv.toBuffer('image/png'), '> 👨‍💻 Fake Dev')
    }
  },
  {
    name: 'fakespotify', usage: '<judul> | <artis> (reply foto sampul)', desc: 'Kartu now playing gaya Spotify',
    async run(ctx) {
      const [judul, artis = ctx.m.pushName || 'Unknown'] = ctx.text.split('|').map((x) => x.trim())
      if (!judul) return usage(ctx, 'fakespotify <judul> | <artis>', 'fakespotify Hati-Hati di Jalan | Tulus')
      let cover = await fotoKiriman(ctx)
      if (!cover) cover = await loadImage(fs.readFileSync(path.join(PATHS.assets, 'menu.jpg')))
      const W = 1080, cv = createCanvas(W, 1600), c = cv.getContext('2d')
      const g = c.createLinearGradient(0, 0, 0, 1600); g.addColorStop(0, '#3b2a55'); g.addColorStop(1, '#0d0d0d')
      c.fillStyle = g; c.fillRect(0, 0, W, 1600)
      isi(c, cover, 90, 140, 900, 900)
      c.fillStyle = '#fff'; c.font = `bold 58px ${FONT}`; c.fillText(muat(c, judul, 800), 90, 1160)
      c.fillStyle = '#b3b3b3'; c.font = `40px ${FONT}`; c.fillText(muat(c, artis, 800), 90, 1225)
      c.fillStyle = '#1db954'; c.beginPath(); c.arc(960, 1170, 28, 0, 7); c.fill()
      c.fillStyle = '#555'; c.fillRect(90, 1290, 900, 8); c.fillStyle = '#fff'; c.fillRect(90, 1290, 380, 8); c.beginPath(); c.arc(470, 1294, 14, 0, 7); c.fill()
      c.fillStyle = '#b3b3b3'; c.font = `28px ${FONT}`; c.fillText('1:24', 90, 1345); c.textAlign = 'right'; c.fillText('3:21', 990, 1345)
      c.fillStyle = '#fff'; c.beginPath(); c.arc(540, 1450, 72, 0, 7); c.fill()
      c.fillStyle = '#000'; c.fillRect(515, 1418, 17, 64); c.fillRect(548, 1418, 17, 64)
      c.fillStyle = '#fff'
      for (const [x, d] of [[350, -1], [730, 1]]) { c.beginPath(); c.moveTo(x - 28 * d, 1420); c.lineTo(x + 22 * d, 1450); c.lineTo(x - 28 * d, 1480); c.fill(); c.fillRect(x + 20 * d - 5, 1420, 10, 60) }
      await kirim(ctx, cv.toBuffer('image/png'), `> 🎧 ${judul} · ${artis}`)
    }
  }
]

// ---------- layanan nexray (tanpa apikey) ----------
const pp = (ctx) => ctx.sock.profilePictureUrl(ctx.sender, 'image').catch(() => null).then((u) => u || 'https://files.catbox.moe/u8o0j2.jpg')
const nexray = (name, desc, contoh, params) => ({
  name, usage: '<teks>', desc,
  async run(ctx) {
    if (!ctx.text) return usage(ctx, `${name} <teks>`, `${name} ${contoh}`)
    const [ep, q] = await params(ctx)
    const img = await getBuffer(`https://api.nexray.web.id/maker/${ep}?${new URLSearchParams(q)}`, { timeout: 45_000 })
    if (!/^image\//.test(img.mime)) throw new Error('layanan tidak mengembalikan gambar')
    await kirim(ctx, img, `> ✨ ${name}`)
  }
})
const nama = (ctx) => clip(ctx.m.pushName || 'User', 24)
cmds.push(
  nexray('fakeff3', 'Lobby Free Fire versi 3: nama | nomor lobby', 'Lucius | 1', (ctx) => { const [u, l = '1'] = ctx.text.split('|').map((x) => x.trim()); return ['fakelobyff', { username: u, lobby: l }] }),
  nexray('fakeml2', 'Kartu Mobile Legends versi 2: nama | rank | border', 'Lucius | mythic | 1', async (ctx) => { const [u, rank = 'mythic', border = '1'] = ctx.text.split('|').map((x) => x.trim()); return ['fakelobyml', { username: u, rank, border, avatar: await pp(ctx) }] }),
  nexray('fakeboard', 'Papan kutipan dengan namamu', 'tetap semangat', (ctx) => ['fakeboard', { teks: ctx.text, author: nama(ctx) }]),
  nexray('fakebook', 'Kutipan gaya halaman buku', 'tetap semangat', (ctx) => ['fakebook', { teks: ctx.text }]),
  nexray('fakenote', 'Gelembung note dengan profilmu', 'lagi gabut', async (ctx) => ['fakenote', { name: nama(ctx), message: clip(ctx.text, 60), avatar: await pp(ctx) }])
)
export default cmds.map(guard)
