/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Renderer poster .stalkml (Canvas): tema BRUTALIS. Poster STALK biasa (tanpa harga) dan poster FOR SALE (panel harga di bawah grid skin).
// Layout dihitung dari konten (tinggi poster mengikuti isi), tiap blok konten punya bounding box -> cekTabrakan().
// Semua poster diberi watermark teks di footer (default "ZammsDev - LuciusMD"); ubin diagonal hanya bila opt.ubin = true.
// Blok yang datanya tidak ada disembunyikan (tidak mencetak undefined / NaN / "-").

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { bersihGlyph } from './glyph.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const FONT_DIRS = [path.resolve(DIR, '../../Assets/Fonts'), '/usr/share/fonts/truetype/google-fonts', '/usr/share/fonts/truetype/poppins'];
const W = 1600, M = 28, IW = W - M * 2;
export const WATERMARK = 'ZammsDev - LuciusMD';

// ---------- font ----------
const FAM = { Reg: 'MoraPReg', Med: 'MoraPMed', Bold: 'MoraPBold', BoldIt: 'MoraPBoldIt' };
let fontOk = false;
function daftarFont() {
  if (fontOk) return;
  fontOk = true;
  for (const [file, nama] of [['Poppins-Regular.ttf', FAM.Reg], ['Poppins-Medium.ttf', FAM.Med], ['Poppins-Bold.ttf', FAM.Bold], ['Poppins-BoldItalic.ttf', FAM.BoldIt]]) {
    for (const d of FONT_DIRS) {
      const f = path.join(d, file);
      if (fs.existsSync(f)) { try { GlobalFonts.registerFromPath(f, nama); } catch { /* pakai font sistem */ } break; }
    }
  }
}
const F = (size, w = 'Bold') => `${size}px ${FAM[w]}, "Noto Sans CJK SC", "DejaVu Sans", sans-serif`;

// ---------- util teks ----------
/** Buang karakter yang tidak punya glyph di font server (hieroglif, simbol langka, emoji tanpa font) supaya tidak tampil kotak kosong. */
export function bersihNama(s, fallback = 'Pemain', font = null) {
  const f = font || F(30, 'Bold');   // cek glyph memakai font poster; karakter yang tidak punya glyph di server dibuang (anti kotak kosong)
  const out = bersihGlyph(f, String(s ?? '')).replace(/\s+/g, ' ').trim();
  return out || fallback;
}
const nf = (v) => Number(v).toLocaleString('id-ID');
const ada = (v) => v !== null && v !== undefined && v !== '' && !Number.isNaN(v);
const kompak = (v) => (Number(v) >= 1000 ? `${(Number(v) / 1000).toFixed(Number(v) >= 10000 ? 0 : 1).replace('.', ',')}k`.replace(',0k', 'k') : String(v));
const pct = (v) => `${Number(v).toFixed(Number(v) % 1 ? 2 : 0).replace(/(\.\d)0$/, '$1')}%`;

function fitText(ctx, text, maxW, size, w = 'Bold', min = 14) {
  let s = size;
  ctx.font = F(s, w);
  while (s > min && ctx.measureText(text).width > maxW) { s -= 1; ctx.font = F(s, w); }
  let t = String(text);
  while (t.length > 1 && ctx.measureText(t).width > maxW) t = t.slice(0, -1);
  if (t.length < String(text).length) t = `${t.slice(0, -1)}…`;
  return { text: t, size: s };
}
function wrap(ctx, text, maxW, maxLines, size, w = 'Reg') {
  ctx.font = F(size, w);
  const lines = []; let cur = '';
  for (const word of String(text).split(' ')) {
    const t = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(t).width <= maxW) cur = t; else { if (cur) lines.push(cur); cur = word; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = `${lines[maxLines - 1].replace(/…$/, '').slice(0, -1)}…`; }
  return lines;
}
function T(ctx, text, x, y, { size = 22, w = 'Reg', color = '#fff', align = 'left', alpha = 1 } = {}) {
  ctx.save(); ctx.font = F(size, w); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = alpha;
  ctx.fillText(text, x, y); ctx.restore();
}
function rr(ctx, x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + k, y); ctx.arcTo(x + w, y, x + w, y + h, k); ctx.arcTo(x + w, y + h, x, y + h, k); ctx.arcTo(x, y + h, x, y, k); ctx.arcTo(x, y, x + w, y, k); ctx.closePath();
}
function glass(ctx, x, y, w, h, { r = 16, fill = 'rgba(10,40,118,0.74)', stroke = 'rgba(130,180,255,0.5)' } = {}) {
  ctx.save(); rr(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h * 0.5); g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = stroke; ctx.stroke(); ctx.restore();
}
function cover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height), dw = img.width * s, dh = img.height * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

/** Gambar dimuat UTUH (tanpa dipotong / di-zoom) di dalam kotak bw x bh yang berpusat di (cx, cy). */
function contain(ctx, img, cx, cy, bw, bh) {
  const sc = Math.min(bw / img.width, bh / img.height), dw = img.width * sc, dh = img.height * sc;
  ctx.save(); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh); ctx.restore();
}

// ---------- warna ----------
const RARITY = {
  legend: { n: 'Legend', c: '#ff7a3d', o: 6, t: 'LGD' }, grand: { n: 'Grand', c: '#b57bff', o: 5, t: 'GRAND' }, exquisite: { n: 'Exquisite', c: '#ffcf5a', o: 4, t: 'EXQ' }, deluxe: { n: 'Deluxe', c: '#58b4ff', o: 3, t: 'DLX' },
  exceptional: { n: 'Exceptional', c: '#46e0b0', o: 2, t: 'EXC' }, common: { n: 'Common', c: '#aab6cf', o: 1, t: 'CMN' },
};
const ROLE = { fighter: ['Fighter', '#e0524f'], mm: ['MM', '#e0a93a'], assn: ['Assn', '#9a5cf0'], tank: ['Tank', '#e8833a'], mage: ['Mage', '#3aa0e8'], supp: ['Supp', '#34c98a'] };
const wrColor = (v) => (Number(v) >= 55 ? '#4ee6a0' : '#ffd966');

// ---------- tema FOR SALE ----------
const TEMA = {
  ribbon: { bg: ['#2a7bff', '#0a2a9c'], border: '#9fd0ff', glow: '#3da0ff', grad: ['#ffffff', '#cfe8ff', '#6fb0ff', '#e8f4ff'], outline: '#06205f', extrude: '#041a4d', plak: 'rgba(3,18,70,0.55)', accent: '#7fd0ff', angka: '#ffffff' },
  bar: { bg: ['#2a0f5e', '#12062e'], border: '#c27bff', glow: '#b45cff', grad: ['#ffffff', '#ffd0f5', '#d58cff', '#fff0fb'], outline: '#3b0f86', extrude: '#240754', plak: 'rgba(40,8,92,0.6)', accent: '#e0a0ff', angka: '#ffffff' },
  plakat: { bg: ['#16c7b3', '#06645d'], border: '#b6fff0', glow: '#2fe8d0', grad: ['#ffffff', '#fff3c4', '#ffd86a', '#fff9e2'], outline: '#04403b', extrude: '#032d29', plak: 'rgba(2,50,46,0.55)', accent: '#c8fff4', angka: '#fff6cf' },
  hot: { bg: ['#ff3b2f', '#a80d12'], border: '#ffe066', glow: '#ff9a1f', grad: ['#ffffff', '#fff3a0', '#ffc72b', '#fff6c8'], outline: '#6e0508', extrude: '#4a0306', plak: 'rgba(80,4,8,0.55)', accent: '#ffe066', angka: '#fff6c8' },
  sultan: { bg: ['#1b1710', '#050505'], border: '#e6bf5a', glow: '#e6b23a', grad: ['#fff3c2', '#f2c14e', '#a8741a', '#ffe9a0'], outline: '#1a1203', extrude: '#6b4a0c', plak: 'rgba(0,0,0,0.6)', accent: '#f2c14e', angka: '#ffe9a0' },
};
export function pilihTema(data, tema = 'auto') {
  if (TEMA[tema]) return tema;
  const tinggi = /mythic|glory|immortal/i.test(data.rankHigh || data.rankNow || '');
  return tinggi || Number(data.skinCount) >= 200 ? 'sultan' : 'ribbon';
}

