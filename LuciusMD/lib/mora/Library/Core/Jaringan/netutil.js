/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Alat kecil untuk fitur yang mengambil data dari internet: fetchJSON dengan batas waktu, cache di memori, dan jeda.
// Dipakai fitur search / cek / hitung. Tanpa dependency tambahan (memakai fetch bawaan Node).

import { scrub } from '../setting.js';

/** Error yang pesannya aman ditampilkan langsung ke pengguna */
export class FriendlyError extends Error {
  constructor(message, status) { super(scrub(message)); this.name = 'FriendlyError'; this.status = status; }
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** GET lalu parse JSON. Gagal (jaringan / status bukan 2xx / bukan JSON) -> throw Error dengan .status bila ada. */
export async function fetchJSON(url, { timeout = 15_000, headers = {} } = {}) {
  const r = await fetch(url, { headers: { 'User-Agent': 'MoraBot/2.0 (+WhatsApp)', Accept: 'application/json', ...headers }, signal: AbortSignal.timeout(timeout) });
  if (!r.ok) { const e = new Error(`HTTP ${r.status}`); e.status = r.status; throw e; }
  return r.json();
}

const mem = new Map();   // kunci -> { at, value }
/** Simpan hasil `fn()` selama `ttl` ms. Kegagalan tidak disimpan. */
export async function cached(key, ttl, fn) {
  const hit = mem.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.value;
  const value = await fn();
  mem.set(key, { at: Date.now(), value });
  if (mem.size > 300) mem.delete(mem.keys().next().value);
  return value;
}
export const clearCache = () => mem.clear();

/** Title Case yang tetap menjaga singkatan wilayah (DKI, DI, NTB, NTT) */
export function titleCase(str = '') {
  const keep = new Set(['DKI', 'DI', 'NTB', 'NTT', 'TNI', 'RI']);
  return String(str).toLowerCase()
    .replace(/(^|[\s.(/-])([a-z])/g, (_, a, b) => a + b.toUpperCase())
    .split(/(\s+)/).map((w) => (keep.has(w.toUpperCase()) ? w.toUpperCase() : w)).join('');
}

/** Bungkus `run` command: FriendlyError tampil sebagai pesan peringatan biasa (bukan "terjadi kesalahan" umum) */
import { err as _err } from '../../Menu/ui.js';
export const safe = (run) => async (ctx) => {
  try { await run(ctx); } catch (e) { if (e instanceof FriendlyError) return ctx.reply(_err(e.message));
    if (/Cannot find (?:package|module)/.test(e?.message || '') && await (await import('../pasangpaket.js')).tawarkanPasang(ctx, e.message).catch(() => false)) return;
    throw e;
  }
};
