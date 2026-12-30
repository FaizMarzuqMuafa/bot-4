/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Cadangan renderer gambar stiker TANPA @napi-rs/canvas: SVG -> PNG lewat sharp (sudah jadi dependency utama).
// Dipakai otomatis oleh render.js kalau @napi-rs/canvas gagal dimuat (mis. Termux / panel / arsitektur tanpa binary).
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

import { FONTS_DIR as FONTS } from '../Core/assets.js';   // font diunduh dari link (assets/assetsmedia.js)

// librsvg tidak bisa @font-face -> arahkan fontconfig ke Mora/Assets/Fonts supaya Poppins / Comic Relief dipakai
if (!process.env.FONTCONFIG_FILE) {
  try {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mora-fc-'));
    const conf = path.join(dir, 'fonts.conf');
    fs.writeFileSync(conf, `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><dir>${FONTS}</dir><cachedir>${dir}</cachedir></fontconfig>`);
    process.env.FONTCONFIG_FILE = conf;
  } catch { /* pakai font sistem */ }
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const FAM = { bold: { family: 'Poppins', weight: 700, k: 0.64 }, medium: { family: 'Poppins', weight: 500, k: 0.6 } };
const width = (s, size, f) => [...s].reduce((a, ch) => a + size * f.k * (/[ilIjt.,:;'!|]/.test(ch) ? 0.55 : /[mwMW@]/.test(ch) ? 1.35 : /[A-Z]/.test(ch) ? 1.08 : 1), 0);

function wrap(text, maxW, size, f) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      if (width(word, size, f) > maxW) {
        if (line) { out.push(line); line = ''; }
        let chunk = '';
        for (const ch of word) { if (width(chunk + ch, size, f) > maxW && chunk) { out.push(chunk); chunk = ch; } else chunk += ch; }
        line = chunk; continue;
      }
      const test = line ? `${line} ${word}` : word;
      if (width(test, size, f) <= maxW) line = test; else { out.push(line); line = word; }
    }
    out.push(line);
  }
  return out;
}

function fit(text, { w, h, f, max, min, lineH = 1.15 }) {
  const words = text.split(/\s+/).filter(Boolean);
  for (let size = max; size >= min; size -= 2) {
    if (words.some((x) => width(x, size, f) > w)) continue;
    const lines = wrap(text, w, size, f);
    if (lines.length * size * lineH <= h) return { size, lines, lineH };
  }
  const lines = wrap(text, w, min, f).slice(0, Math.max(1, Math.floor(h / (min * lineH))));
  return { size: min, lines, lineH };
}

const png = (svg) => sharp(Buffer.from(svg)).png().toBuffer();
const svgWrap = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const txt = (x, y, s, o) => `<text x="${x}" y="${y}" font-family="${o.family}" font-weight="${o.weight}" font-size="${o.size}" text-anchor="${o.anchor || 'start'}" dominant-baseline="${o.base || 'hanging'}" fill="${o.fill}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw}" stroke-linejoin="round" paint-order="stroke"` : ''}>${esc(s)}</text>`;

export async function brat(text, { bg, color, size = 512 }) {
  const f = FAM.medium; const pad = Math.round(size * 0.055);
  const fi = fit(text, { w: size - pad * 2, h: size - pad * 2, f, max: Math.round(size * 0.3), min: Math.round(size * 0.06) });
  const body = `<rect width="${size}" height="${size}" fill="${bg}"/>` + fi.lines.map((ln, i) => txt(pad, pad + i * fi.size * fi.lineH, ln, { ...f, size: fi.size, fill: color })).join('');
  return sharp(await png(svgWrap(size, size, body))).blur(1.1).png().toBuffer();
}

export async function big(text, color, size = 512) {
  const f = FAM.bold; const pad = 28;
  const fi = fit(text, { w: size - pad * 2, h: size - pad * 2, f, max: 170, min: 30, lineH: 1.1 });
  const total = fi.lines.length * fi.size * fi.lineH; let y = (size - total) / 2;
  const body = fi.lines.map((ln, i) => txt(size / 2, y + i * fi.size * fi.lineH, ln, { ...f, size: fi.size, fill: color, anchor: 'middle', stroke: '#000', sw: Math.max(6, fi.size / 7) })).join('');
  return png(svgWrap(size, size, body));
}

export async function meme(imgBuf, top, bottom) {
  const size = 512; const f = FAM.bold; const base = await sharp(imgBuf, { animated: false, failOn: 'none' }).rotate().resize(size, size, { fit: 'cover' }).png().toBuffer();
  let body = `<image href="data:image/png;base64,${base.toString('base64')}" width="${size}" height="${size}"/>`;
  const draw = (t, atTop) => {
    if (!t) return; const pad = 20; const fi = fit(t, { w: size - pad * 2, h: size * 0.3, f, max: 64, min: 20, lineH: 1.08 });
    const total = fi.lines.length * fi.size * fi.lineH; const y0 = atTop ? pad : size - pad - total;
    body += fi.lines.map((ln, i) => txt(size / 2, y0 + i * fi.size * fi.lineH, ln, { ...f, size: fi.size, fill: '#fff', anchor: 'middle', stroke: '#000', sw: Math.max(5, fi.size / 6) })).join('');
  };
  draw(top, true); draw(bottom, false);
  return png(svgWrap(size, size, body));
}

const NAME_COLORS = ['#ff7a8a', '#ffb454', '#8be28b', '#5fd1f9', '#b49bff', '#ff8fd0', '#f5e35c'];
export async function quote({ name, text, avatar }) {
  const W = 512; const AV = 64; const gap = 12; const padX = 18; const fm = FAM.medium; const fb = FAM.bold;
  const bubbleX = AV + gap + 6, bubbleW = W - bubbleX - 6; const innerW = bubbleW - padX * 2;
  let font = 30, lines, lh;
  for (const s of [30, 26, 22, 19, 16]) { font = s; lines = wrap(text, innerW, s, fm); lh = Math.round(s * 1.28); if (lines.length * lh + 60 <= 480) break; }
  const maxLines = Math.floor(420 / lh); if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].replace(/.{0,2}$/, '…'); }
  const bubbleH = lines.length * lh + 22 + 36; const H = Math.max(bubbleH + 12, AV + 12);
  const nameCol = NAME_COLORS[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % NAME_COLORS.length];
  const x = bubbleX, y = 6, w = bubbleW, h = bubbleH - 6;
  let body = '';
  let av = '';
  if (avatar) { try { const a = await sharp(avatar, { failOn: 'none' }).resize(AV, AV, { fit: 'cover' }).png().toBuffer(); av = `<clipPath id="c"><circle cx="${6 + AV / 2}" cy="${6 + AV / 2}" r="${AV / 2}"/></clipPath><image href="data:image/png;base64,${a.toString('base64')}" x="6" y="6" width="${AV}" height="${AV}" clip-path="url(#c)"/>`; } catch { av = ''; } }
  if (!av) av = `<circle cx="${6 + AV / 2}" cy="${6 + AV / 2}" r="${AV / 2}" fill="${NAME_COLORS[name.length % NAME_COLORS.length]}"/>` + txt(6 + AV / 2, 6 + AV / 2, (name[0] || '?').toUpperCase(), { ...fb, size: 34, fill: '#1b1b1b', anchor: 'middle', base: 'central' });
  body += av + `<path d="M${x + 22} ${y} H${x + w - 22} Q${x + w} ${y} ${x + w} ${y + 22} V${y + h - 22} Q${x + w} ${y + h} ${x + w - 22} ${y + h} H${x + 22} Q${x} ${y + h} ${x} ${y + h - 22} V${y + 6} Q${x} ${y} ${x + 6} ${y} Z" fill="#202c33"/>`;
  body += txt(x + padX, y + 12, name.slice(0, 22), { ...fb, size: 22, fill: nameCol });
  body += lines.map((ln, i) => txt(x + padX, y + 12 + 30 + i * lh, ln, { ...fm, size: font, fill: '#e9edef' })).join('');
  return png(svgWrap(W, H, body));
}
