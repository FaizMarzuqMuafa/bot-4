/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Ambil isi URL dengan AMAN (dipakai .get, .ssweb, .imagetoasci). Tanpa dependency tambahan (node:http/https bawaan).
// Perlindungan SSRF: alamat lokal/privat diblokir di DUA tempat —
//   1) sebelum koneksi: nama host terlarang (localhost, *.local, *.internal, tanpa titik) dan IP literal privat,
//   2) saat koneksi: setiap DNS lookup diperiksa lagi (jadi trik DNS rebinding tidak lolos) lewat opsi `lookup`.
// Redirect diikuti manual (maks 5) dan tiap lompatan diperiksa ulang. Ukuran respons & waktu dibatasi.
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import zlib from 'node:zlib';
import { FriendlyError } from './netutil.js';

/** HANYA untuk tes offline (server lokal / DNS palsu). Kode command tidak boleh menyentuh ini. */
export const testHooks = { allowPrivate: false, lookup: null, allowAddrs: new Set() };

const blockedAddr = (a) => isPrivateIp(a.address) && !testHooks.allowAddrs.has(a.address);
const BLOCKED_MSG = 'Alamat itu tidak diizinkan (jaringan internal / lokal).';

/* ---------- pemeriksaan alamat ---------- */
function privateV4(ip) {
  const p = ip.split('.').map(Number);
  if (p.length !== 4 || p.some((x) => !Number.isInteger(x) || x < 0 || x > 255)) return true;   // tidak valid -> anggap berbahaya
  const [a, b, c] = p;
  return a === 0 || a === 10 || a === 127
    || (a === 100 && b >= 64 && b <= 127)          // CGNAT
    || (a === 169 && b === 254)                    // link-local + metadata cloud
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 0 && c === 0)           // 192.0.0.0/24
    || (a === 192 && b === 0 && c === 2)           // TEST-NET-1
    || (a === 192 && b === 88 && c === 99)         // 6to4 relay
    || (a === 192 && b === 168)
    || (a === 198 && (b === 18 || b === 19))       // benchmark
    || (a === 198 && b === 51 && c === 100)
    || (a === 203 && b === 0 && c === 113)
    || a >= 224;                                   // multicast + cadangan + broadcast
}
/** "2001:db8::1" -> 8 grup 16-bit (null bila tidak valid) */
function groupsV6(ip) {
  let s = ip.toLowerCase().replace(/%.*$/, '');
  const v4 = s.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) { const o = v4[1].split('.').map(Number); s = s.slice(0, -v4[1].length) + ((o[0] << 8) | o[1]).toString(16) + ':' + ((o[2] << 8) | o[3]).toString(16); }
  const halves = s.split('::');
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(':') : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const fill = halves.length === 2 ? 8 - head.length - tail.length : 0;
  if (fill < 0 || (halves.length === 1 && head.length !== 8)) return null;
  const g = [...head, ...Array(fill).fill('0'), ...tail].map((x) => parseInt(x || '0', 16));
  return g.length === 8 && g.every((x) => Number.isInteger(x) && x >= 0 && x <= 0xffff) ? g : null;
}
const v4From = (hi, lo) => `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
function privateV6(ip) {
  const g = groupsV6(ip);
  if (!g) return true;
  if (g.every((x) => x === 0) || (g.slice(0, 7).every((x) => x === 0) && g[7] === 1)) return true;          // :: dan ::1
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) return privateV4(v4From(g[6], g[7]));          // ::ffff:a.b.c.d
  if (g.slice(0, 6).every((x) => x === 0)) return true;                                                       // ::a.b.c.d (usang)
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0)) return privateV4(v4From(g[6], g[7]));   // NAT64
  if (g[0] === 0x2002) return privateV4(v4From(g[1], g[2]));                                                  // 6to4
  if (g[0] === 0x2001 && g[1] === 0) return true;                                                             // Teredo
  if (g[0] === 0x2001 && g[1] === 0xdb8) return true;                                                         // dokumentasi
  return (g[0] & 0xfe00) === 0xfc00 || (g[0] & 0xffc0) === 0xfe80 || (g[0] & 0xffc0) === 0xfec0 || (g[0] & 0xff00) === 0xff00;   // ULA, link-local, site-local, multicast
}
export const isPrivateIp = (ip) => (net.isIPv4(ip) ? privateV4(ip) : net.isIPv6(ip) ? privateV6(ip) : true);

const BAD_HOST = /(^|\.)(localhost|local|localdomain|internal|intranet|lan|home|corp|private|home\.arpa)$/i;
/** Nama host yang jelas-jelas internal (tanpa DNS) */
export function badHostname(host) {
  const h = String(host || '').replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
  if (!h) return true;
  if (net.isIP(h)) return isPrivateIp(h);
  return BAD_HOST.test(h) || !h.includes('.');          // "redis", "db", "intranet" (tanpa titik) = nama internal
}

/** String -> URL http(s) yang valid, tanpa user:pass. Throw FriendlyError bila salah / terlarang (belum cek DNS). */
export function parseHttpUrl(input) {
  let s = String(input || '').trim().replace(/^<|>$/g, '');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'https://' + s;
  let u;
  try { u = new URL(s); } catch { throw new FriendlyError('URL tidak valid.'); }
  if (!/^https?:$/.test(u.protocol)) throw new FriendlyError('Hanya URL http / https yang didukung.');
  if (u.username || u.password) throw new FriendlyError('URL dengan user:password di dalamnya tidak diizinkan. Pakai opsi --auth (owner).');
  if (!testHooks.allowPrivate && badHostname(u.hostname)) throw new FriendlyError(BLOCKED_MSG);
  return u;
}

const lookupAll = (host) => new Promise((resolve, reject) => (testHooks.lookup || dns.lookup)(host, { all: true }, (e, a) => (e ? reject(e) : resolve(Array.isArray(a) ? a : [{ address: a, family: 4 }]))));
/** Cek URL + resolve DNS: tolak bila SALAH SATU alamatnya privat. Dipakai fitur yang mengirim URL ke layanan lain (.ssweb). */
export async function assertPublicUrl(input) {
  const u = parseHttpUrl(input);
  if (testHooks.allowPrivate || net.isIP(u.hostname.replace(/^\[|\]$/g, ''))) return u;
  let addrs;
  try { addrs = await lookupAll(u.hostname); } catch (e) { throw friendlyNetError(e); }
  if (!addrs.length || addrs.some(blockedAddr)) throw new FriendlyError(BLOCKED_MSG);
  return u;
}

/** `lookup` untuk http.request: tolak koneksi bila ada alamat privat (anti DNS-rebinding, dicek saat konek) */
function guardedLookup(hostname, options, cb) {
  if (typeof options === 'function') { cb = options; options = {}; }
  (testHooks.lookup || dns.lookup)(hostname, { ...options, all: true }, (err, addrs) => {
    if (err) return cb(err);
    const list = Array.isArray(addrs) ? addrs : [{ address: addrs, family: 4 }];
    if (!testHooks.allowPrivate && (!list.length || list.some(blockedAddr))) { const e = new FriendlyError(BLOCKED_MSG); e.code = 'EBLOCKED'; return cb(e); }
    if (options?.all) return cb(null, list);
    cb(null, list[0].address, list[0].family);
  });
}

/** Error jaringan -> pesan yang ramah (FriendlyError ditampilkan apa adanya) */
export function friendlyNetError(e, timeoutSec) {
  if (e instanceof FriendlyError) return e;
  const code = e?.code || e?.cause?.code || '';
  const name = e?.name || '';
  if (name === 'TimeoutError' || name === 'AbortError' || code === 'ABORT_ERR' || code === 'ETIMEDOUT' || code === 'UND_ERR_CONNECT_TIMEOUT') return new FriendlyError(`Server terlalu lama membalas${timeoutSec ? ` (batas ${timeoutSec} detik)` : ''}.`);
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return new FriendlyError('Alamat / domain tidak ditemukan.');
  if (code === 'ECONNREFUSED') return new FriendlyError('Koneksi ditolak server.');
  if (code === 'ECONNRESET' || code === 'EPIPE') return new FriendlyError('Koneksi diputus server.');
  if (/CERT|SSL|TLS|DEPTH_ZERO|SELF_SIGNED|ERR_TLS|UNABLE_TO_VERIFY/i.test(code) || /certificate|ssl|tls/i.test(e?.message || '')) return new FriendlyError('Sertifikat HTTPS server tidak valid.');
  return new FriendlyError(`Gagal terhubung: ${String(e?.message || e).slice(0, 120)}`);
}

const REDIRECT = new Set([301, 302, 303, 307, 308]);
const fmtMB = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(b % 1048576 ? 1 : 0)} MB` : `${Math.round(b / 1024)} KB`);

