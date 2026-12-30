// Lucius MD - zammsdev | Canvas welcome & goodbye (tema katedral gelap)
import path from 'node:path'
import { PATHS } from '../inti/paths.js'

const W = 1280, H = 640
const TEMA = {
  welcome: { judul: ['Selamat', 'Datang'], latar: '#0d0306', cahaya: '#b3001b', garis: '#e8273f', teks: '#f6ece6', redup: '#c79a9c' },
  goodbye: { judul: ['Selamat', 'Tinggal'], latar: '#07070a', cahaya: '#4a4560', garis: '#8f89a6', teks: '#e4e2ea', redup: '#9d99ad' }
}

/** jendela lancip khas katedral */
function lengkung(g, x, y, w, h) {
  const bahu = y + w * 0.66
  g.beginPath()
  g.moveTo(x, y + h)
  g.lineTo(x, bahu)
  g.quadraticCurveTo(x, y + w * 0.2, x + w / 2, y)
  g.quadraticCurveTo(x + w, y + w * 0.2, x + w, bahu)
  g.lineTo(x + w, y + h)
  g.closePath()
}

/** kecilkan huruf sampai muat, kalau masih panjang dipotong */
function pas(g, teks, lebar, ukuran, font, min = 26) {
  let s = ukuran
  g.font = `${s}px ${font}`
  while (s > min && g.measureText(teks).width > lebar) g.font = `${(s -= 2)}px ${font}`
  const huruf = [...teks]
  if (g.measureText(teks).width <= lebar) return teks
  while (huruf.length && g.measureText(huruf.join('') + '…').width > lebar) huruf.pop()
  return huruf.join('') + '…'
}

export async function kartuWelcome({ jenis = 'welcome', nama, grup, jumlah, foto }) {
  const { createCanvas, loadImage, GlobalFonts } = await import('@napi-rs/canvas')
  const f = (n) => path.join(PATHS.assets, 'Fonts', n)
  GlobalFonts.registerFromPath(f('Lucius-Gothic.ttf'), 'LuciusGotik')
  GlobalFonts.registerFromPath(f('Inter-Bold.otf'), 'LuciusTebal')
  GlobalFonts.registerFromPath(f('Inter-Medium.otf'), 'LuciusBiasa')

  const t = TEMA[jenis] || TEMA.welcome
  const c = createCanvas(W, H), g = c.getContext('2d')
  g.fillStyle = t.latar; g.fillRect(0, 0, W, H)

  // cahaya dari balik jendela
  const sinar = g.createRadialGradient(270, 300, 40, 270, 300, 620)
  sinar.addColorStop(0, t.cahaya + 'cc'); sinar.addColorStop(1, t.cahaya + '00')
  g.fillStyle = sinar; g.fillRect(0, 0, W, H)

  // jendela mawar samar di kanan
  g.save(); g.translate(1150, 120); g.strokeStyle = t.garis; g.globalAlpha = 0.16; g.lineWidth = 2
  for (const r of [70, 190, 215]) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke() }
  for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.ellipse(0, -130, 34, 60, 0, 0, Math.PI * 2); g.stroke() }
  g.restore()

  // foto di dalam jendela
  const x = 90, y = 50, w = 360, h = 540
  g.save(); lengkung(g, x, y, w, h); g.clip()
  let img = null
  if (foto) try { img = await loadImage(foto) } catch {}
  if (img) {
    const s = Math.max(w / img.width, h / img.height)
    g.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s)
    if (jenis === 'goodbye') { g.globalCompositeOperation = 'saturation'; g.fillStyle = '#000'; g.fillRect(x, y, w, h); g.globalCompositeOperation = 'source-over' }
  } else {
    g.fillStyle = '#16090d'; g.fillRect(x, y, w, h)
    g.fillStyle = t.garis; g.globalAlpha = 0.55
    g.beginPath(); g.arc(x + w / 2, y + 250, 78, 0, Math.PI * 2); g.fill()
    g.beginPath(); g.ellipse(x + w / 2, y + 500, 140, 150, 0, Math.PI, Math.PI * 2); g.fill()
    g.globalAlpha = 1
  }
  const gelap = g.createLinearGradient(0, y + h - 220, 0, y + h)
  gelap.addColorStop(0, t.latar + '00'); gelap.addColorStop(1, t.latar + 'ee')
  g.fillStyle = gelap; g.fillRect(x, y, w, h)
  g.restore()

  // bingkai batu ganda
  g.strokeStyle = t.garis
  g.lineWidth = 5; lengkung(g, x, y, w, h); g.stroke()
  g.lineWidth = 1.5; lengkung(g, x - 18, y - 22, w + 36, h + 40); g.stroke()

  // teks
  const tx = 530, lebar = W - tx - 60
  g.textBaseline = 'alphabetic'; g.fillStyle = t.teks
  g.font = '108px LuciusGotik'
  g.fillText(t.judul[0], tx, 160)
  g.fillText(t.judul[1], tx, 270)

  g.fillStyle = t.garis; g.fillRect(tx, 312, 120, 4)

  g.fillStyle = t.teks
  g.fillText(pas(g, String(nama || 'member'), lebar, 62, 'LuciusTebal, sans-serif', 34), tx, 400)
  g.fillStyle = t.redup; g.font = '30px LuciusBiasa'
  g.fillText(jenis === 'goodbye' ? 'meninggalkan' : 'bergabung di', tx, 462)
  g.fillStyle = t.teks
  g.fillText(pas(g, String(grup || 'grup'), lebar, 40, 'LuciusTebal, sans-serif'), tx, 512)

  g.fillStyle = t.redup; g.font = '26px LuciusBiasa'
  if (jumlah) g.fillText(jenis === 'goodbye' ? `Tersisa ${jumlah} anggota` : `Anggota ke-${jumlah}`, tx, 580)
  g.font = '40px LuciusGotik'; g.textAlign = 'right'
  g.fillText('Lucius', W - 60, 584)
  return c.toBuffer('image/png')
}