/** Teks FOR SALE: huruf display miring tebal, gradien metalik, outline tebal, extrude 3D, glow + garis kilau diagonal. */
function fancyText(ctx, text, x, baseY, maxW, th, sizeMax = 84) {
  let size = sizeMax;
  ctx.font = F(size, 'BoldIt');
  while (size > 30 && ctx.measureText(text).width > maxW - size * 0.4) { size -= 2; ctx.font = F(size, 'BoldIt'); }
  const tw = Math.ceil(ctx.measureText(text).width), pad = Math.ceil(size * 0.5);
  const lw = tw + pad * 2, lh = Math.ceil(size * 1.6) + pad, by = Math.ceil(size * 1.15) + pad / 2;
  const fill = createCanvas(lw, lh), fc = fill.getContext('2d');
  fc.font = F(size, 'BoldIt'); fc.textBaseline = 'alphabetic';
  const g = fc.createLinearGradient(0, by - size * 0.78, 0, by);
  th.grad.forEach((c, i) => g.addColorStop(i / (th.grad.length - 1), c));
  fc.fillStyle = g; fc.fillText(text, pad, by);
  fc.globalCompositeOperation = 'source-atop'; fc.fillStyle = 'rgba(255,255,255,0.65)';
  for (const [o, ww] of [[0.18, 0.07], [0.30, 0.025]]) { // dua garis kilau diagonal
    const sx = pad + tw * o; fc.beginPath(); fc.moveTo(sx + size * 0.5, by - size); fc.lineTo(sx + size * 0.5 + size * ww * 4, by - size); fc.lineTo(sx - size * 0.3 + size * ww * 4, by + 4); fc.lineTo(sx - size * 0.3, by + 4); fc.closePath(); fc.fill();
  }
  const lay = createCanvas(lw, lh), c = lay.getContext('2d');
  c.font = F(size, 'BoldIt'); c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  c.fillStyle = th.extrude; const depth = Math.max(3, Math.round(size * 0.1));
  for (let i = depth; i >= 1; i -= 1) c.fillText(text, pad + i, by + i); // extrude 3D
  c.lineWidth = size * 0.17; c.strokeStyle = th.outline; c.strokeText(text, pad, by);
  c.drawImage(fill, 0, 0);
  ctx.save(); ctx.shadowColor = th.glow; ctx.shadowBlur = size * 0.4; ctx.drawImage(lay, x - pad, baseY - by); ctx.restore();
  return { w: tw, size };
}

// ---------- lencana (digambar sendiri, tanpa unduhan gambar) ----------
const RANK_GROUPS = [
  { name: 'Warrior', start: 1, end: 10, div: 3 }, { name: 'Elite', start: 11, end: 25, div: 3 }, { name: 'Master', start: 26, end: 45, div: 4 },
  { name: 'Grandmaster', start: 46, end: 75, div: 5 }, { name: 'Epic', start: 76, end: 105, div: 5 }, { name: 'Legend', start: 106, end: 135, div: 5 },
  { name: 'Mythic', start: 136, end: 160, div: 0 }, { name: 'Mythical Honor', start: 161, end: 185, div: 0 }, { name: 'Mythical Glory', start: 186, end: 235, div: 0 },
  { name: 'Mythical Immortal', start: 236, end: 99999, div: 0 },
];
const DIVS = { 3: ['III', 'II', 'I'], 4: ['IV', 'III', 'II', 'I'], 5: ['V', 'IV', 'III', 'II', 'I'] };
/** level rank (angka dari server) -> { name, sub } ; sub = "★ 62" untuk Mythic ke atas, "III" untuk tingkat bawah. null bila tidak valid. */
export function rankInfo(level) {
  const l = Number(level); if (!Number.isFinite(l) || l <= 0) return null;
  const g = RANK_GROUPS.find((x) => l >= x.start && l <= x.end); if (!g) return null;
  if (!g.div) return { name: g.name, sub: `★ ${l - 135}`, level: l };
  const span = (g.end - g.start + 1) / g.div, i = Math.min(g.div - 1, Math.floor((l - g.start) / span));
  return { name: g.name, sub: DIVS[g.div][i], level: l };
}
const rankText = (r) => (!r ? '' : typeof r === 'string' ? r : `${r.name}${r.sub ? ` ${r.sub}` : ''}`.trim());