function once(url, { method, headers, body, timeout, maxBytes }) {
  return new Promise((resolve, reject) => {
    const mod = url.protocol === 'https:' ? https : http;
    let done = false;
    const fail = (e) => { if (!done) { done = true; reject(e); } };
    const req = mod.request(url, { method, headers, lookup: guardedLookup, signal: AbortSignal.timeout(timeout) }, async (res) => {
      try {
        const status = res.statusCode || 0;
        const hdr = res.headers;
        if (REDIRECT.has(status) && hdr.location) { res.resume(); done = true; return resolve({ status, statusText: res.statusMessage || '', headers: hdr, buffer: Buffer.alloc(0), redirect: hdr.location }); }
        const declared = Number(hdr['content-length'] || 0);
        if (declared > maxBytes && !hdr['content-encoding']) { res.destroy(); return fail(new FriendlyError(`Ukuran respons melebihi ${fmtMB(maxBytes)}.`)); }
        let src = res;
        const enc = String(hdr['content-encoding'] || '').toLowerCase();
        if (method !== 'HEAD' && enc) {
          const dec = /gzip/.test(enc) ? zlib.createGunzip() : /br/.test(enc) ? zlib.createBrotliDecompress() : /deflate/.test(enc) ? zlib.createInflate() : null;
          if (dec) { res.on('error', (e) => dec.destroy(e)); src = res.pipe(dec); }
        }
        const chunks = []; let size = 0;
        for await (const c of src) {
          size += c.length;
          if (size > maxBytes) { res.destroy(); req.destroy(); return fail(new FriendlyError(`Ukuran respons melebihi ${fmtMB(maxBytes)}.`)); }
          chunks.push(c);
        }
        if (!done) { done = true; resolve({ status, statusText: res.statusMessage || '', headers: hdr, buffer: Buffer.concat(chunks) }); }
      } catch (e) { fail(e); }
    });
    req.on('error', fail);
    if (body) req.write(body);
    req.end();
  });
}

