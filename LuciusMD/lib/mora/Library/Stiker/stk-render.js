/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Gambar untuk stiker teks (lokal, tanpa API): brat, ttp, attp, meme, quote chat. Memakai @napi-rs/canvas + font di Mora/Assets/Fonts.
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import * as svg from './stk-render-svg.js';

import { FONTS_DIR as FONTS } from '../Core/assets.js';   // font diunduh dari link (assets/assetsmedia.js)
import S from '../Core/setting.js';
let cv = null, cvErr = null;
/** Muat @napi-rs/canvas. Gagal -> null (render.js otomatis pakai cadangan SVG/sharp); alasan aslinya disimpan di canvasError(). */
export async function getCanvas() {
  if (cv) return cv;
  if (cvErr) return null;
  let m;
  try { if (!S.bool('sistem.canvas', true)) throw new Error('dimatikan lewat Setting/sistem.js (sistem.canvas)'); m = await import('@napi-rs/canvas'); } catch (e) {
    cvErr = String(e?.message || e).split('\n')[0].slice(0, 200);
    return null;
  }
  try {
    m.GlobalFonts.registerFromPath(path.join(FONTS, 'Poppins-Bold.ttf'), 'MoraBold');
    m.GlobalFonts.registerFromPath(path.join(FONTS, 'Poppins-Medium.ttf'), 'MoraMedium');
    m.GlobalFonts.registerFromPath(path.join(FONTS, 'ComicRelief-Regular.ttf'), 'MoraComic');
  } catch { /* pakai font sistem */ }
  return (cv = m);
}
export const canvasError = () => cvErr;
export const rendererName = () => (cv ? 'canvas' : cvErr ? 'cadangan (sharp)' : 'belum dimuat');

const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim();

function wrapLines(g, text, maxW) {
  const w = (s) => g.measureText(s).width; const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      if (w(word) > maxW) {   // kata terlalu panjang: potong per huruf
        if (line) { out.push(line); line = ''; }
        let chunk = '';
        for (const ch of word) { if (w(chunk + ch) > maxW && chunk) { out.push(chunk); chunk = ch; } else chunk += ch; }
        line = chunk; continue;
      }
      const test = line ? `${line} ${word}` : word;
      if (w(test) <= maxW) line = test; else { out.push(line); line = word; }
    }
    out.push(line);
  }
  return out;
}

/** Ukuran font terbesar yang muat di kotak w x h */
function fitText(g, text, { w, h, font, max = 140, min = 20, lineH = 1.15 }) {
  const words = text.split(/\s+/).filter(Boolean);
  for (let size = max; size >= min; size -= 2) {
    g.font = `${size}px ${font}`;
    if (words.some((x) => g.measureText(x).width > w)) continue;
    const lines = wrapLines(g, text, w);
    if (lines.length * size * lineH <= h) return { size, lines, lineH };
  }
  g.font = `${min}px ${font}`;
  const lines = wrapLines(g, text, w).slice(0, Math.max(1, Math.floor(h / (min * lineH))));
  return { size: min, lines, lineH };
}

/* ---------- brat ---------- */
const BRAT_BG = { putih: '#ffffff', hijau: '#8ace00', hitam: '#111111', pink: '#ff8fc7', biru: '#7ab8ff' };
export const BRAT_COLORS = Object.keys(BRAT_BG);

export async function renderBrat(text, { bg = 'putih', size = 512 } = {}) {
  const c = await getCanvas(); const pad = Math.round(size * 0.055);
  if (!c) return svg.brat(clean(text).toLowerCase().slice(0, 200) || 'brat', { bg: BRAT_BG[bg] || BRAT_BG.putih, color: bg === 'hitam' ? '#f2f2f2' : '#111111', size });
  const canvas = c.createCanvas(size, size); const g = canvas.getContext('2d');
  g.fillStyle = BRAT_BG[bg] || BRAT_BG.putih; g.fillRect(0, 0, size, size);
  const t = clean(text).toLowerCase().slice(0, 200) || 'brat';
  const fit = fitText(g, t, { w: size - pad * 2, h: size - pad * 2, font: 'MoraMedium', max: Math.round(size * 0.3), min: Math.round(size * 0.06) });
  g.fillStyle = bg === 'hitam' ? '#f2f2f2' : '#111111'; g.textBaseline = 'top'; g.font = `${fit.size}px MoraMedium`;
  fit.lines.forEach((ln, i) => g.fillText(ln, pad, pad + i * fit.size * fit.lineH));
  return sharp(canvas.toBuffer('image/png')).blur(1.1).png().toBuffer();
}
/** Brat animasi: kata muncul satu per satu */
export async function renderBratFrames(text, opts = {}) {
  const words = clean(text).split(' ').slice(0, 14);
  const frames = [];
  for (let i = 1; i <= words.length; i++) frames.push(await renderBrat(words.slice(0, i).join(' '), opts));
  const last = frames.at(-1); for (let i = 0; i < 3; i++) frames.push(last);
  return frames;
}

