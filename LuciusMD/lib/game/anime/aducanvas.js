/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Foto kolase hasil Adu Anime: tim vs tim, "VS" di tengah, hanya TOTAL combat (tanpa combat per karakter).
// return Buffer JPEG, atau null bila @napi-rs/canvas tidak tersedia (pemanggil mengirim teks saja).
import fs from 'fs';
import { getCanvas } from './shim.js';

const COLORS = ['#3b82f6', '#ef4444', '#22c55e', '#a855f7', '#f59e0b', '#06b6d4'];
const GOLD = '#facc15', GAP = 10;
const font = (px) => `${px}px MoraBold, sans-serif`;

/** Buang emoji / huruf hias yang tidak ada di font (supaya tidak jadi kotak-kotak). */
export const plainName = (s, fallback) => String(s ?? '').normalize('NFKC').replace(/[^\p{Script=Latin}\p{N} .,'’\-_()!?&:]/gu, '').replace(/\s+/g, ' ').trim() || fallback;

async function fetchImage(cv, url) {
  if (!url) return null;
  try {
    if (!/^https?:\/\//i.test(String(url))) return await cv.loadImage(fs.readFileSync(url));   // foto buatan owner (file lokal)
    const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(12_000) });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length > 8 * 1024 * 1024 ? null : await cv.loadImage(buf);
  } catch { return null; }
}

function text(g, s, x, y, px, maxW, color = '#fff') {
  g.font = font(px);
  while (px > 14 && g.measureText(s).width > maxW) g.font = font(--px);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = Math.max(3, px / 8); g.strokeStyle = 'rgba(0,0,0,.85)';
  g.strokeText(s, x, y, maxW); g.fillStyle = color; g.fillText(s, x, y, maxW);
}

function tile(g, c, img, x, y, w, h) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = '#1f2937'; g.fillRect(x, y, w, h);
  if (img) {   // isi penuh; potongan condong ke atas supaya wajah tidak terpotong
    const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k;
    g.drawImage(img, (img.width - sw) / 2, (img.height - sh) * 0.15, sw, sh, x, y, w, h);
  }
  const shade = g.createLinearGradient(0, y + h - 80, 0, y + h);
  shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.9)');
  g.fillStyle = shade; g.fillRect(x, y + h - 80, w, 80);
  text(g, c.name, x + w / 2, y + h - 24, 28, w - 16);
  text(g, c.tier, x + 30, y + 28, 30, 50, GOLD);
  g.restore();
}

/** Kolase satu tim di kotak w x h. Baris terakhir yang tidak penuh ditaruh di tengah (foto tidak dilebarkan, supaya wajah tidak terpotong). */
function collage(g, list, x, y, w, h, cols) {
  if (!list.length) { text(g, 'Tidak punya karakter', x + w / 2, y + h / 2, 36, w - 40, '#9ca3af'); return; }
  const rows = Math.ceil(list.length / cols), th = (h - GAP * (rows - 1)) / rows;
  for (let r = 0; r < rows; r++) {
    const row = list.slice(r * cols, (r + 1) * cols), tw = (w - GAP * (cols - 1)) / cols, left = x + (w - row.length * tw - GAP * (row.length - 1)) / 2;
    row.forEach(({ c, img }, i) => tile(g, c, img, left + i * (tw + GAP), y + r * (th + GAP), tw, th));
  }
}

function vsBadge(g, x, y, r) {
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = '#111827'; g.fill(); g.lineWidth = 8; g.strokeStyle = GOLD; g.stroke();
  text(g, 'VS', x, y + 3, Math.round(r * 0.95), r * 1.7, GOLD);
}

/** teams = [{ name, total, winner, chars: [{ name, tier, url_gambar }] }] */
export async function resultCollage(teams) {
  const cv = await getCanvas();
  if (!cv) return null;
  const sides = await Promise.all(teams.map(async (t) => ({ ...t, list: await Promise.all(t.chars.map(async (c) => ({ c, img: await fetchImage(cv, c.url_gambar) }))) })));
  const duel = sides.length === 2;
  const W = duel ? 1600 : 1400, TOP = 110;
  // 2 pemain: kiri vs kanan. 3-6 pemain: baris per tim, VS di antaranya.
  const bandH = (t) => 90 + Math.max(1, Math.ceil(t.list.length / 5)) * 300 + 100;
  const H = duel ? 1450 : TOP + sides.reduce((n, t) => n + bandH(t), 0) + (sides.length - 1) * 130 + 20;
  const canvas = cv.createCanvas(W, H), g = canvas.getContext('2d');
  g.fillStyle = '#0b1020'; g.fillRect(0, 0, W, H);
  text(g, 'HASIL LELANG', W / 2, 58, 62, W - 40, GOLD);

  const panel = (t, i, x, y, w, h, cols) => {
    const color = COLORS[i % COLORS.length];
    g.fillStyle = color; g.fillRect(x, y, w, 80);
    text(g, t.name, x + w / 2, y + 43, 44, w - 30);
    collage(g, t.list, x, y + 90, w, h - 190, cols);
    g.fillStyle = t.winner ? '#422006' : '#111827'; g.fillRect(x, y + h - 90, w, 90);
    g.lineWidth = 5; g.strokeStyle = t.winner ? GOLD : color; g.strokeRect(x + 2, y + h - 88, w - 4, 86);
    text(g, `TOTAL COMBAT : ${Number(t.total).toLocaleString('id-ID')}${t.winner ? '  •  WIN' : ''}`, x + w / 2, y + h - 43, 42, w - 30, t.winner ? GOLD : '#fff');
  };

  if (duel) {
    const w = 730, h = H - TOP - 20;
    sides.forEach((t, i) => panel(t, i, i ? W - w - 20 : 20, TOP, w, h, t.list.length > 6 ? 3 : t.list.length > 1 ? 2 : 1));
    vsBadge(g, W / 2, TOP + h / 2, 88);
  } else {
    let y = TOP;
    sides.forEach((t, i) => {
      if (i) { vsBadge(g, W / 2, y + 65, 55); y += 130; }
      panel(t, i, 20, y, W - 40, bandH(t), 5);
      y += bandH(t);
    });
  }
  return canvas.toBuffer('image/jpeg', 88);
}