/**
 * GET/POST/... aman. Mengembalikan { status, statusText, headers, buffer, url, ms, redirects, mime }.
 * Status 4xx/5xx TIDAK dilempar (pemanggil yang memutuskan). Throw FriendlyError untuk: URL terlarang, terlalu besar, timeout, jaringan.
 * opsi: method, headers, body (string/Buffer), json (objek -> body JSON), timeout (ms), maxBytes, maxRedirects
 */
export async function safeFetch(input, { method = 'GET', headers = {}, body = null, json, timeout = 20_000, maxBytes = 20 * 1024 * 1024, maxRedirects = 5, manual = false } = {}) {
  let url = parseHttpUrl(input);
  let m = String(method || 'GET').toUpperCase();
  let h = { 'user-agent': 'Mozilla/5.0 (compatible; MoraBot/2.0)', accept: '*/*', 'accept-encoding': 'gzip, deflate, br', ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v)])) };
  let payload = json !== undefined ? Buffer.from(JSON.stringify(json)) : body == null ? null : Buffer.isBuffer(body) ? body : Buffer.from(String(body));
  if (json !== undefined && !h['content-type']) h['content-type'] = 'application/json';
  const started = Date.now();
  let hops = 0;
  for (;;) {
    if (!testHooks.allowPrivate && badHostname(url.hostname)) throw new FriendlyError(BLOCKED_MSG);
    const reqHeaders = { ...h, host: url.host, ...(payload ? { 'content-length': String(payload.length) } : {}) };
    let r;
    try { r = await once(url, { method: m, headers: reqHeaders, body: payload, timeout, maxBytes }); } catch (e) { throw friendlyNetError(e, Math.round(timeout / 1000)); }
    // manual: pemanggil mengikuti redirect sendiri (supaya cookie login di respons 302 tidak hilang)
    if (r.redirect && !manual) {
      if (++hops > maxRedirects) throw new FriendlyError(`Terlalu banyak redirect (maks ${maxRedirects}).`);
      let next;
      try { next = new URL(r.redirect, url); } catch { throw new FriendlyError('Redirect server tidak valid.'); }
      if (!/^https?:$/.test(next.protocol)) throw new FriendlyError('Server mengarahkan ke alamat non-http.');
      if (next.username || next.password) throw new FriendlyError('Redirect berisi user:password, dibatalkan.');
      if (next.origin !== url.origin) { delete h.authorization; delete h.cookie; }
      if (r.status === 303 || ((r.status === 301 || r.status === 302) && m === 'POST')) { m = 'GET'; payload = null; delete h['content-type']; }
      url = next;
      continue;
    }
    const mime = String(r.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    return { status: r.status, statusText: r.statusText, headers: r.headers, buffer: r.buffer, url: url.href, ms: Date.now() - started, redirects: hops, mime };
  }
}

/** safeFetch lalu parse JSON. Status bukan 2xx / bukan JSON -> throw Error (dengan .status). Untuk menarik data dari API. */
export async function safeJSON(input, opts = {}) {
  const r = await safeFetch(input, { ...opts, headers: { accept: 'application/json', ...(opts.headers || {}) } });
  if (r.status < 200 || r.status >= 300) { const e = new Error(`HTTP ${r.status}`); e.status = r.status; throw e; }
  try { return JSON.parse(r.buffer.toString('utf8')); } catch { throw new Error('Balasan bukan JSON'); }
}