/* ---------- ttp / attp ---------- */
const PALETTE = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00c7be', '#32ade6', '#5856d6', '#af52de', '#ff2d55'];
async function drawBig(text, color, size = 512) {
  const c = await getCanvas();
  if (!c) return svg.big(clean(text).slice(0, 120) || 'teks', color, size);
  const canvas = c.createCanvas(size, size); const g = canvas.getContext('2d');
  const t = clean(text).slice(0, 120) || 'teks'; const pad = 28;
  const fit = fitText(g, t, { w: size - pad * 2, h: size - pad * 2, font: 'MoraBold', max: 170, min: 30, lineH: 1.1 });
  g.font = `${fit.size}px MoraBold`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const total = fit.lines.length * fit.size * fit.lineH; let y = (size - total) / 2 + (fit.size * fit.lineH) / 2;
  for (const ln of fit.lines) {
    g.lineWidth = Math.max(6, fit.size / 7); g.strokeStyle = '#000000'; g.strokeText(ln, size / 2, y);
    g.fillStyle = color; g.fillText(ln, size / 2, y); y += fit.size * fit.lineH;
  }
  return canvas.toBuffer('image/png');
}
export const renderTtp = (text, color = PALETTE[Math.floor(Math.random() * PALETTE.length)]) => drawBig(text, color);
export async function renderAttpFrames(text) {
  const frames = []; const n = 8;
  for (let i = 0; i < n; i++) frames.push(await drawBig(text, PALETTE[(i * 2) % PALETTE.length]));
  return frames;
}

/* ---------- meme ---------- */
export async function renderMeme(imgBuf, top = '', bottom = '') {
  const c = await getCanvas(); const size = 512;
  if (!c) return svg.meme(imgBuf, clean(top).toUpperCase(), clean(bottom).toUpperCase());
  const base = await sharp(imgBuf, { animated: false, failOn: 'none' }).rotate().resize(size, size, { fit: 'cover' }).png().toBuffer();
  const canvas = c.createCanvas(size, size); const g = canvas.getContext('2d');
  g.drawImage(await c.loadImage(base), 0, 0, size, size);
  const draw = (txt, atTop) => {
    const t = clean(txt).toUpperCase(); if (!t) return;
    const pad = 20; const fit = fitText(g, t, { w: size - pad * 2, h: size * 0.3, font: 'MoraBold', max: 64, min: 20, lineH: 1.08 });
    g.font = `${fit.size}px MoraBold`; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineJoin = 'round';
    const total = fit.lines.length * fit.size * fit.lineH; let y = atTop ? pad : size - pad - total;
    for (const ln of fit.lines) {
      g.lineWidth = Math.max(5, fit.size / 6); g.strokeStyle = '#000'; g.strokeText(ln, size / 2, y);
      g.fillStyle = '#fff'; g.fillText(ln, size / 2, y); y += fit.size * fit.lineH;
    }
  };
  draw(top, true); draw(bottom, false);
  return canvas.toBuffer('image/png');
}

/* ---------- quote chat ---------- */
const NAME_COLORS = ['#ff7a8a', '#ffb454', '#8be28b', '#5fd1f9', '#b49bff', '#ff8fd0', '#f5e35c'];
export async function renderQuote({ name = 'User', text = '', avatar = null }) {
  const c = await getCanvas(); const W = 512; const AV = 64; const gap = 12; const padX = 18;
  const t = clean(text).slice(0, 400) || '...';
  if (!c) return svg.quote({ name: clean(name).slice(0, 22) || 'User', text: t, avatar });
  const bubbleX = AV + gap + 6, bubbleW = W - bubbleX - 6; const innerW = bubbleW - padX * 2;
  const probe = c.createCanvas(10, 10).getContext('2d');
  let font = 30, lines, lh;
  for (const f of [30, 26, 22, 19, 16]) { font = f; probe.font = `${f}px MoraMedium`; lines = wrapLines(probe, t, innerW); lh = Math.round(f * 1.28); if (lines.length * lh + 60 <= 480) break; }
  const maxLines = Math.floor(420 / lh); if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].replace(/.{0,2}$/, '…'); }
  const bubbleH = lines.length * lh + 22 + 36;
  const H = Math.max(bubbleH + 12, AV + 12);
  const canvas = c.createCanvas(W, H); const g = canvas.getContext('2d');
  // avatar
  const ax = 6, ay = 6; g.save(); g.beginPath(); g.arc(ax + AV / 2, ay + AV / 2, AV / 2, 0, Math.PI * 2); g.clip();
  let drew = false;
  if (avatar) { try { g.drawImage(await c.loadImage(await sharp(avatar, { failOn: 'none' }).resize(AV, AV, { fit: 'cover' }).png().toBuffer()), ax, ay, AV, AV); drew = true; } catch { /* pakai inisial */ } }
  if (!drew) { g.fillStyle = NAME_COLORS[name.length % NAME_COLORS.length]; g.fillRect(ax, ay, AV, AV); g.fillStyle = '#1b1b1b'; g.font = '34px MoraBold'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((name[0] || '?').toUpperCase(), ax + AV / 2, ay + AV / 2 + 2); }
  g.restore();
  // gelembung
  g.fillStyle = '#202c33'; g.beginPath();
  const r = 22, x = bubbleX, y = 6, w = bubbleW, h = bubbleH - 6;
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, 6); g.closePath(); g.fill();
  g.textAlign = 'left'; g.textBaseline = 'top';
  g.fillStyle = NAME_COLORS[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % NAME_COLORS.length]; g.font = '22px MoraBold';
  g.fillText(clean(name).slice(0, 22), x + padX, y + 12);
  g.fillStyle = '#e9edef'; g.font = `${font}px MoraMedium`;
  lines.forEach((ln, i) => g.fillText(ln, x + padX, y + 12 + 30 + i * lh));
  return canvas.toBuffer('image/png');
}
