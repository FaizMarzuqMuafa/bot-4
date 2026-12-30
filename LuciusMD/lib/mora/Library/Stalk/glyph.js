/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Stalk/glyph.js — cek apakah sebuah karakter BENAR-BENAR punya glyph di font yang terpasang di server (bukan kotak kosong "tofu").
// Cara: gambar karakter, bandingkan bitmap-nya dengan bitmap karakter yang pasti tidak ada (U+10FFFF / U+FFFF). Sama = tidak ada glyph.
// Hasil menyesuaikan font server (Poppins bawaan + font sistem apa pun yang ada), di-cache per (font, karakter).
import { createCanvas } from '@napi-rs/canvas';

let cv = null;
const cache = new Map(), refs = new Map();
function bitmap(font, ch) {
  cv ||= createCanvas(72, 72);
  const c = cv.getContext('2d');
  c.clearRect(0, 0, 72, 72); c.font = font; c.fillStyle = '#000'; c.textBaseline = 'alphabetic'; c.fillText(ch, 8, 50);
  const d = c.getImageData(0, 0, 72, 72).data;
  let h = 0; for (let i = 3; i < d.length; i += 4) h = (Math.imul(h, 31) + d[i]) | 0;
  return `${h}:${c.measureText(ch).width.toFixed(1)}`;
}
const TERLARANG = (c) => c < 0x20 || (c >= 0x7F && c <= 0x9F) || (c >= 0x200B && c <= 0x200F) || (c >= 0x202A && c <= 0x202E) || (c >= 0x2060 && c <= 0x206F) || (c >= 0xFE00 && c <= 0xFE0F) || (c >= 0xE000 && c <= 0xF8FF) || c === 0xFEFF || c >= 0xFFF0 && c <= 0xFFFF || c >= 0xE0000;
/** true bila karakter tampil dengan glyph asli pada `font` (string font canvas). Spasi dianggap ada. */
export function glyphAda(font, ch) {
  const c = ch.codePointAt(0);
  if (TERLARANG(c)) return false;
  if (c === 0x20) return true;
  const k = `${font}|${ch}`;
  if (cache.has(k)) return cache.get(k);
  if (!refs.has(font)) refs.set(font, new Set([bitmap(font, '\u{10FFFF}'), bitmap(font, '\uFFFF'), bitmap(font, '\u{10FFFE}')]));
  const ok = !refs.get(font).has(bitmap(font, ch));
  cache.set(k, ok); if (cache.size > 6000) cache.clear();
  return ok;
}
/** Buang karakter tanpa glyph dari teks. */
export const bersihGlyph = (font, text) => [...String(text ?? '')].filter((ch) => glyphAda(font, ch)).join('');

export default { glyphAda, bersihGlyph };
