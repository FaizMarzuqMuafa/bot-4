/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Musik/theresav.js — klien API Theresav (https://api.theresav.eu) untuk .play2.
// Alamat & API key TIDAK ditulis di kode: Setting/baseapi.js -> layanan.theresav.base / .key / .mode (atau .setting key theresav <key>).
// Key dikirim lewat header (x-apikey bila mode 'langsung', Authorization: Bearer bila mode 'proxy'); query ?apikey= dimatikan server.
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { FriendlyError } from '../Core/Jaringan/netutil.js';
import { service } from '../Core/Jaringan/api.js';
import S from '../Core/setting.js';

import { lrclib, stripTimes } from './lrclib.js';
export const hooks = { fetch: null };   // hanya untuk tes offline

const UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';
const MAX_BYTES = 90 * 1024 * 1024;
export const baseUrl = () => service('theresav').base;
export const apiKey = () => service('theresav').key;
const doFetch = (...a) => (hooks.fetch || fetch)(...a);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- HTTP ---------- */
async function readLimited(res, cap) {
  const declared = Number(res.headers.get('content-length') || 0);
  if (Number.isFinite(declared) && declared > cap) { try { await res.body?.cancel?.(); } catch { /* abaikan */ } return { tooBig: true }; }
  const buffer = Buffer.from(await res.arrayBuffer());
  return buffer.length > cap ? { tooBig: true } : { buffer };
}

/** Deteksi tipe file dari isi (header mime sering salah) */
export function sniff(b, mime = '') {
  if (!b || b.length < 12) return mime;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b.toString('latin1', 1, 4) === 'PNG') return 'image/png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (b.toString('latin1', 0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'audio/mpeg';
  if (b.toString('latin1', 4, 8) === 'ftyp') return /audio|m4a/i.test(mime) ? 'audio/mp4' : (mime || 'video/mp4');
  if (b.toString('latin1', 0, 4) === 'OggS') return 'audio/ogg';
  return mime;
}

function explain(msg, status) {
  const m = String(msg || '');
  const ip = m.match(/IP address ([\d.:a-f]+)/i)?.[1];
  if (/not in your authori|whitelist/i.test(m)) return `API Theresav menolak IP server bot${ip ? ` (${ip})` : ''}. Tambahkan IP itu ke whitelist di dashboard Theresav, atau pakai API key tanpa batas IP.`;
  if (/invalid api.?key|api.?key (?:is )?(?:required|missing|invalid)|apikey.*(?:salah|kosong)|unauthorized/i.test(m) || status === 401) return 'API key Theresav kosong / salah. Owner: isi lewat .setting key theresav <key> (atau Setting/baseapi.js).';
  if (/limit|quota|saldo|balance|expired/i.test(m) && /api|key|plan|request/i.test(m)) return `Kuota / masa aktif API key Theresav bermasalah: ${m.slice(0, 100)}`;
  if (status === 502 || status === 503 || status === 504 || /circuit breaker|overload|bad gateway|temporarily unavailable/i.test(m)) return 'Server Theresav lagi overload / down. Tunggu 1-2 menit lalu coba lagi.';
  return m.slice(0, 140) || `HTTP ${status}`;
}

async function parse(res) {
  const ct = (res.headers.get('content-type') || '').split(';')[0].trim();
  if (/^(image|video|audio)\//.test(ct) || ct === 'application/octet-stream') {
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
    const body = await readLimited(res, MAX_BYTES);
    if (body.tooBig) throw new Error('File dari API terlalu besar');
    return { buffer: body.buffer, mime: sniff(body.buffer, ct) };
  }
  const txt = await res.text();
  let json;
  try { json = JSON.parse(txt); } catch {
    if (!res.ok) throw Object.assign(new Error(/IP address .* not in your authori/i.test(txt) ? txt.trim().slice(0, 200) : `HTTP ${res.status}`), { status: res.status });
    if (/^\s*<(!doctype|html)|just a moment|_cf_chl/i.test(txt)) throw new Error('Server API membalas halaman HTML/Cloudflare (cek API key & base URL)');
    return { text: txt };
  }
  const bad = json.status === false || json.success === false || json.ok === false || (typeof json.status === 'number' && json.status >= 400) || /^(error|fail)/i.test(String(json.status ?? ''));
  if (bad || !res.ok) {
    const msg = json.message || json.error || json.msg || `HTTP ${res.status}`;
    throw Object.assign(new Error(typeof msg === 'string' ? msg.slice(0, 200) : JSON.stringify(msg).slice(0, 200)), { status: res.status });
  }
  return { json };
}