const RANK_PAL = {
  warrior: ['#e0a070', '#7a4a26'], elite: ['#e6edf8', '#7d8aa3'], master: ['#ffe08a', '#b0852a'], grandmaster: ['#9cc6ff', '#2c5fc4'],
  epic: ['#e0a8ff', '#7a2fc9'], legend: ['#8aeaff', '#2b7fd0'], mythic: ['#ff9a7a', '#b8321f'], honor: ['#ffd9a0', '#d1561f'],
  glory: ['#fff0b0', '#d9951f'], immortal: ['#ffffff', '#ffb83a'],
};
function rankKey(name) {
  const n = String(name || '').toLowerCase();
  for (const k of ['immortal', 'glory', 'honor', 'mythic', 'legend', 'epic', 'grandmaster', 'master', 'elite', 'warrior']) if (n.includes(k)) return k;
  return 'warrior';
}
/** satu sayap: bulu melengkung bertingkat. side = +1 kanan / -1 kiri; koordinat satuan (skala s). */
function wing(ctx, side, n, c1, c2) {
  for (let i = n - 1; i >= 0; i -= 1) {
    const t = i / Math.max(1, n - 1), by = -0.05 + i * 0.13, tipX = 1.08 - t * 0.16, tipY = -0.92 + i * 0.26;
    ctx.beginPath(); ctx.moveTo(side * 0.30, by);
    ctx.quadraticCurveTo(side * (0.70 + 0.1 * (1 - t)), by - 0.50 - 0.05 * i, side * tipX, tipY);
    ctx.quadraticCurveTo(side * (0.86 - 0.1 * t), tipY + 0.40, side * 0.32, by + 0.16);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -1, side, 0.4); g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 0.025; ctx.strokeStyle = 'rgba(255,248,214,0.85)'; ctx.stroke();
  }
}
function rankBadge(ctx, cx, cy, s, name) {
  const key = rankKey(name), [c1, c2] = RANK_PAL[key], high = ['mythic', 'honor', 'glory', 'immortal'].includes(key), wings = ['epic', 'legend', 'mythic', 'honor', 'glory', 'immortal'].includes(key);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  const halo = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 1.35); halo.addColorStop(0, `${c1}66`); halo.addColorStop(1, `${c1}00`); ctx.fillStyle = halo; ctx.fillRect(-1.5, -1.5, 3, 3);
  if (wings) { const n = key === 'epic' || key === 'legend' ? 3 : 4; wing(ctx, 1, n, c1, c2); wing(ctx, -1, n, c1, c2); }
  if (high) { // mahkota 3 duri di atas perisai
    ctx.beginPath(); ctx.moveTo(-0.34, -0.5); ctx.lineTo(-0.30, -1.0); ctx.lineTo(-0.12, -0.66); ctx.lineTo(0, -1.12); ctx.lineTo(0.12, -0.66); ctx.lineTo(0.30, -1.0); ctx.lineTo(0.34, -0.5); ctx.closePath();
    const gc = ctx.createLinearGradient(0, -1.1, 0, -0.5); gc.addColorStop(0, '#fffbe0'); gc.addColorStop(1, c2); ctx.fillStyle = gc; ctx.fill(); ctx.lineWidth = 0.03; ctx.strokeStyle = '#fff4c4'; ctx.stroke();
  }
  const sh = (k) => { ctx.beginPath(); ctx.moveTo(0, -0.62 * k); ctx.lineTo(0.5 * k, -0.42 * k); ctx.lineTo(0.5 * k, 0.18 * k); ctx.quadraticCurveTo(0.46 * k, 0.62 * k, 0, 0.92 * k); ctx.quadraticCurveTo(-0.46 * k, 0.62 * k, -0.5 * k, 0.18 * k); ctx.lineTo(-0.5 * k, -0.42 * k); ctx.closePath(); };
  sh(1); const gb = ctx.createLinearGradient(0, -0.7, 0, 1); gb.addColorStop(0, c1); gb.addColorStop(0.55, c2); gb.addColorStop(1, '#4a2c08'); ctx.fillStyle = gb; ctx.shadowColor = c1; ctx.shadowBlur = 0.35; ctx.fill(); ctx.shadowBlur = 0;
  ctx.lineWidth = 0.05; ctx.strokeStyle = '#fff6cf'; ctx.stroke();
  sh(0.74); const gi = ctx.createLinearGradient(0, -0.5, 0, 0.7); gi.addColorStop(0, '#2a1a40'); gi.addColorStop(1, '#10081f'); ctx.fillStyle = gi; ctx.fill(); ctx.lineWidth = 0.03; ctx.strokeStyle = c1; ctx.stroke();
  // permata tengah
  ctx.beginPath(); ctx.moveTo(0, -0.34); ctx.lineTo(0.27, 0); ctx.lineTo(0, 0.46); ctx.lineTo(-0.27, 0); ctx.closePath();
  const gg = ctx.createLinearGradient(-0.3, -0.3, 0.3, 0.5); gg.addColorStop(0, high ? '#ff7a86' : '#9be0ff'); gg.addColorStop(1, high ? '#a50f2a' : '#1d5fb0'); ctx.fillStyle = gg; ctx.fill(); ctx.lineWidth = 0.025; ctx.strokeStyle = '#ffeaf0'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.moveTo(0, -0.34); ctx.lineTo(0.27, 0); ctx.lineTo(0, 0.05); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function collectorEmblem(ctx, cx, cy, s, level) {
  const hue = Number(level) >= 0 ? [['#ff9ae0', '#8a3ad8'], ['#8ad8ff', '#3a6ad8'], ['#ffe08a', '#d8923a']][Math.floor((Number(level) || 0) / 10) % 3] : ['#ff9ae0', '#8a3ad8'];
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  const halo = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 1.5); halo.addColorStop(0, 'rgba(210,130,255,0.45)'); halo.addColorStop(1, 'rgba(210,130,255,0)'); ctx.fillStyle = halo; ctx.fillRect(-1.6, -1.6, 3.2, 3.2);
  wing(ctx, 1, 3, '#ffe9a0', '#c88a2a'); wing(ctx, -1, 3, '#ffe9a0', '#c88a2a');
  const P = [[0, -1], [0.78, -0.18], [0, 1.02], [-0.78, -0.18]];
  ctx.beginPath(); P.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
  const g = ctx.createLinearGradient(-0.8, -1, 0.8, 1); g.addColorStop(0, hue[0]); g.addColorStop(0.55, hue[1]); g.addColorStop(1, '#ffc24a');
  ctx.fillStyle = g; ctx.shadowColor = '#c47bff'; ctx.shadowBlur = 0.4; ctx.fill(); ctx.shadowBlur = 0; ctx.lineWidth = 0.06; ctx.strokeStyle = '#ffe9b0'; ctx.stroke();
  // faset
  const facets = [[[0, -1], [0.78, -0.18], [0, -0.12], 'rgba(255,255,255,0.32)'], [[0, -1], [-0.78, -0.18], [0, -0.12], 'rgba(255,255,255,0.12)'], [[0.78, -0.18], [0, 1.02], [0, -0.12], 'rgba(70,20,140,0.28)'], [[-0.78, -0.18], [0, 1.02], [0, -0.12], 'rgba(255,200,240,0.18)']];
  for (const [a, b, c2, col] of facets) { ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c2); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); }
  ctx.lineWidth = 0.02; ctx.strokeStyle = 'rgba(255,240,200,0.7)'; ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(0, 1.02); ctx.moveTo(-0.78, -0.18); ctx.lineTo(0.78, -0.18); ctx.stroke();
  ctx.restore();
}
const ROLE_ICO = { fighter: '⚔', mm: '➶', assn: '✦', tank: '⛨', mage: '✺', supp: '✚' };
function roleIcon(ctx, key, cx, cy, r) {
  const col = ROLE[key][1];
  ctx.save(); const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.1, cx, cy, r); g.addColorStop(0, '#fff7'); g.addColorStop(0.25, col); g.addColorStop(1, '#0a1a4a');
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#f4d27a'; ctx.stroke(); ctx.restore();
  ctx.save(); ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = r * 0.14; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.translate(cx, cy); const u = r / 10;
  if (key === 'fighter') { ctx.beginPath(); ctx.moveTo(-5 * u, 5 * u); ctx.lineTo(5 * u, -5 * u); ctx.moveTo(5 * u, 5 * u); ctx.lineTo(-5 * u, -5 * u); ctx.stroke(); }
  else if (key === 'mm') { ctx.beginPath(); ctx.arc(0, 0, 5 * u, 0, 7); ctx.moveTo(0, -7.5 * u); ctx.lineTo(0, 7.5 * u); ctx.moveTo(-7.5 * u, 0); ctx.lineTo(7.5 * u, 0); ctx.stroke(); }
  else if (key === 'assn') { ctx.beginPath(); ctx.moveTo(0, -7 * u); ctx.lineTo(3 * u, -1 * u); ctx.lineTo(0, 7 * u); ctx.lineTo(-3 * u, -1 * u); ctx.closePath(); ctx.fill(); }
  else if (key === 'tank') { ctx.beginPath(); ctx.moveTo(0, -6.5 * u); ctx.lineTo(5.5 * u, -4 * u); ctx.lineTo(5 * u, 2 * u); ctx.lineTo(0, 7 * u); ctx.lineTo(-5 * u, 2 * u); ctx.lineTo(-5.5 * u, -4 * u); ctx.closePath(); ctx.stroke(); }
  else if (key === 'mage') { ctx.beginPath(); for (let i = 0; i < 10; i += 1) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? 3 * u : 7 * u; (i ? ctx.lineTo : ctx.moveTo).call(ctx, Math.cos(a) * rr2, Math.sin(a) * rr2); } ctx.closePath(); ctx.fill(); }
  else { ctx.beginPath(); ctx.moveTo(0, -6 * u); ctx.lineTo(0, 6 * u); ctx.moveTo(-6 * u, 0); ctx.lineTo(6 * u, 0); ctx.stroke(); }
  ctx.restore();
}

