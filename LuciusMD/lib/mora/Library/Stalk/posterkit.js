/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Stalk/posterkit.js — alat gambar bersama untuk poster stalk baru (.stalkbs, .stalkhok): font Poppins, teks, kotak kaca, cover, acak berbenih.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GlobalFonts } from '@napi-rs/canvas';
import { bersihNama } from './mlposter.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const FONT_DIRS = [path.resolve(DIR, '../../Assets/Fonts'), '/usr/share/fonts/truetype/google-fonts', '/usr/share/fonts/truetype/poppins'];
const FAM = { Reg: 'MoraKReg', Med: 'MoraKMed', Bold: 'MoraKBold' };
let fontOk = false;
export function daftarFont() {
  if (fontOk) return; fontOk = true;
  for (const [file, nama] of [['Poppins-Regular.ttf', FAM.Reg], ['Poppins-Medium.ttf', FAM.Med], ['Poppins-Bold.ttf', FAM.Bold]]) {
    for (const d of FONT_DIRS) { const f = path.join(d, file); if (fs.existsSync(f)) { try { GlobalFonts.registerFromPath(f, nama); } catch { /* font sistem */ } break; } }
  }
}
export const F = (size, w = 'Bold') => `${size}px ${FAM[w]}, "Noto Sans CJK SC", "DejaVu Sans", sans-serif`;
export const nf = (v) => Number(v).toLocaleString('id-ID');
export const ada = (v) => v !== null && v !== undefined && v !== '' && !Number.isNaN(Number(v));
export const wibStr = (d) => new Date(d.getTime() + 7 * 3600e3).toISOString().replace('T', ' ').slice(0, 16);
/** Nama pemain -> aman digambar: huruf matematika/bergaya (𝕲𝖍𝖔𝖘𝖙) diubah ke huruf biasa (NFKC), karakter yang tidak ada di font dibuang. */
export const namaAman = (s, fb = 'Pemain') => bersihNama(String(s ?? '').normalize('NFKC'), fb, F(30, 'Bold'));

export function rng(seed) { let a = (Number(seed) || 1) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function fitText(ctx, text, maxW, size, w = 'Bold', min = 14) {
  let s = size; ctx.font = F(s, w);
  while (s > min && ctx.measureText(text).width > maxW) { s -= 1; ctx.font = F(s, w); }
  let t = String(text);
  while (t.length > 1 && ctx.measureText(t).width > maxW) t = t.slice(0, -1);
  if (t.length < String(text).length) t = `${t.slice(0, -1)}…`;
  return { text: t, size: s };
}
export function T(ctx, text, x, y, { size = 22, w = 'Reg', color = '#fff', align = 'left', alpha = 1 } = {}) {
  ctx.save(); ctx.font = F(size, w); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = alpha; ctx.fillText(text, x, y); ctx.restore();
}
export function rr(ctx, x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + k, y); ctx.arcTo(x + w, y, x + w, y + h, k); ctx.arcTo(x + w, y + h, x, y + h, k); ctx.arcTo(x, y + h, x, y, k); ctx.arcTo(x, y, x + w, y, k); ctx.closePath();
}
export function glass(ctx, x, y, w, h, { r = 18, fill = 'rgba(14,14,20,0.82)', stroke = 'rgba(255,255,255,0.3)', glow = null, hi = 'rgba(255,255,255,0.08)' } = {}) {
  ctx.save();
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 24; }
  rr(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); ctx.shadowBlur = 0;
  const g = ctx.createLinearGradient(0, y, 0, y + h * 0.55); g.addColorStop(0, hi); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = stroke; ctx.stroke(); ctx.restore();
}
export function cover(ctx, img, x, y, w, h) { const s = Math.max(w / img.width, h / img.height), dw = img.width * s, dh = img.height * s; ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); }
export function contain(ctx, img, x, y, w, h) { const s = Math.min(w / img.width, h / img.height), dw = img.width * s, dh = img.height * s; ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); }
/** Chip berisi teks. Kembali lebar chip (untuk menyusun ke kanan). */
export function chip(ctx, text, x, y, { size = 22, h = 44, fill = 'rgba(255,255,255,0.1)', stroke = 'rgba(255,255,255,0.5)', color = '#fff', pad = 18 } = {}) {
  ctx.font = F(size, 'Bold'); const w = Math.ceil(ctx.measureText(text).width) + pad * 2;
  glass(ctx, x, y, w, h, { r: h / 2, fill, stroke }); T(ctx, text, x + pad, y + h / 2 + size * 0.35, { size, w: 'Bold', color }); return w;
}