const TRANSIENT = /HTTP 50[234]|circuit breaker|upstream|overload|temporarily unavailable/i;

/** GET ke API Theresav. Return { json } | { buffer, mime } | { text }. Melempar FriendlyError dengan pesan yang jelas. */
export async function apiGet(apiPath, params = {}, timeout = 90_000) {
  const svc = service('theresav');
  if (!svc.ready) throw new FriendlyError('API key Theresav belum diisi. Owner: isi lewat .setting key theresav <key> (atau Setting/baseapi.js).');
  if (!svc.hasBase) throw new FriendlyError('Alamat API Theresav belum diisi. Owner: .setting base theresav <alamat>.');
  const u = svc.url(apiPath, params);
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      const res = await doFetch(u, { headers: svc.headers({ 'User-Agent': UA }), signal: AbortSignal.timeout(timeout) });
      return await parse(res);
    } catch (e) {
      last = e;
      if (!TRANSIENT.test(String(e?.message || e)) || i === 2) break;
      await wait(1500 * (i + 1));
    }
  }
  if (last instanceof FriendlyError) throw last;
  if (last?.name === 'TimeoutError') throw new FriendlyError('Server Theresav tidak merespons (timeout). Coba lagi sebentar.');
  throw new FriendlyError(explain(last?.message, last?.status));
}

/** Unduh file ke Buffer (key ikut dikirim bila hostnya sama dengan API Theresav). */
export async function download(url, cap = MAX_BYTES) {
  const headers = { 'User-Agent': UA, Accept: '*/*' };
  try { if (new URL(url).host === new URL(baseUrl()).host) Object.assign(headers, service('theresav').headers()); } catch { /* url aneh: tanpa key */ }
  const res = await doFetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`Download gagal (HTTP ${res.status})`);
  const body = await readLimited(res, cap);
  if (body.tooBig) return { tooBig: true, url };
  const mime = sniff(body.buffer, (res.headers.get('content-type') || '').split(';')[0].trim());
  return { buffer: body.buffer, mime, url };
}

/* ---------- baca JSON bebas ---------- */
export function collectUrls(obj, p = [], out = []) {
  if (typeof obj === 'string') { if (/^https?:\/\/\S+$/i.test(obj)) out.push({ path: p, url: obj }); }
  else if (Array.isArray(obj)) obj.forEach((v, i) => collectUrls(v, [...p, String(i)], out));
  else if (obj && typeof obj === 'object') for (const [k, v] of Object.entries(obj)) collectUrls(v, [...p, k], out);
  return out;
}
export function pickField(obj, names, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 5) return '';
  for (const n of names) if (typeof obj[n] === 'string' && obj[n] && !/^https?:\/\//.test(obj[n])) return obj[n];
  for (const v of Object.values(obj)) { const t = pickField(v, names, depth + 1); if (t) return t; }
  return '';
}