/** Seperti cover(), tetapi gambar potret (seni skin 240x390) dipotong dari ATAS supaya wajah hero yang tampil, bukan badan. */
function coverAtas(ctx, img, x, y, w, h) {
  if (img.height <= img.width * 1.2) return cover(ctx, img, x, y, w, h);
  const sw = img.width, sh = Math.min(img.height, sw * (h / w)), sy = Math.max(0, img.height * 0.02);
  ctx.drawImage(img, 0, sy, sw, sh, x, y, w, h);
}
function avatarCircle(ctx, img, cx, cy, r, label, ring = '#f4d27a') {
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  if (img) coverAtas(ctx, img, cx - r, cy - r, r * 2, r * 2);
  else { const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r); g.addColorStop(0, '#4d8dff'); g.addColorStop(1, '#2a3fa8'); ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2); T(ctx, (label || '?')[0].toUpperCase(), cx, cy + r * 0.34, { size: r * 1.0, w: 'Bold', align: 'center' }); }
  ctx.restore(); ctx.lineWidth = 3; ctx.strokeStyle = ring; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
}

// ---------- tabrakan ----------
/** Dua blok konten (bukan dekorasi) tidak boleh saling beririsan. Mengembalikan daftar pasangan yang bertabrakan. */
export function cekTabrakan(boxes) {
  const hit = [], k = boxes.filter((b) => !b.deco);
  for (let i = 0; i < k.length; i += 1) for (let j = i + 1; j < k.length; j += 1) {
    const a = k[i], b = k[j];
    if (a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5) hit.push([a.n, b.n]);
  }
  return hit;
}

// ---------- poster ----------
const ROLE_NAMES = [['fighter', /fighter|petarung/i], ['mm', /marksman|penembak|^mm$/i], ['assn', /assassin|pembunuh|assn/i], ['tank', /tank/i], ['mage', /mage|penyihir/i], ['supp', /support|dukungan|supp/i]];
const roleKey = (label) => (ROLE_NAMES.find(([, re]) => re.test(String(label || ''))) || [null])[0];

// ---------- tema BRUTALIS (poster .stalkml) ----------
// Tata letak (lebar 1600): [1] banner seni skin 16:9 hero #1 selebar poster + profil (tanpa kotak), [2] Collector + Rank + 8 hero favorit,
// [3] tile statistik + role, [4] grid skin 12 kolom di atas kolase skin, [5] panel harga (hanya poster jual), [6] footer.
// Semua blok disusun berurutan dari atas ke bawah (tidak ada yang menumpuk / tertutup); tinggi poster mengikuti isi.
const BR = { ink: '#111111', cream: '#f4efe1', paper: '#ffffff', yellow: '#ffe14a', red: '#e11d48', orange: '#f08040', b2: '#f1d2cc', b3: '#efbdbc', hijau: '#0b6b2b', abu: '#555555' };
const PAD = 40;
function hard(ctx, x, y, w, h, { fill = BR.paper, sh = 6, bw = 3 } = {}) {
  ctx.save();
  if (sh) { ctx.fillStyle = BR.ink; ctx.fillRect(x + sh, y + sh, w, h); }
  ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
  ctx.lineWidth = bw; ctx.strokeStyle = BR.ink; ctx.strokeRect(x + bw / 2, y + bw / 2, w - bw, h - bw);
  ctx.restore();
}
/** Teks dengan bayangan hitam keras (gaya brutalis). */
function Tb(ctx, text, x, y, opt = {}) { const off = opt.off ?? 4; T(ctx, text, x + off, y + off, { ...opt, color: BR.ink }); T(ctx, text, x, y, opt); }
/** cover() dengan titik fokus vertikal fy (0 = atas, 1 = bawah) supaya wajah hero tidak terpotong. */
function coverFokus(ctx, img, x, y, w, h, fy = 0.3) {
  const s = Math.max(w / img.width, h / img.height), dw = img.width * s, dh = img.height * s;
  ctx.save(); ctx.imageSmoothingQuality = 'high'; ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.drawImage(img, x + (w - dw) / 2, y - (dh - h) * fy, dw, dh); ctx.restore();
}
/** Banner atas: seni LANDSCAPE (16:9) hero #1 membentang kiri-kanan; tanpa seni landscape dipakai potret skin berjajar; tanpa gambar = kuning polos. */
function drawBanner(ctx, y0, h, data) {
  ctx.save(); ctx.beginPath(); ctx.rect(0, y0, W, h); ctx.clip();
  ctx.fillStyle = BR.yellow; ctx.fillRect(0, y0, W, h);
  const arts = (data.bgArts || []).filter(Boolean), lanskap = arts.find((a) => a.width >= a.height * 1.2);
  if (lanskap) coverFokus(ctx, lanskap, 0, y0, W, h, 0.3);
  else if (arts.length) {
    const n = Math.min(3, arts.length), pw = W / n;
    arts.slice(0, n).forEach((a, i) => { ctx.save(); ctx.beginPath(); ctx.rect(i * pw, y0, pw, h); ctx.clip(); const sc = Math.max(pw / a.width, h / a.height); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(a, i * pw + (pw - a.width * sc) / 2, y0 + (h - a.height * sc) * 0.12, a.width * sc, a.height * sc); ctx.restore(); });
  }
  const g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(0,0,0,0.52)'); g.addColorStop(0.6, 'rgba(0,0,0,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, y0, W, h);
  ctx.restore();
}
/** Kolase seni skin akun penuh di belakang grid skin, diberi lapisan krem supaya kartu skin tetap menonjol. */
function drawKolase(ctx, imgs, y0, h) {
  ctx.save(); ctx.beginPath(); ctx.rect(0, y0, W, h); ctx.clip();
  ctx.fillStyle = BR.cream; ctx.fillRect(0, y0, W, h);
  const im = imgs.filter(Boolean);
  if (im.length) {
    const cols = 8, tw = W / cols, th = tw * 1.4, rows = Math.ceil(h / th) + 1;
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) coverAtas(ctx, im[(r * 5 + c * 3) % im.length], c * tw, y0 + r * th, tw + 1, th + 1);
    ctx.fillStyle = 'rgba(244,239,225,0.5)'; ctx.fillRect(0, y0, W, h);
  }
  ctx.restore();
}

/**
 * data: lihat Plugins/Stalk/stalkml.js. sale (opsional): { harga: {tampil,simbol}, tema, nego, kontak }.
 * Tanpa sale = poster STALK biasa (TIDAK ada panel harga / FOR SALE). Kembali { buffer, width, height, boxes, tema }.
 */
