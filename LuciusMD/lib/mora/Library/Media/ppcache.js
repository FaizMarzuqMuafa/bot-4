/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Foto profil WhatsApp (bot / owner) -> JPEG persegi kecil, di-cache sebentar. Dipakai header menu & kartu .owner.
import { safeFetch } from '../Core/Jaringan/safefetch.js';
import { userPart, pnJid } from '../Core/identity.js';

const cache = new Map();   // kunci -> { at, buf }
let sharp = null;
try { sharp = (await import('sharp')).default; } catch { /* tanpa sharp: foto tidak bisa dikecilkan */ }

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

/** JID dari nomor / jid (device & LID dibuang jadi nomor biasa bila bisa) */
export const ppJid = (x) => (String(x).includes('@') ? `${userPart(x)}@${String(x).split('@')[1]}` : pnJid(x));

const pending = new Map();   // key -> Promise (permintaan yang sama tidak dikirim dua kali)
async function loadProfile(sock, jid, key, size, quality) {
  let buf = null;
  try {
    const url = await withTimeout(sock.profilePictureUrl(ppJid(jid), 'image'), 4000);
    if (url) {
      const r = await safeFetch(url, { timeout: 5000, maxBytes: 3 * 1024 * 1024 });
      if (r.status >= 200 && r.status < 300 && r.buffer.length) buf = await sharp(r.buffer).rotate().resize(size, size, { fit: 'cover' }).jpeg({ quality }).toBuffer();
    }
  } catch { /* tanpa foto -> pemanggil memakai cadangan */ }
  cache.set(key, { at: Date.now(), buf });
  if (cache.size > 100) cache.delete(cache.keys().next().value);
  return buf;
}

/** Foto profil JPEG (size x size) atau null (tidak ada foto / privasi / gagal).
 *  staleOk: cache yang sudah lewat ttl tetap langsung dipakai (tanpa menunggu), lalu diperbarui diam-diam di belakang. */
export async function profileJpeg(sock, jid, { size = 300, ttl = 10 * 60_000, quality = 80, staleOk = false } = {}) {
  if (!sock?.profilePictureUrl || !jid || !sharp) return null;
  const key = `${ppJid(jid)}:${size}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.buf;
  const job = pending.get(key) || (pending.set(key, loadProfile(sock, jid, key, size, quality).finally(() => pending.delete(key))), pending.get(key));
  if (hit && staleOk) { job.catch(() => {}); return hit.buf; }
  return job;
}
export const clearPpCache = () => cache.clear();

/** Kecilkan JPEG/PNG apa pun jadi JPEG persegi (untuk thumbnail lokasi). */
export async function squareJpeg(buf, size = 300) {
  if (!buf || !sharp) return buf || null;
  try { return await sharp(buf).rotate().resize(size, size, { fit: 'cover' }).jpeg({ quality: 80 }).toBuffer(); } catch { return null; }
}

/** Foto untuk kutipan "WhatsApp Status": foto profil pengirim, kalau tidak ada foto bot. Ditunggu maks 2 dtk (sisanya lanjut di belakang & di-cache). */
export async function quoteThumbFor(sock, ctx) {
  const opt = { size: 200, ttl: 30 * 60_000, quality: 70, staleOk: true };
  const get = async () => {
    const ids = [...new Set([...(ctx.sender?.ids || []), ctx.senderMention].filter(Boolean))].sort((a, b) => String(a).endsWith('@lid') - String(b).endsWith('@lid'));
    for (const id of ids.slice(0, 2)) { const b = await profileJpeg(sock, id, opt); if (b) return b; }
    return sock.user?.id ? profileJpeg(sock, sock.user.id, opt) : null;
  };
  let timer;
  try { return (await Promise.race([get(), new Promise((r) => { timer = setTimeout(() => r(null), 2000); })])) || undefined; }
  catch { return undefined; } finally { clearTimeout(timer); }
}
