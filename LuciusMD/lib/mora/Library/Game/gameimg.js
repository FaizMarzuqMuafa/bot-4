/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Gambar soal game dijadikan kotak (1:1) tanpa memotong apa pun, supaya di chat tampil utuh tanpa perlu dibuka.
import fs from 'fs';
import config from '../Core/config.js';
let sharp = null;
try { sharp = (await import('sharp')).default; } catch { /* tanpa sharp: gambar dikirim apa adanya */ }

const SIZE = 1080;

export async function toSquare(input) {
  const background = config.menu.imagePad?.color || '#1f2c33';
  const image = await sharp(input).rotate().flatten({ background: '#ffffff' })
    .resize(SIZE, SIZE, { fit: 'contain', background }).jpeg({ quality: 90 }).toBuffer();
  const jpegThumbnail = await sharp(image).resize(96, 96).jpeg({ quality: 60 }).toBuffer();
  // width / height ikut dikirim: dipakai WhatsApp untuk menentukan bentuk pratinjau
  return { image, width: SIZE, height: SIZE, jpegThumbnail };
}

/** link gambar (atau path file lokal, mis. foto karakter buatan owner) -> isi pesan gambar kotak, atau null kalau gagal diunduh / diolah */
export async function squareImage(url) {
  if (!sharp) return null;
  try {
    if (!/^https?:\/\//i.test(String(url))) return await toSquare(fs.readFileSync(url));
    const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 8 * 1024 * 1024) throw new Error('gambar terlalu besar');
    return await toSquare(buf);
  } catch (e) { console.log('[GAME] gambar tidak bisa diolah:', e.message); return null; }
}
