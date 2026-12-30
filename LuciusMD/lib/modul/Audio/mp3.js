/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Semua audio lagu / hasil edit dikirim sebagai pesan AUDIO MP3 (pemutar musik WhatsApp, bukan dokumen, bukan voice note). Voice note hanya untuk suara Mora.
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { ff } from '../Stiker/stk-core.js';

const isMp3 = (b) => b.length > 3 && (b.toString('latin1', 0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) === 0x02));

async function toMp3(buffer) {
  const base = path.join(os.tmpdir(), `mora-mp3-${crypto.randomBytes(6).toString('hex')}`);
  try {
    fs.writeFileSync(`${base}.bin`, buffer);
    await ff(['-i', `${base}.bin`, '-vn', '-c:a', 'libmp3lame', '-b:a', '192k', `${base}.mp3`], { timeout: 120_000 });
    return fs.readFileSync(`${base}.mp3`);
  } finally { fs.rmSync(`${base}.bin`, { force: true }); fs.rmSync(`${base}.mp3`, { force: true }); }
}

/** Isi pesan untuk ctx.send. Sumber bukan MP3 diubah dulu; kalau gagal, tetap dikirim sebagai pesan audio dengan format aslinya (nama & mimetype jujur). */
export async function mp3Message(buffer, name = 'lagu', original = { mime: 'audio/mp4', ext: 'm4a' }) {
  const clean = String(name || 'lagu').replace(/\.(mp3|m4a|ogg|opus|wav)$/i, '').replace(/[\\/:*?"<>|]/g, '_').slice(0, 100);
  let out = buffer;
  if (!isMp3(out)) { try { out = await toMp3(out); } catch (e) { console.log('[MP3]', e?.message || e); return { audio: buffer, mimetype: original.mime, fileName: `${clean}.${original.ext}`, ptt: false }; } }
  return { audio: out, mimetype: 'audio/mpeg', fileName: `${clean}.mp3`, ptt: false };
}
