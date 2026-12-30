/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Pengunduh gambar untuk poster .stalkml: safeFetch (anti-SSRF), timeout 8 dtk, cache disk 7 hari (Database/mlcache), maks 8 unduhan paralel.
// Satu gambar gagal = null (poster memakai tile cadangan), tidak pernah melempar error ke pemanggil.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { loadImage } from '@napi-rs/canvas';
import { safeFetch } from '../Core/Jaringan/safefetch.js';
import { DATA_DIR } from '../Core/paths.js';

const CACHE = path.join(DATA_DIR, 'mlcache');
const TTL = 7 * 24 * 3600e3;

/** URL -> Image (atau null bila gagal). */
export async function ambilGambar(url) {
  if (!url || !/^https?:\/\//i.test(String(url))) return null;
  try {
    fs.mkdirSync(CACHE, { recursive: true });
    const f = path.join(CACHE, crypto.createHash('sha1').update(String(url)).digest('hex'));
    if (fs.existsSync(f) && Date.now() - fs.statSync(f).mtimeMs < TTL) return await loadImage(fs.readFileSync(f));
    const r = await safeFetch(url, { timeout: 8000, maxBytes: 6 * 1024 * 1024 });
    if (r.status < 200 || r.status >= 300) return null;
    const img = await loadImage(r.buffer);   // CDN sering membalas image/jpeg sebagai octet-stream: biarkan decoder yang menentukan, bukan header mime
    fs.writeFileSync(f, r.buffer);
    return img;
  } catch { return null; }
}

/** Daftar URL -> daftar Image/null (urutan sama), maks 8 paralel. */
export async function ambilBanyak(urls, batas = 8) {
  const out = new Array(urls.length).fill(null);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(batas, urls.length) }, async () => {
    while (i < urls.length) { const k = i++; out[k] = await ambilGambar(urls[k]); }
  }));
  return out;
}

export default { ambilGambar, ambilBanyak };
