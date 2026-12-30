// Thumbnail canvas menu komik: rak sampul (daftar), poster detail, kartu chapter. Tanpa canvas -> null (bot tetap jalan pakai gambar bawaan).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { safeFetch } from '../Core/Jaringan/safefetch.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
let C = null;
async function muat() {
  if (C !== null) return C;
  try {
    C = await import('@napi-rs/canvas');
    const cari = [[path.resolve(DIR, '../../Assets/Fonts/DejaVuSansMono.ttf'), 'KomikCadangan'], ['/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf', 'KomikBold'], ['/usr/share/fonts/truetype/google-fonts/Poppins-Regular.ttf', 'KomikReg']];
    for (const [f, n] of cari) if (fs.existsSync(f)) { try { C.GlobalFonts.registerFromPath(f, n); } catch { /* pakai font sistem */ } }
  } catch (e) { console.log('[KOMIK] canvas tidak tersedia:', e?.message || e); C = false; }
  return C;
}
const huruf = (size, tebal = true) => `${tebal ? 'bold ' : ''}${size}px ${tebal ? 'KomikBold' : 'KomikReg'}, "DejaVu Sans", "Noto Sans CJK SC", KomikCadangan, sans-serif`;
const WARNA = { MANGA: '#ff4d6d', MANHWA: '#3a86ff', MANHUA: '#ffb703' };

/** Unduh gambar dari CDN. null bila gagal. */
export async function ambilGambar(url, max = 4 * 1048576) {
  if (!url) return null;
  try {
    const r = await safeFetch(url, { timeout: 15_000, maxBytes: max, headers: { referer: 'https://new.hatsu.to/' } });
    return r.status === 200 && r.buffer?.length ? r.buffer : null;
  } catch { return null; }
}
const gambar = async (url) => {
  const b = await ambilGambar(url);
  return b ? C.loadImage(b).catch(() => null) : null;
};

