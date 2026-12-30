/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Gambar yang dikirim bot bisa diberi padding + sudut membulat (pakai sharp). config.menu.otherImagePad.enabled=false (bawaan sekarang) = gambar dikirim apa adanya.
import config from '../Core/config.js';
let sharp = null;
try { sharp = (await import('sharp')).default; } catch { /* tanpa sharp */ }
export const hasSharp = () => !!sharp;

/** Gambar -> ada ruang kosong di tepi + sudut membulat. Pengaturan: config.menu.otherImagePad (color, radius, side, vertical). */
export async function roundPad(input, { side, vertical, radius, color, width = 1280, format = 'jpeg' } = {}) {
  if (!sharp) return input;
  try {
    const cfg = config.menu.otherImagePad || config.menu.imagePad || {};
    if (cfg.enabled === false) return input;   // padding dimatikan: gambar dikirim APA ADANYA (tanpa resize / kompres ulang), tetap tajam
    const sidePx = Math.round(width * (side ?? cfg.side ?? 0.05));
    const vertPx = Math.round(width * (vertical ?? cfg.vertical ?? 0.05));
    const r = radius ?? cfg.radius ?? 40;
    const innerW = width - sidePx * 2;
    const inner = await sharp(input).rotate().resize({ width: innerW }).toBuffer();
    const { height: innerH } = await sharp(inner).metadata();
    const mask = Buffer.from(`<svg width="${innerW}" height="${innerH}"><rect width="${innerW}" height="${innerH}" rx="${r}" ry="${r}" fill="#fff"/></svg>`);
    const rounded = await sharp(inner).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
    const base = sharp({ create: { width, height: innerH + vertPx * 2, channels: 3, background: color || cfg.color || '#1f2c33' } })
      .composite([{ input: rounded, left: sidePx, top: vertPx }]);
    return format === 'png' ? base.png().toBuffer() : base.jpeg({ quality: 88 }).toBuffer();
  } catch (e) { console.log('[IMG] roundPad gagal:', e.message); return input; }
}

/** SVG (string) -> JPEG/PNG buffer */
export async function svgToImage(svg, { format = 'jpeg' } = {}) {
  if (!sharp) return null;
  const s = sharp(Buffer.from(svg), { density: 96 });
  return format === 'png' ? s.png().toBuffer() : s.jpeg({ quality: 90 }).toBuffer();
}
export async function resizeSquare(buf, size = 400) {
  if (!sharp) return buf;
  return sharp(buf).rotate().resize(size, size, { fit: 'cover' }).jpeg({ quality: 85 }).toBuffer();
}
export const toDataUri = (buf, mime = 'image/jpeg') => `data:${mime};base64,${Buffer.from(buf).toString('base64')}`;
export { sharp };