export function renderPoster(data, opt = {}) {
  daftarFont();
  const sale = opt.sale || null, wm = opt.watermark === undefined ? WATERMARK : opt.watermark;
  const mc = createCanvas(10, 10).getContext('2d');
  const boxes = [], ops = [];
  const add = (n, x, y, w, h, fn, deco = false) => { boxes.push({ n, x, y, w, h, deco }); if (fn) ops.push(fn); };
  const name = bersihNama(data.name), tema = sale ? pilihTema(data, sale.tema) : null, IW2 = W - PAD * 2;
  let y = 0;

  // 1. banner + profil (tanpa kotak; teks putih berbayangan di atas seni hero)
  const BH = 440, AV = 250, ax = PAD + 16, ay = Math.round((BH - AV) / 2);
  add('banner', 0, 0, W, BH, (c) => { drawBanner(c, 0, BH, data); c.fillStyle = BR.ink; c.fillRect(0, BH - 4, W, 4); }, true);
  add('avatar', ax, ay, AV, AV, (c) => {
    const cx = ax + AV / 2, cy = ay + AV / 2;
    c.save(); c.beginPath(); c.arc(cx + 6, cy + 6, AV / 2, 0, 7); c.fillStyle = BR.ink; c.fill(); c.restore();
    avatarCircle(c, data.avatar, cx, cy, AV / 2, name, BR.yellow);
    c.save(); c.lineWidth = 8; c.strokeStyle = BR.yellow; c.beginPath(); c.arc(cx, cy, AV / 2 - 3, 0, 7); c.stroke(); c.restore();
  });
  const tx = ax + AV + 40, pillW = data.slayer ? 330 : 0, textW = W - PAD - tx - (pillW ? pillW + 24 : 0);
  const nm = fitText(mc, name.toUpperCase(), textW, 74, 'Bold', 34);
  const l2 = fitText(mc, [`ID ${data.roleId}${ada(data.zoneId) ? ` (${data.zoneId})` : ''}`, ada(data.level) ? `Lv.${data.level}` : '', data.region ? bersihNama(data.region, '') : ''].filter(Boolean).join(' · '), textW, 26, 'Med', 14);
  const squadTxt = data.squad?.title ? `${data.squad.tag ? `[${bersihNama(data.squad.tag, '')}] ` : ''}${bersihNama(data.squad.title, '')}` : '';
  const sosial = [ada(data.followers) ? `Followers ${nf(data.followers)}` : '', ada(data.likes) ? `Likes ${kompak(data.likes)}` : ''].filter(Boolean).join('   ');
  const l3 = fitText(mc, [squadTxt, sosial].filter(Boolean).join('   '), textW, 22, 'Med', 12);
  add('identitas', tx, ay + 20, textW, 190, (c) => {
    Tb(c, nm.text, tx, ay + 86, { size: nm.size, w: 'Bold', color: '#fff', off: 4 });
    Tb(c, l2.text, tx, ay + 130, { size: l2.size, w: 'Med', color: '#fff', off: 2 });
    if (l3.text) Tb(c, l3.text, tx, ay + 166, { size: l3.size, w: 'Med', color: BR.yellow, off: 2 });
  });
  if (data.slayer) {
    const sx = W - PAD - pillW, sy = 30;
    add('slayer', sx, sy, pillW, 84, (c) => {
      hard(c, sx, sy, pillW, 84, { fill: BR.yellow, sh: 5 });
      T(c, `SLAYER LEVEL ${data.slayer.level}`, sx + 18, sy + 38, { size: 22, w: 'Bold', color: BR.ink });
      T(c, fitText(c, `${data.slayer.role || ''}${data.slayer.pts ? ` · ${nf(data.slayer.pts)} pts` : ''}`, pillW - 36, 16, 'Med', 11).text, sx + 18, sy + 64, { size: 16, w: 'Med', color: BR.ink });
    });
  }
  y = BH;

  // 2. Collector + Rank (kiri), garis pemisah, 8 hero favorit (grid 4 x 2)
  const left = [];
  if (data.collection) left.push('col');
  if (data.rankNow || data.rankHigh) left.push('rank');
  const hs = (data.topHeroes || []).filter((h) => h && h.heroName).slice(0, 8);
  if (left.length || hs.length) {
    const B2H = 330, cy0 = y + 30, CH = 270, CWd = 300, CG = 26, y2 = y;
    add('band2', 0, y2, W, B2H, (c) => { c.fillStyle = BR.b2; c.fillRect(0, y2, W, B2H); }, true);
    let cx = PAD;
    left.forEach((k) => {
      const x = cx; cx += CWd + CG;
      add(k === 'col' ? 'collector' : 'rank', x, cy0, CWd, CH, (c) => {
        hard(c, x, cy0, CWd, CH, { sh: 6 });
        if (k === 'col') {
          T(c, 'COLLECTOR TIER', x + CWd / 2, cy0 + 34, { size: 13, w: 'Bold', color: BR.red, align: 'center' });
          const tier = data.collection.tier || (ada(data.collection.level) ? `Kolektor Lv.${data.collection.level}` : 'Kolektor'), n = fitText(c, tier, CWd - 28, 23, 'Bold', 14), hasPts = ada(data.collection.points);
          if (data.kolektorImg) contain(c, data.kolektorImg, x + CWd / 2, cy0 + 116, 160, 120); else collectorEmblem(c, x + CWd / 2, cy0 + 116, 52, data.collection.level);
          T(c, n.text, x + CWd / 2, cy0 + 208, { size: n.size, w: 'Bold', color: BR.ink, align: 'center' });
          if (hasPts) { c.fillStyle = BR.yellow; c.fillRect(x + CWd / 2 - 90, cy0 + 222, 180, 32); c.lineWidth = 3; c.strokeStyle = BR.ink; c.strokeRect(x + CWd / 2 - 90, cy0 + 222, 180, 32); T(c, `${nf(data.collection.points)} pts`, x + CWd / 2, cy0 + 246, { size: 17, w: 'Bold', color: BR.ink, align: 'center' }); }
        } else {
          const top = data.rankHigh || data.rankNow, topTxt = rankText(top), nowTxt = data.rankHigh && data.rankNow ? rankText(data.rankNow) : '';
          T(c, data.rankHigh ? 'RANK TERTINGGI' : 'RANK SAAT INI', x + CWd / 2, cy0 + 34, { size: 13, w: 'Bold', color: BR.red, align: 'center' });
          if (data.rankImg) contain(c, data.rankImg, x + CWd / 2, cy0 + 112, 160, 110); else rankBadge(c, x + CWd / 2, cy0 + 112, 50, typeof top === 'string' ? top : top?.name);
          const n = fitText(c, topTxt, CWd - 28, 23, 'Bold', 14); T(c, n.text, x + CWd / 2, cy0 + 208, { size: n.size, w: 'Bold', color: BR.ink, align: 'center' });
          let ly = cy0 + 234;
          if (nowTxt) { const s = fitText(c, `Saat Ini: ${nowTxt}`, CWd - 28, 14, 'Med', 10); T(c, s.text, x + CWd / 2, ly, { size: s.size, w: 'Med', color: BR.abu, align: 'center' }); ly += 20; }
          if (data.estKoleksi) { const s = fitText(c, `Est. Koleksi ~${data.estKoleksi}`, CWd - 28, 12, 'Reg', 9); T(c, s.text, x + CWd / 2, ly, { size: s.size, w: 'Reg', color: BR.abu, align: 'center' }); }
        }
      });
    });
    let gx = cx;
    if (left.length && hs.length) { const lx = cx - CG / 2 + 4; add('pemisah', lx, cy0, 3, CH, (c) => { c.fillStyle = BR.red; c.fillRect(lx, cy0, 3, CH); }, true); gx = cx + CG - 4; }
    if (hs.length) {
      const gw = W - PAD - gx, cols = 4, gap = 12, hw = (gw - (cols - 1) * gap) / cols, rows = Math.ceil(hs.length / cols), hh = rows > 1 ? (CH - gap) / 2 : CH / 2;
      hs.forEach((h, i) => {
        const x = gx + (i % cols) * (hw + gap), yy = cy0 + Math.floor(i / cols) * (hh + gap);
        add(`hero#${i + 1}`, x, yy, hw, hh, (c) => {
          hard(c, x, yy, hw, hh, { sh: 5 });
          T(c, `#${i + 1}`, x + 12, yy + 24, { size: 14, w: 'Bold', color: BR.red });
          avatarCircle(c, h.icon, x + hw / 2, yy + 44, 28, h.heroName, BR.red);
          const n2 = fitText(c, bersihNama(h.heroName, '?'), hw - 16, 17, 'Bold', 12); T(c, n2.text, x + hw / 2, yy + 92, { size: n2.size, w: 'Bold', color: BR.ink, align: 'center' });
          if (ada(h.matches)) T(c, `${nf(h.matches)} match`, x + 12, yy + hh - 14, { size: 12, w: 'Med', color: BR.abu });
          if (ada(h.winRate)) T(c, pct(h.winRate), x + hw - 12, yy + hh - 14, { size: 14, w: 'Bold', color: Number(h.winRate) >= 55 ? BR.hijau : BR.ink, align: 'right' });
        });
      });
    }
    y += B2H;
  }

  // 3. tile statistik (2 x 2) + panel role
  const tiles = [];
  if (ada(data.skinCount)) tiles.push(['KOLEKSI SKIN', nf(data.skinCount), 'Skin', data.painted ? `Termasuk ${data.painted} Painted` : '']);
  if (ada(data.heroCount)) tiles.push(['KOLEKSI HERO', nf(data.heroCount), 'Hero', ada(data.totalMatches) ? `Total ${nf(data.totalMatches)} Match` : '']);
  if (ada(data.winRateRanked)) tiles.push(['WIN RATE RANKED', pct(data.winRateRanked), '', [data.rankedMatches ? `${nf(data.rankedMatches)} Match` : '', ada(data.winRateCRB) ? `C+R+B ${pct(data.winRateCRB)}` : ''].filter(Boolean).join(' · ')]);
  if (data.usiaAkun) tiles.push(['USIA AKUN (EST.)', data.usiaAkun.tampil, '', data.usiaAkun.sejak || '']);
  else if (ada(data.kda)) tiles.push(['KDA RATA-RATA', String(data.kda), '', ada(data.mvp) ? `${nf(data.mvp)} MVP` : '']);
  const roles = (data.roles || []).filter((r) => ROLE[r.key] && ada(r.matches));
  const seri = (data.seri || []).slice(0, 6);
  if (tiles.length || roles.length || seri.length) {
    const TW = 560, TH = 100, TG = 12, rowsT = Math.ceil(tiles.length / 2), tilesH = rowsT ? rowsT * TH + (rowsT - 1) * TG : 0, PH = Math.max(tilesH, roles.length ? 212 : 0), seriH = seri.length ? 130 : 0;
    const B3H = 26 + PH + (seriH && PH ? 20 : 0) + seriH + 26, y3 = y, top3 = y + 26;
    add('band3', 0, y3, W, B3H, (c) => { c.fillStyle = BR.b3; c.fillRect(0, y3, W, B3H); }, true);
    tiles.forEach((t, i) => {
      const last = i === tiles.length - 1 && tiles.length % 2 === 1, tw = last ? TW : (TW - TG) / 2, x = PAD + (last ? 0 : (i % 2) * (tw + TG)), yy = top3 + Math.floor(i / 2) * (TH + TG);
      const v = fitText(mc, t[1], tw - 32 - (t[2] ? 56 : 0), 34, 'Bold', 18);
      add(`tile:${t[0]}`, x, yy, tw, TH, (c) => {
        hard(c, x, yy, tw, TH, { sh: 5 });
        T(c, t[0], x + 16, yy + 25, { size: 12, w: 'Bold', color: BR.red });
        T(c, v.text, x + 16, yy + 62, { size: v.size, w: 'Bold', color: BR.ink });
        if (t[2]) { c.font = F(v.size, 'Bold'); const vw = c.measureText(v.text).width; T(c, t[2], x + 16 + vw + 8, yy + 62, { size: 17, w: 'Med', color: BR.ink }); }
        if (t[3]) { const s = fitText(c, t[3], tw - 32, 12, 'Reg', 9); T(c, s.text, x + 16, yy + 86, { size: s.size, w: 'Reg', color: BR.abu }); }
      });
    });
    if (roles.length) {
      const rx = tiles.length ? PAD + TW + 20 : PAD, rw = W - PAD - rx, n = Math.max(roles.length, 6), cw = (rw - 32 - (n - 1) * 8) / n, ch = PH - 56, maxM = Math.max(...roles.map((r) => r.matches));
      add('role', rx, top3, rw, PH, (c) => {
        hard(c, rx, top3, rw, PH, { sh: 5 });
        T(c, 'STATISTIK ROLE HERO', rx + 16, top3 + 28, { size: 13, w: 'Bold', color: BR.red });
        if (data.roleMain) { const s = fitText(c, data.roleMain, rw - 260, 13, 'Med', 10); T(c, s.text, rx + rw - 16, top3 + 28, { size: s.size, w: 'Med', color: BR.abu, align: 'right' }); }
        roles.forEach((r, i) => {
          const x = rx + 16 + i * (cw + 8), yy = top3 + 42, main = data.roleMainKey === r.key;
          c.fillStyle = BR.yellow; c.fillRect(x, yy, cw, ch);
          const fh = Math.max(ch * 0.14, ch * (r.matches / maxM)); c.fillStyle = BR.orange; c.fillRect(x, yy + ch - fh, cw, fh);
          c.lineWidth = main ? 4 : 2.5; c.strokeStyle = BR.ink; c.strokeRect(x, yy, cw, ch);
          roleIcon(c, r.key, x + cw / 2, yy + 32, 19);
          T(c, ROLE[r.key][0], x + cw / 2, yy + 74, { size: 13, w: 'Bold', color: BR.ink, align: 'center' });
          T(c, kompak(r.matches), x + cw / 2, yy + 100, { size: 20, w: 'Bold', color: BR.ink, align: 'center' });
          if (ada(r.winRate)) T(c, pct(r.winRate), x + cw / 2, yy + 122, { size: 13, w: 'Bold', color: BR.ink, align: 'center' });
        });
      });
    }
    if (seri.length) {
      const sy = top3 + PH + (PH ? 20 : 0), n = Math.max(seri.length, 6), cw = (IW2 - 32 - (n - 1) * 8) / n;
      add('seri', PAD, sy, IW2, seriH, (c) => {
        hard(c, PAD, sy, IW2, seriH, { sh: 5 });
        T(c, 'SERI LANGKA & KOLABORASI', PAD + 16, sy + 28, { size: 13, w: 'Bold', color: BR.red });
        if (data.seriInfo) T(c, data.seriInfo, PAD + IW2 - 16, sy + 28, { size: 13, w: 'Med', color: BR.abu, align: 'right' });
        seri.forEach((s, i) => {
          const x = PAD + 16 + i * (cw + 8), yy = sy + 42;
          c.fillStyle = s.warna || BR.yellow; c.fillRect(x, yy, cw, 76); c.lineWidth = 2.5; c.strokeStyle = BR.ink; c.strokeRect(x, yy, cw, 76);
          const l = fitText(c, s.label || '', cw - 12, 14, 'Bold', 9); T(c, l.text, x + cw / 2, yy + 32, { size: l.size, w: 'Bold', color: BR.ink, align: 'center' });
          T(c, `x${s.n ?? 1}`, x + cw / 2, yy + 62, { size: 20, w: 'Bold', color: BR.ink, align: 'center' });
        });
      });
    }
    y += B3H;
  }

  // 4. skin: grid 12 kolom (maks 48) di atas kolase seni skin
  const skAll = [...(data.skins || [])].map((s, i) => ({ ...s, _i: i }));
  skAll.sort((a, b) => ((RARITY[b.rarity]?.o || 0) - (RARITY[a.rarity]?.o || 0)) || a._i - b._i);
  // semua skin tier Exquisite ke atas ikut tampil (mis. Legend 18 = 18 tampil), minimal 48, maksimal 72 (kelipatan 12 kolom)
  const nTop = skAll.filter((s) => (RARITY[s.rarity]?.o || 0) >= 4).length, capSkin = Math.min(72, Math.max(48, Math.ceil(nTop / 12) * 12));
  const sk = skAll.slice(0, capSkin), totalSkin = ada(data.skinCount) ? Number(data.skinCount) : skAll.length;
  const hargaTxt = sale?.harga?.tampil || '';
  if (sk.length || sale) {
    const BHd = 56, cols = 12, g = 10, tw = (IW2 - (cols - 1) * g) / cols, th3 = Math.round(tw * 205 / 146), rows = Math.ceil(sk.length / cols);
    const gridH = sk.length ? BHd + 16 + rows * th3 + (rows - 1) * g : 0, saleH = sale ? 190 : 0, B4H = 28 + gridH + (sale && sk.length ? 28 : 0) + saleH + 30, y4 = y;
    add('band4', 0, y4, W, B4H, (c) => { drawKolase(c, sk.map((s) => s.image), y4, B4H); c.fillStyle = BR.ink; c.fillRect(0, y4, W, 4); c.fillRect(0, y4 + B4H - 4, W, 4); }, true);
    let cy = y4 + 28;
    if (sk.length) {
      const rc = data.rarityCount ? Object.keys(RARITY).filter((k) => ada(data.rarityCount[k]) && Number(data.rarityCount[k]) > 0).sort((a, b) => RARITY[b].o - RARITY[a].o) : [], ty = cy;
      add('skin-judul', PAD, ty, IW2, BHd, (c) => {
        hard(c, PAD, ty, IW2, BHd, { sh: 5 });
        T(c, 'KOLEKSI SKIN UNGGULAN', PAD + 20, ty + 36, { size: 19, w: 'Bold', color: BR.ink });
        c.font = F(19, 'Bold'); const w1 = c.measureText('KOLEKSI SKIN UNGGULAN').width, lab = `${sk.length} / ${nf(totalSkin)} Permanen`; c.font = F(13, 'Bold'); const w2 = c.measureText(lab).width + 28, px0 = PAD + 20 + w1 + 16;
        c.fillStyle = BR.yellow; c.fillRect(px0, ty + 13, w2, 30); c.lineWidth = 2.5; c.strokeStyle = BR.ink; c.strokeRect(px0, ty + 13, w2, 30); T(c, lab, px0 + w2 / 2, ty + 33, { size: 13, w: 'Bold', color: BR.ink, align: 'center' });
        if (rc.length) {
          c.font = F(13, 'Bold'); const ws = rc.map((k) => c.measureText(`${RARITY[k].n} ${data.rarityCount[k]}`).width + 40), gap = 8; let x = PAD + IW2 - 16 - (ws.reduce((a, b) => a + b, 0) + gap * (rc.length - 1));
          rc.forEach((k, i) => { c.fillStyle = BR.yellow; c.fillRect(x, ty + 13, ws[i], 30); c.lineWidth = 2.5; c.strokeStyle = BR.ink; c.strokeRect(x, ty + 13, ws[i], 30); c.fillStyle = RARITY[k].c; c.beginPath(); c.arc(x + 16, ty + 28, 6, 0, 7); c.fill(); c.lineWidth = 2; c.stroke(); T(c, `${RARITY[k].n} ${data.rarityCount[k]}`, x + 30, ty + 33, { size: 13, w: 'Bold', color: BR.ink }); x += ws[i] + gap; });
        }
      });
      cy += BHd + 16;
      const gy = cy;
      sk.forEach((s, i) => {
        const x = PAD + (i % cols) * (tw + g), yy = gy + Math.floor(i / cols) * (th3 + g), o = RARITY[s.rarity]?.o || 0;
        add(`skin${i}`, x, yy, tw, th3, (c) => {
          c.fillStyle = BR.ink; c.fillRect(x + 5, yy + 5, tw, th3);
          c.save(); c.beginPath(); c.rect(x, yy, tw, th3); c.clip();
          if (s.image) coverAtas(c, s.image, x, yy, tw, th3);
          else { const gr = c.createLinearGradient(x, yy, x + tw, yy + th3); gr.addColorStop(0, RARITY[s.rarity]?.c || '#6f8fd6'); gr.addColorStop(1, '#14307a'); c.fillStyle = gr; c.fillRect(x, yy, tw, th3); T(c, ((s.hero || '?')[0] || '?').toUpperCase(), x + tw / 2, yy + th3 * 0.6, { size: 64, w: 'Bold', color: '#fff', align: 'center', alpha: 0.4 }); }
          const sh = c.createLinearGradient(0, yy + th3 - 46, 0, yy + th3); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.92)'); c.fillStyle = sh; c.fillRect(x, yy + th3 - 46, tw, 46);
          if (o) {
            // penanda tier yang jelas: wash warna dari atas, pita tebal (tier tinggi lebih tebal), dan label tier
            const rc2 = RARITY[s.rarity].c, hi = o >= 4;
            const wash = c.createLinearGradient(0, yy, 0, yy + th3 * (hi ? 0.5 : 0.3)); wash.addColorStop(0, rc2); wash.addColorStop(1, 'rgba(0,0,0,0)');
            c.save(); c.globalAlpha = hi ? 0.55 : 0.32; c.fillStyle = wash; c.fillRect(x, yy, tw, th3); c.restore();
            c.fillStyle = rc2; c.fillRect(x, yy, tw, hi ? 11 : 8);
            if (o >= 3) { c.font = F(9, 'Bold'); const lw = c.measureText(RARITY[s.rarity].t).width + 10; c.fillStyle = BR.ink; c.fillRect(x, yy + (hi ? 11 : 8), lw, 15); T(c, RARITY[s.rarity].t, x + 5, yy + (hi ? 11 : 8) + 11, { size: 9, w: 'Bold', color: rc2 }); }
          }
          const a = fitText(c, bersihNama(s.name || `Skin #${s.id ?? ''}`, `Skin #${s.id ?? ''}`), tw - 8, 11, 'Bold', 7); T(c, a.text, x + tw / 2, yy + th3 - 17, { size: a.size, w: 'Bold', color: '#fff', align: 'center' });
          if (s.hero) { const b = fitText(c, bersihNama(s.hero, ''), tw - 8, 9, 'Reg', 7); T(c, b.text, x + tw / 2, yy + th3 - 5, { size: b.size, w: 'Reg', color: '#dfe8ff', align: 'center' }); }
          c.restore(); c.lineWidth = 3; c.strokeStyle = BR.ink; c.strokeRect(x + 1.5, yy + 1.5, tw - 3, th3 - 3);
          if (o >= 2) { c.lineWidth = o >= 4 ? 4 : 2.5; c.strokeStyle = RARITY[s.rarity].c; c.strokeRect(x + 4.5, yy + 4.5, tw - 9, th3 - 9); }   // bingkai dalam berwarna tier
        });
      });
      cy += rows * th3 + (rows - 1) * g + (sale ? 28 : 0);
    }
    // 5. panel harga (hanya poster jual)
    if (sale) {
      const pw = 1000, ph = 160, px = Math.round((W - pw) / 2), py = cy, harga = hargaTxt;
      add('forsale', px, py, pw, ph, (c) => {
        hard(c, px, py, pw, ph, { fill: BR.yellow, sh: 8, bw: 4 });
        T(c, 'STATUS', px + 34, py + 44, { size: 14, w: 'Bold', color: BR.ink });
        T(c, 'FOR SALE', px + 34, py + 96, { size: 38, w: 'Bold', color: BR.red });
        if (sale.nego) { c.fillStyle = BR.ink; c.fillRect(px + 34, py + 112, 92, 28); T(c, 'NEGO', px + 80, py + 133, { size: 17, w: 'Bold', color: BR.yellow, align: 'center' }); }
        if (harga) {
          T(c, 'HARGA AKUN', px + pw / 2, py + 40, { size: 14, w: 'Bold', color: BR.ink, align: 'center' });
          const f = fitText(c, harga, 440, 62, 'Bold', 28); T(c, f.text, px + pw / 2, py + 112, { size: f.size, w: 'Bold', color: BR.ink, align: 'center' });
        }
        const info = [ada(data.skinCount) ? `${nf(data.skinCount)} Skin` : '', ada(data.heroCount) ? `${nf(data.heroCount)} Hero` : '', rankText(data.rankHigh || data.rankNow)].filter(Boolean).slice(0, 3);
        info.forEach((s, i) => { const t2 = fitText(c, s, 250, 18, 'Bold', 11); T(c, t2.text, px + pw - 34, py + 58 + i * 30, { size: t2.size, w: 'Bold', color: BR.ink, align: 'right' }); });
      });
      cy += ph;
    }
    y += B4H;
  }

  // 6. footer
  const now = opt.now || new Date();
  const wib = new Date(now.getTime() + 7 * 3600e3).toISOString().replace('T', ' ').slice(0, 16);
  const kiri = sk.length ? `Menampilkan ${sk.length} dari ${nf(totalSkin)} Skin Permanen${data.usiaAkun?.sejak ? ` · Daftar Est. ${data.usiaAkun.sejak}` : ''}` : `Dibuat ${wib} WIB`;
  const kanan = [wm || '', sk.length ? `${wib} WIB` : ''].filter(Boolean).join('  ·  ');
  const kontak = sale?.kontak ? `Kontak: ${bersihNama(sale.kontak, '').slice(0, 60)}` : '';
  const fy = y, fh = kontak ? 84 : 54;
  add('footer', PAD, fy + 8, IW2, fh - 8, (c) => {
    T(c, fitText(c, kiri, IW2 - 460, 14, 'Reg', 10).text, PAD, fy + 34, { size: 14, w: 'Med', color: BR.abu });
    if (kanan) T(c, kanan, W - PAD, fy + 34, { size: 14, w: 'Med', color: BR.abu, align: 'right' });
    if (kontak) T(c, fitText(c, kontak, IW2, 20, 'Bold', 12).text, PAD, fy + 68, { size: 20, w: 'Bold', color: BR.ink });
  });
  y += fh;

  // ---------- gambar ----------
  const H = Math.ceil(y);
  const cv = createCanvas(W, H), ctx = cv.getContext('2d');
  ctx.fillStyle = BR.cream; ctx.fillRect(0, 0, W, H);
  for (const fn of ops) fn(ctx);
  if (wm && opt.ubin) { // watermark ubin diagonal (opsional, mati secara bawaan)
    ctx.save(); ctx.globalAlpha = 0.11; ctx.fillStyle = '#000'; ctx.font = F(34, 'Bold'); ctx.textAlign = 'center';
    ctx.rotate(-Math.PI / 7);
    for (let yy = -200; yy < H + W; yy += 230) for (let xx = -W; xx < W * 1.8; xx += 470) ctx.fillText(wm, xx + ((yy / 230) % 2 ? 235 : 0), yy);
    ctx.restore();
  }
  return { buffer: cv.toBuffer('image/jpeg', 92), width: W, height: H, boxes, tema };
}