function kotak(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
/** Gambar memenuhi kotak (crop tengah) bersudut bulat. */
function isiGambar(g, img, x, y, w, h, r) {
  g.save(); kotak(g, x, y, w, h, r); g.clip();
  if (img) {
    const s = Math.max(w / img.width, h / img.height), sw = w / s, sh = h / s;
    g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  } else {
    g.fillStyle = '#262a3d'; g.fillRect(x, y, w, h);
    g.fillStyle = '#6b7194'; g.font = huruf(Math.round(w / 8)); g.textAlign = 'center'; g.fillText('NO COVER', x + w / 2, y + h / 2); g.textAlign = 'left';
  }
  g.restore();
}
/** Bungkus teks maksimal `baris` baris; kembalikan y berikutnya. */
function bungkus(g, teks, x, y, lebar, tinggi, baris) {
  const kata = String(teks || '').split(/\s+/).filter(Boolean), hasil = [];
  let kini = '';
  for (const k of kata) {
    const coba = kini ? `${kini} ${k}` : k;
    if (g.measureText(coba).width <= lebar || !kini) kini = coba; else { hasil.push(kini); kini = k; }
  }
  if (kini) hasil.push(kini);
  const tampil = hasil.slice(0, baris);
  tampil.forEach((t, i) => {
    let s = t;
    const terpotong = i === baris - 1 && hasil.length > baris;
    if (terpotong || g.measureText(s).width > lebar) { while (s.length > 1 && g.measureText(`${s}…`).width > lebar) s = s.slice(0, -1); s += '…'; }
    g.fillText(s, x, y + i * tinggi);
  });
  return y + tampil.length * tinggi;
}
function chip(g, teks, x, y, warna, size = 24) {
  g.font = huruf(size);
  const w = g.measureText(teks).width + size;
  g.fillStyle = warna; kotak(g, x, y, w, size * 1.7, size); g.fill();
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(teks, x + size / 2, y + size * 0.88); g.textBaseline = 'alphabetic';
  return w;
}
function latar(g, w, h) {
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#171a2e'); bg.addColorStop(0.55, '#10121f'); bg.addColorStop(1, '#2a1233');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
}
/** Latar buram dari sampul (kecilkan lalu besarkan) + gelap. */
function latarSampul(g, img, w, h) {
  latar(g, w, h);
  if (!img) return;
  const kecil = C.createCanvas(48, Math.max(1, Math.round((48 * h) / w)));
  isiGambar(kecil.getContext('2d'), img, 0, 0, kecil.width, kecil.height, 0);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(kecil, 0, 0, w, h);
  g.fillStyle = 'rgba(10,11,20,0.76)'; g.fillRect(0, 0, w, h);
}
const jpeg = (c) => c.encode('jpeg', 86);

/** Rak sampul bernomor untuk daftar komik. */
export async function rakKomik(items, { judul = 'Daftar Komik', sub = '' } = {}) {
  if (!(await muat()) || !items.length) return null;
  try {
    const kol = Math.min(5, Math.max(3, items.length)), tw = 224, th = 312, gap = 24, pad = 32, atas = 160, bawah = 104;
    const baris = Math.ceil(items.length / kol), W = pad * 2 + kol * tw + (kol - 1) * gap, H = atas + baris * (th + bawah) + pad;
    const c = C.createCanvas(W, H), g = c.getContext('2d');
    latar(g, W, H);
    g.fillStyle = '#ff4d6d'; kotak(g, pad, 34, 10, 92, 5); g.fill();
    g.fillStyle = '#ff8fa3'; g.font = huruf(24); g.fillText('LUCIUS KOMIK', pad + 28, 56);
    g.fillStyle = '#fff'; g.font = huruf(42); bungkus(g, judul, pad + 28, 100, W - pad * 2 - 28, 46, 1);
    g.fillStyle = '#aab0d0'; g.font = huruf(22, false); bungkus(g, sub, pad + 28, 130, W - pad * 2 - 28, 26, 1);
    let timer;
    const imgs = await Promise.race([Promise.all(items.map((m) => gambar(m.cover))), new Promise((r) => { timer = setTimeout(() => r([]), 25_000); })]);
    clearTimeout(timer);
    items.forEach((m, i) => {
      const x = pad + (i % kol) * (tw + gap), y = atas + Math.floor(i / kol) * (th + bawah);
      isiGambar(g, imgs[i], x, y, tw, th, 18);
      g.fillStyle = '#ff4d6d'; kotak(g, x + 10, y + 10, 52, 44, 14); g.fill();
      g.fillStyle = '#fff'; g.font = huruf(24); g.textAlign = 'center'; g.fillText(String(i + 1), x + 36, y + 41); g.textAlign = 'left';
      if (m.type) chip(g, m.type, x + 10, y + th - 40, WARNA[m.type] || '#6c63ff', 17);
      g.fillStyle = '#fff'; g.font = huruf(20); bungkus(g, m.title, x, y + th + 28, tw, 25, 2);
      if (m.score) { g.fillStyle = '#ffd166'; g.font = huruf(18); g.fillText(`★ ${m.score}`, x, y + th + 76); }
    });
    return jpeg(c);
  } catch (e) { console.log('[KOMIK] rak gagal:', e?.message || e); return null; }
}

/** Poster detail komik. */
export async function posterDetail(d) {
  if (!(await muat())) return null;
  try {
    const W = 1280, H = 720, c = C.createCanvas(W, H), g = c.getContext('2d');
    const img = await gambar(d.cover);
    latarSampul(g, img, W, H);
    isiGambar(g, img, 56, 60, 420, 600, 28);
    const x = 524, lebar = W - x - 48;
    g.fillStyle = '#ff8fa3'; g.font = huruf(26); g.fillText('LUCIUS KOMIK', x, 90);
    g.fillStyle = '#fff'; g.font = huruf(52);
    let y = bungkus(g, d.title, x, 154, lebar, 62, 2) - 14;
    let cx = x;
    for (const [t, w] of [[d.type, WARNA[d.type] || '#6c63ff'], [d.status, '#2a9d8f'], [d.score ? `★ ${d.score}` : '', '#b5651d']]) if (t) cx += chip(g, t, cx, y, w) + 12;
    y += 92;
    g.fillStyle = '#e8eaff'; g.font = huruf(26);
    g.fillText(`${d.chaptersCount || d.chapters?.length || 0} chapter${d.views ? `  •  ${Number(d.views).toLocaleString('id-ID')} dilihat` : ''}`, x, y);
    y += 42; g.fillStyle = '#c4b5fd'; g.font = huruf(22, false);
    y = bungkus(g, (d.genres || []).slice(0, 8).map((n) => n.name).join('  •  '), x, y, lebar, 30, 2) + 22;
    g.fillStyle = '#c9cce3'; g.font = huruf(23, false);
    bungkus(g, d.synopsis || 'Sinopsis belum tersedia.', x, y, lebar, 34, Math.max(1, Math.floor((650 - y) / 34) + 1));
    return jpeg(c);
  } catch (e) { console.log('[KOMIK] poster gagal:', e?.message || e); return null; }
}

/** Kartu satu chapter. */
export async function kartuChapter({ cover, title, number, pages, type }) {
  if (!(await muat())) return null;
  try {
    const W = 1280, H = 560, c = C.createCanvas(W, H), g = c.getContext('2d');
    const img = await gambar(cover);
    latarSampul(g, img, W, H);
    isiGambar(g, img, 60, 50, 320, 460, 24);
    const x = 436, lebar = W - x - 56;
    g.fillStyle = '#ff8fa3'; g.font = huruf(26); g.fillText('SIAP DIBACA', x, 108);
    g.fillStyle = '#fff'; g.font = huruf(44);
    const y = bungkus(g, title, x, 170, lebar, 56, 2);
    g.fillStyle = '#ffd166'; g.font = huruf(92); bungkus(g, `Chapter ${number}`, x, y + 80, lebar, 100, 1);
    let cx = x;
    for (const [t, w] of [[`${pages} halaman`, '#6c63ff'], [type, WARNA[type] || '#2a9d8f']]) if (t) cx += chip(g, t, cx, y + 126, w) + 12;
    return jpeg(c);
  } catch (e) { console.log('[KOMIK] kartu chapter gagal:', e?.message || e); return null; }
}
