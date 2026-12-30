// Kartu anggota Lucius MD: hitam elegan, bingkai ganda, bar XP
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../assets/fonts')

export async function kartuDaftar({ foto, nama, umur, jk, nomor, waktu, status = 'AKTIF', stat = [] }) {
  const { createCanvas, loadImage, GlobalFonts } = await import('@napi-rs/canvas')
  GlobalFonts.registerFromPath(path.join(dir, 'Inter-Bold.otf'), 'LB')
  GlobalFonts.registerFromPath(path.join(dir, 'Inter-Medium.otf'), 'LM')
  const tinggi = stat.length ? 800 : 540
  const c = createCanvas(1200, tinggi)
  const g = c.getContext('2d')
  const PUTIH = '#f4f1ea', ABU = '#8d8a85', EMAS = '#cdb27a', PANEL = '#17161a'
  const tulis = (t, x, y, px, warna = PUTIH, font = 'LB', maks, rata = 'left') => { g.fillStyle = warna; g.font = `${px}px ${font}`; g.textAlign = rata; g.fillText(String(t), x, y, maks); g.textAlign = 'left' }
  const kotak = (x, y, w, h, isi, garis, r = 18) => {
    g.beginPath(); g.roundRect(x, y, w, h, r)
    if (isi) { g.fillStyle = isi; g.fill() }
    if (garis) { g.strokeStyle = garis; g.lineWidth = 2; g.stroke() }
  }
  const mahkota = (x, y, s) => {
    g.fillStyle = EMAS; g.beginPath()
    ;[[0, 30], [0, 6], [13, 18], [24, 0], [35, 18], [48, 6], [48, 30]].forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * s, y + b * s))
    g.closePath(); g.fill(); g.fillRect(x, y + 34 * s, 48 * s, 5 * s)
  }

  const latar = g.createLinearGradient(0, 0, 1200, tinggi)
  latar.addColorStop(0, '#1d1b21'); latar.addColorStop(1, '#09090b')
  g.fillStyle = latar; g.fillRect(0, 0, 1200, tinggi)
  kotak(18, 18, 1164, tinggi - 36, null, EMAS, 26)
  kotak(30, 30, 1140, tinggi - 60, null, '#4a4234', 18)

  mahkota(64, 62, 1.1)
  tulis('LUCIUS MD', 134, 99, 44)
  tulis(nomor ? `ANGGOTA  #${String(nomor).padStart(4, '0')}` : 'KARTU ANGGOTA', 1136, 96, 24, ABU, 'LM', 400, 'right')
  g.fillStyle = '#4a4234'; g.fillRect(64, 130, 1072, 2)

  if (foto) {
    const img = await loadImage(foto)
    const s = Math.min(img.width, img.height)
    g.save(); g.beginPath(); g.arc(214, 312, 142, 0, Math.PI * 2); g.clip()
    g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 72, 170, 284, 284)
    g.restore()
  }
  g.strokeStyle = EMAS; g.lineWidth = 4; g.beginPath(); g.arc(214, 312, 148, 0, Math.PI * 2); g.stroke()

  tulis(nama, 410, 224, 62, PUTIH, 'LB', 720)
  g.font = '22px LB'
  const lebar = g.measureText(status).width + 44
  kotak(410, 248, lebar, 44, EMAS, null, 22)
  tulis(status, 432, 278, 22, '#111')
  const tgl = new Date(waktu).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'long', year: 'numeric' })
  ;[['UMUR', umur ? `${umur} tahun` : '-', 410], ['KELAMIN', jk === 'L' ? 'Laki-laki' : jk === 'P' ? 'Perempuan' : '-', 620], ['TERDAFTAR', tgl, 850]].forEach(([k, v, x]) => {
    tulis(k, x, 345, 18, ABU, 'LM'); tulis(v, x, 382, 28, PUTIH, 'LB', x === 850 ? 280 : 200)
  })

  const isi = Object.fromEntries(stat)
  const xp = String(isi.XP || '').match(/^(\d+)\/(\d+)$/)
  if (xp) {
    const p = Math.min(1, xp[1] / xp[2])
    tulis(`LEVEL ${isi.LEVEL}`, 410, 428, 22)
    tulis(`${isi.XP} XP`, 1136, 428, 20, ABU, 'LM', 300, 'right')
    kotak(410, 442, 726, 16, '#2a282e', null, 8)
    if (p > 0) kotak(410, 442, Math.max(16, 726 * p), 16, EMAS, null, 8)
  } else tulis('Bot Asisten Pribadi · zammsdev', 410, 450, 22, ABU, 'LM')

  stat.filter(([k]) => !xp || (k !== 'XP' && k !== 'LEVEL')).forEach(([k, v], i) => {
    const x = 64 + (i % 2) * 542, y = 500 + Math.floor(i / 2) * 118
    kotak(x, y, 530, 102, PANEL, '#34312d')
    tulis(k, x + 26, y + 37, 18, ABU, 'LM')
    tulis(v, x + 26, y + 80, 34, PUTIH, 'LB', 480)
  })
  return c.toBuffer('image/png')
}