/** Hasil stalk() (Library/Stalk/mlbb.js) -> data poster. */
export function dariStalk(res, extra = {}) {
  const p = res.profile || {}, s = res.stats || {}, by = s.byMode || {};
  // role: jumlah match + win rate per role (role utama hero = label pertama dari server)
  const agg = {};
  for (const h of s.heroes || []) {
    const k = roleKey((h.roles || [])[0]); if (!k || !(h.matches > 0)) continue;
    agg[k] = agg[k] || { key: k, matches: 0, wins: 0 }; agg[k].matches += h.matches; agg[k].wins += h.wins || 0;
  }
  const roles = ['fighter', 'mm', 'assn', 'tank', 'mage', 'supp'].filter((k) => agg[k]).map((k) => ({ key: k, matches: agg[k].matches, winRate: Number(((agg[k].wins / agg[k].matches) * 100).toFixed(1)) }));
  const totalRole = roles.reduce((a, r) => a + r.matches, 0), mainRole = [...roles].sort((a, b) => b.matches - a.matches)[0];
  // C+R+B = gabungan Classic + Ranked + Brawl
  const crb = ['classic', 'ranked', 'brawl'].map((k) => by[k]).filter(Boolean), crbM = crb.reduce((a, m) => a + (m.matches || 0), 0), crbW = crb.reduce((a, m) => a + (m.wins || 0), 0);
  // rarity & painted dari data koleksi server (lebih akurat daripada menghitung dari 50 skin yang tampil)
  const q = p.collection?.qualities || {}, qSum = Object.values(q).reduce((a, b) => a + (Number(b) || 0), 0);
  const rarityCount = qSum > 0 ? { legend: q.legend, grand: q.grand, exquisite: q.exquisite, deluxe: q.deluxe, exceptional: q.exceptional, common: q.common } : null;
  const painted = qSum > 0 && Number(p.skinCount) > qSum ? Number(p.skinCount) - qSum : 0;
  return {
    roleId: res.roleId, zoneId: res.zoneId, name: p.name || res.topup?.nickname, level: p.level, region: p.countryCode ? String(p.countryCode).toUpperCase() : '',
    squad: p.nameDisplay, followers: p.followers, likes: p.likes,
    rankNow: rankInfo(p.rankLevel) || p.rank?.fullName, rankHigh: rankInfo(p.highestRankPoints) || extra.rankHigh,
    collection: p.collection ? { level: p.collection.level, points: p.collection.points, tier: extra.kolektorTier } : null,
    skinCount: p.skinCount, heroCount: p.heroCount, totalMatches: s.totalMatches, painted, rarityCount,
    winRateRanked: by.ranked?.winRate, rankedMatches: by.ranked?.matches, winRateCRB: crbM > 0 ? Number(((crbW / crbM) * 100).toFixed(2)) : null,
    kda: s.avg?.kda, mvp: s.mvp,
    roles, roleMainKey: mainRole?.key, roleMain: mainRole && totalRole ? `Main: ${ROLE[mainRole.key][0]} (${((mainRole.matches / totalRole) * 100).toFixed(1)}% Match)` : '',
    topHeroes: (s.topHeroes || []).map((h) => ({ ...h, icon: extra.heroIcons?.[h.heroName] || null, skinName: extra.heroSkins?.[h.heroName] || '' })),
    skins: (p.skins || []).map((id) => ({ id })), ...extra.data,
  };
}

export default { renderPoster, dariStalk, cekTabrakan, bersihNama, rankInfo, WATERMARK };
