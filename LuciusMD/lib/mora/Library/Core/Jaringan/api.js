/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// api.js — SATU pembangun request untuk semua layanan luar. Alamat (base) dan key HANYA dibaca dari Setting/ / .setting
// (layanan.<nama>.base / .key / .mode); tidak ada URL layanan yang tertulis di kode.
//
//   mode 'langsung' (bawaan): key dikirim sesuai aturan layanan aslinya (header khusus / query / Bearer) — lihat NATIVE.
//   mode 'proxy'            : base = website proxy milikmu, key = token bot, dikirim sebagai "Authorization: Bearer <token>".
//                             Key asli layanan hanya ada di website proxy, bukan di bot.
//
//   const svc = service('theresav');
//   const { url, init } = svc.request('/api/x', { params: { q: 'a' }, headers: { Accept: 'x' }, method: 'GET' });
//   const res = await svc.fetch('/api/x', { params, timeout: 30_000 });   // fetch + pesan error disensor
//
// Pesan error yang keluar dari sini sudah disensor (base URL, key, token diganti •••) — lihat scrub() di setting.js.
import S, { scrub } from '../setting.js';

/** Cara tiap layanan menerima key bila mode 'langsung'. */
export const NATIVE = {
  theresav: { header: 'x-apikey' },
  imgbb: { query: 'key' },
  roblox: { header: 'x-api-key' },
  transkrip: { header: 'Authorization', bearer: true },
  ptero: { header: 'Authorization', bearer: true },
  nexray: { header: 'x-api-key' },
};

const trim = (u) => String(u ?? '').trim().replace(/\/+$/, '');

export function service(name) {
  const at = (f) => `layanan.${name}.${f}`;
  const base = trim(S(at('base')) || S(at('url')));
  const key = String(S(at('key')) ?? '').trim();
  const mode = String(S(at('mode')) || 'langsung').toLowerCase() === 'proxy' ? 'proxy' : 'langsung';
  const native = NATIVE[name] || {};
  const proxy = mode === 'proxy';

  /** Header lengkap untuk satu permintaan (key ikut bila ada). */
  const headers = (extra = {}) => {
    const h = { ...extra };
    if (!key) return h;
    if (proxy) h.Authorization = `Bearer ${key}`;
    else if (native.header) h[native.header] = native.bearer ? `Bearer ${key}` : key;
    return h;
  };
  /** Alamat lengkap. path boleh sudah berupa URL penuh (dipakai apa adanya). params: objek -> query string. */
  const url = (path = '', params = {}) => {
    const full = /^https?:\/\//i.test(path) ? path : `${base}${path && !String(path).startsWith('/') ? '/' : ''}${path}`;
    const u = new URL(full);
    for (const [k, v] of Object.entries(params || {})) if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, String(v));
    if (key && !proxy && native.query) u.searchParams.set(native.query, key);
    return u.toString();
  };
  /** Pembangun request: { url, init } siap dipakai fetch. */
  const request = (path = '', { params, headers: extra, method = 'GET', body, timeout = 30_000, signal } = {}) => ({
    url: url(path, params),
    init: { method, headers: headers(extra), ...(body !== undefined ? { body } : {}), signal: signal || AbortSignal.timeout(timeout) },
  });
  /** fetch + error disensor (alamat/key tidak pernah ikut di pesan). */
  const doFetch = async (path, opts = {}) => {
    const r = request(path, opts);
    try { return await fetch(r.url, r.init); }
    catch (e) { const err = new Error(scrub(e?.name === 'TimeoutError' || e?.name === 'AbortError' ? 'waktu habis' : (e?.cause?.code || e?.message || 'gagal terhubung'))); err.name = e?.name || 'Error'; err.code = e?.cause?.code; throw err; }
  };
  return { name, base, key, mode, proxy, ready: !!key, hasBase: !!base, headers, url, request, fetch: doFetch };
}

/** Alamat layanan lain (bukan base): apiUrl('roblox', 'users') -> layanan.roblox.users tanpa garis miring di ujung. */
export const apiUrl = (name, field = 'base') => trim(S(`layanan.${name}.${field}`));
/** Satu fungsi untuk dipakai langsung: buildRequest('theresav', '/x', { params }). */
export const buildRequest = (name, path, opts) => service(name).request(path, opts);
export { scrub };