const strOf = (v) => {
  if (v == null) return '';
  if (typeof v === 'string') return v.trim();
  if (Array.isArray(v)) return v.map(strOf).filter(Boolean).join(', ');
  if (typeof v === 'object') return strOf(v.name ?? v.title ?? v.artist ?? '');
  return String(v);
};
const fmtDur = (v) => {
  if (v == null || v === '') return '';
  if (typeof v === 'string' && /^\d+:\d{2}/.test(v)) return v;
  let s = Number(v); if (!Number.isFinite(s) || s <= 0) return '';
  if (s > 10_000) s /= 1000;   // milidetik
  return `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
};
const SP_URL = /open\.spotify\.com\/(track|album|playlist|artist)\/[A-Za-z0-9]+|spotify:track:[A-Za-z0-9]+/;
function findSpotifyUrl(x, depth = 0) {
  if (typeof x === 'string') {
    const m = x.match(SP_URL); if (!m) return '';
    return x.startsWith('spotify:') ? `${S.url('layanan.spotify.web')}/track/${x.split(':')[2]}` : x.match(/https?:\/\/\S+/)?.[0] || `https://${m[0]}`;
  }
  if (!x || typeof x !== 'object' || depth > 3) return '';
  for (const v of Object.values(x)) { const r = findSpotifyUrl(v, depth + 1); if (r) return r; }
  return '';
}
function toTrack(x) {
  const title = x.title || x.name || x.trackName || x.track || x.song;
  if (typeof title !== 'string' || !title.trim()) return null;
  let url = findSpotifyUrl(x);
  if (!url) { const id = x.id || x.trackId || x.track_id; if (typeof id === 'string' && /^[A-Za-z0-9]{22}$/.test(id)) url = `${S.url('layanan.spotify.web')}/track/${id}`; }
  if (!url) return null;
  const image = x.image || x.cover || x.thumbnail || x.thumb || x.img || x.album?.images?.[0]?.url || x.album?.cover || '';
  return { title: title.trim(), artist: strOf(x.artist ?? x.artists ?? x.artistName ?? x.subtitle ?? x.author ?? x.singer), duration: fmtDur(x.duration ?? x.duration_ms ?? x.durationMs ?? x.length), url, image: typeof image === 'string' && /^https?:/.test(image) ? image : '' };
}
/** Daftar lagu dari JSON hasil /api/search/spotify (format bebas) */
export function extractTracks(json) {
  const found = [];
  const walk = (o, depth = 0) => {
    if (!o || depth > 6) return;
    if (Array.isArray(o)) {
      const mapped = o.filter((x) => x && typeof x === 'object' && !Array.isArray(x)).map(toTrack).filter(Boolean);
      if (mapped.length) found.push(mapped); else o.forEach((x) => walk(x, depth + 1));
      return;
    }
    if (typeof o === 'object') Object.values(o).forEach((v) => walk(v, depth + 1));
  };
  walk(json);
  found.sort((a, b) => b.length - a.length);
  let list = found[0] || [];
  const onlyTracks = list.filter((t) => /\/track\//.test(t.url));
  if (onlyTracks.length) list = onlyTracks;
  const seen = new Set();
  return list.filter((t) => (seen.has(t.url) ? false : seen.add(t.url)));
}

/** Cari lagu di Spotify lewat Theresav (maks 10) */
export async function searchTracks(query) {
  const r = await apiGet('/api/search/spotify', { query, type: 'track' });
  return extractTracks(r.json).slice(0, 10);
}

/* ---------- lirik ---------- */
const fmtTime = (v) => {
  let sec = Number(v);
  if (!Number.isFinite(sec)) { const m = String(v).match(/^(\d+):(\d{1,2})(?:[.,](\d+))?$/); if (!m) return ''; sec = Number(m[1]) * 60 + Number(m[2]) + Number(`0.${m[3] || 0}`); }
  else if (sec > 10_000) sec /= 1000;
  return `[${String(Math.floor(sec / 60)).padStart(2, '0')}:${(sec % 60).toFixed(2).padStart(5, '0')}]`;
};
export function extractLyrics(json, depth = 0) {
  if (!json || typeof json !== 'object' || depth > 5) return '';
  for (const [k, v] of Object.entries(json)) {
    if (!/lyric|lirik|lrc/i.test(k)) continue;
    if (typeof v === 'string' && v.trim().length > 15 && !/^https?:\/\//.test(v.trim())) return v.trim();
    if (Array.isArray(v) && v.length) {
      const s = v.map((x) => {
        if (typeof x === 'string') return x;
        const t = x.time ?? x.startTime ?? x.start ?? x.timestamp ?? x.startTimeMs;
        return (t !== undefined ? `${fmtTime(t)} ` : '') + (x.text ?? x.words ?? x.line ?? x.lyrics ?? '');
      }).join('\n').trim();
      if (s.length > 15) return s;
    }
    if (v && typeof v === 'object') { const inner = extractLyrics(v, depth + 1); if (inner) return inner; }
  }
  for (const v of Object.values(json)) if (v && typeof v === 'object') { const r = extractLyrics(v, depth + 1); if (r) return r; }
  return '';
}
// lrclib() & stripTimes dipindah ke Library/Musik/lrclib.js (tanpa API key). Re-export agar kode lama tetap jalan.
export { lrclib, stripTimes };

/* ---------- audio ---------- */
const IMG_EXT = /\.(jpe?g|png|webp|gif|avif)(\?|$)/i;
const AUDIO_EXT = /\.(mp3|m4a|aac|opus|ogg|wav|flac)(\?|$)/i;
export function audioCandidates(json) {
  const out = [], seen = new Set();
  for (const c of collectUrls(json)) {
    if (seen.has(c.url)) continue; seen.add(c.url);
    const k = c.path.join('.');
    if (IMG_EXT.test(c.url)) continue;
    if (/open\.spotify\.com|spotify:/i.test(c.url) && !AUDIO_EXT.test(c.url)) continue;
    if (/cover|thumb|image|img|avatar|poster|banner|icon|logo|preview|artwork|photo/i.test(k) && !/audio|mp3|download/i.test(k)) continue;
    let s = 0;
    if (AUDIO_EXT.test(c.url)) s += 4;
    if (/audio|mp3|music|song/i.test(k)) s += 3;
    if (/download|dl|stream/i.test(k)) s += 2;
    if (/download|audio|mp3|stream|media|track_url|file|dl|link|url/i.test(k)) s += 1;
    if (/preview|sample|snippet/i.test(k)) s -= 6;
    out.push({ url: c.url, key: k, score: s });
  }
  return out.sort((a, b) => b.score - a.score);
}

async function toMp3(buffer) {
  const { ff } = await import('../Stiker/stk-core.js');
  const id = crypto.randomBytes(6).toString('hex');
  const inp = path.join(os.tmpdir(), `mora-p2-${id}.bin`), out = path.join(os.tmpdir(), `mora-p2-${id}.mp3`);
  try {
    fs.writeFileSync(inp, buffer);
    await ff(['-i', inp, '-vn', '-map_metadata', '-1', '-ac', '2', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '192k', out], { timeout: 120_000 });
    const mp3 = fs.readFileSync(out);
    if (!mp3.length) throw new Error('Konversi ke MP3 gagal');
    return mp3;
  } finally { for (const f of [inp, out]) { try { fs.rmSync(f, { force: true }); } catch { /* abaikan */ } } }
}

/** Unduh kandidat link sampai dapat audio yang bisa diputar. Return { buffer, mime } | null */
export async function pullAudio(cands) {
  for (const cand of cands.slice(0, 6)) {
    let r; try { r = await download(cand.url, 80 * 1024 * 1024); } catch { continue; }
    if (!r || r.tooBig || !r.buffer || r.buffer.length < 30_000) continue;
    const mime = r.mime || '';
    if (mime.startsWith('audio/')) return { buffer: r.buffer, mime };
    if (mime.startsWith('text/') || mime.startsWith('image/')) continue;
    try { return { buffer: await toMp3(r.buffer), mime: 'audio/mpeg' }; } catch { /* coba kandidat lain */ }
  }
  return null;
}

function metaOf(json) {
  const cover = collectUrls(json).find((c) => (IMG_EXT.test(c.url) || /cover|thumb|image|artwork|poster/i.test(c.path.join('.'))) && !AUDIO_EXT.test(c.url))?.url || '';
  return { title: pickField(json, ['title', 'name', 'trackName', 'song']), artist: pickField(json, ['artist', 'artists', 'artistName', 'author', 'singer']), album: pickField(json, ['album', 'albumName']), duration: pickField(json, ['duration', 'durationText']), cover };
}

/**
 * Audio + info + lirik satu lagu. Urutan: /api/download/spotify -> /api/download/spotify/v2 -> /api/download/play (cari judul).
 * Return { audio:{buffer,mime}, meta:{title,artist,album,duration,cover}, lyrics }.
 */
export async function fetchTrack(track) {
  const meta = { title: track.title || '', artist: track.artist || '', album: '', duration: track.duration || '', cover: track.image || '' };
  let lyrics = '', audio = null; const tried = [];
  const steps = [
    ['spotify', () => apiGet('/api/download/spotify', { url: track.url })],
    ['spotify v2', () => apiGet('/api/download/spotify/v2', { url: track.url })],
    ['play', () => apiGet('/api/download/play', { query: `${track.title} ${track.artist}`.trim() })],
  ];
  for (const [label, run] of steps) {
    if (audio) break;
    if (label === 'play' && !track.title) continue;
    try {
      const r = await run();
      if (r.buffer) {
        if ((r.mime || '').startsWith('audio/') && r.buffer.length > 30_000) audio = { buffer: r.buffer, mime: r.mime };
        else tried.push(`${label}: file bukan audio`);
        continue;
      }
      if (!r.json) { tried.push(`${label}: respons kosong`); continue; }
      const m = metaOf(r.json);
      for (const k of Object.keys(meta)) if (!meta[k] && m[k]) meta[k] = m[k];
      if (!lyrics) lyrics = extractLyrics(r.json);
      audio = await pullAudio(audioCandidates(r.json));
      if (!audio) tried.push(`${label}: link audio tidak bisa diunduh`);
    } catch (e) {
      // masalah key / IP / kuota berlaku untuk semua langkah: langsung sampaikan, jangan dicoba tiga kali
      if (e instanceof FriendlyError && /API key|IP server|Kuota/i.test(e.message)) throw e;
      tried.push(`${label}: ${String(e?.message || e).slice(0, 80)}`);
    }
  }
  if (!audio) throw new FriendlyError(`Audio lagu tidak berhasil diambil (${tried.join('; ') || 'tanpa respons'}). Coba lagu lain atau ulangi sebentar lagi.`);
  if (!lyrics && meta.title) lyrics = await lrclib(meta.title, meta.artist);
  return { audio, meta, lyrics: lyrics ? stripTimes(lyrics) : '' };
}

/** POST ke API Theresav (dipakai .gpt untuk kirim gambar). body = objek JSON; bila ditolak (400/415/422) dicoba ulang sebagai multipart. */
export async function apiPost(apiPath, body = {}, { image, timeout = 120_000 } = {}) {
  const svc = service('theresav');
  if (!svc.ready) throw new FriendlyError('API key Theresav belum diisi. Owner: isi lewat .setting key theresav <key> (atau Setting/baseapi.js).');
  if (!svc.hasBase) throw new FriendlyError('Alamat API Theresav belum diisi. Owner: .setting base theresav <alamat>.');
  const u = svc.url(apiPath);
  const clean = Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  const send = async (init) => parse(await doFetch(u, { method: 'POST', headers: svc.headers({ 'User-Agent': UA, ...(init.headers || {}) }), body: init.body, signal: AbortSignal.timeout(timeout) }));
  let last;
  for (let i = 0; i < 2; i++) {
    try {
      try {
        return await send({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...clean, ...(image ? { image: `data:${image.mime || 'image/jpeg'};base64,${image.buffer.toString('base64')}` } : {}) }) });
      } catch (e) {
        if (!image || ![400, 415, 422].includes(e?.status)) throw e;
        const fd = new FormData();
        for (const [k, v] of Object.entries(clean)) fd.set(k, String(v));
        fd.set('image', new Blob([image.buffer], { type: image.mime || 'image/jpeg' }), 'image.jpg');
        return await send({ body: fd });
      }
    } catch (e) {
      last = e;
      if (!TRANSIENT.test(String(e?.message || e)) || i === 1) break;
      await wait(1500);
    }
  }
  if (last instanceof FriendlyError) throw last;
  if (last?.name === 'TimeoutError') throw new FriendlyError('Server Theresav tidak merespons (timeout). Coba lagi sebentar.');
  throw new FriendlyError(explain(last?.message, last?.status));
}
