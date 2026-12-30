/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Musik/auralys.js — klien YouTube Music "Auralys" versi Zammsdev (ditulis ulang dari nol, tanpa API key).
// Isi: cari lagu · detail + link audio · unduh audio · lirik (lewat Library/Musik/lrclib.js).
// Alur: sesi (ytcfg + cookie) -> /youtubei/v1/search (WEB_REMIX) -> /youtubei/v1/player (VISIONOS, url audio polos) -> unduh bertahap.
import dns from 'node:dns';
import { FriendlyError } from '../../modul/Core/Jaringan/netutil.js';
import { lrclib, stripTimes } from './lrclib.js';

dns.setDefaultResultOrder('ipv4first');

const BASE = 'https://music.youtube.com';
const UA_WEB = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36';
const UA_VISION = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
const UA_DL = 'okhttp/5.5.0';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = (o) => (typeof o?.simpleText === 'string' ? o.simpleText : Array.isArray(o?.runs) ? o.runs.map((r) => r.text || '').join('') : '');
const lastThumb = (arr) => (Array.isArray(arr) && arr.length ? arr[arr.length - 1].url : null);
const toSec = (t) => { const p = String(t || '').split(':').map(Number); return p.length && p.every(Number.isFinite) ? p.reduce((a, n) => a * 60 + n, 0) : null; };
export const fmtDur = (s) => (Number.isFinite(s) && s > 0 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '-');

async function req(url, opt = {}, tries = 3) {
  let last;
  for (let i = 0; i < tries; i++) {
    try { return await fetch(url, { ...opt, signal: opt.signal ?? AbortSignal.timeout(15_000) }); } catch (e) { last = e; if (i < tries - 1) await sleep(500 * (i + 1)); }
  }
  throw new FriendlyError(`Auralys tidak bisa tersambung (${last?.cause?.code || last?.message || 'jaringan'}). Coba lagi sebentar.`);
}

/* ---------- sesi (di-cache 20 menit) ---------- */
let CACHE = null;
function bacaYtcfg(html) {
  const out = {};
  for (let at = html.indexOf('ytcfg.set('); at !== -1; at = html.indexOf('ytcfg.set(', at + 10)) {
    let i = at + 10; while (/\s/.test(html[i])) i++;
    if (html[i] !== '{') continue;
    let depth = 0, str = false, esc = false, end = -1;
    for (let j = i; j < html.length; j++) {
      const c = html[j];
      if (esc) { esc = false; continue; }
      if (c === '\\') { esc = str; continue; }
      if (c === '"') str = !str;
      else if (!str) { if (c === '{') depth++; else if (c === '}' && --depth === 0) { end = j + 1; break; } }
    }
    if (end > 0) { try { Object.assign(out, JSON.parse(html.slice(i, end))); } catch { /* lewati */ } at = end; }
  }
  if (!out.INNERTUBE_CONTEXT?.client) throw new FriendlyError('Auralys gagal membaca konfigurasi YouTube Music.');
  return out;
}
export async function session(fresh = false) {
  if (!fresh && CACHE && Date.now() - CACHE.at < 20 * 60_000) return CACHE;
  const res = await req(`${BASE}/`, { headers: { accept: 'text/html,*/*;q=0.8', 'accept-language': 'en-US,en;q=0.9', 'user-agent': UA_WEB } });
  if (!res.ok) throw new FriendlyError(`YouTube Music menolak koneksi (HTTP ${res.status}).`);
  const cookie = (res.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).join('; ');
  const cfg = bacaYtcfg(await res.text());
  const c = cfg.INNERTUBE_CONTEXT.client;
  CACHE = { at: Date.now(), cookie, cfg, client: { clientName: c.clientName || 'WEB_REMIX', clientVersion: cfg.INNERTUBE_CONTEXT_CLIENT_VERSION || c.clientVersion || '1.20260101.01.00', gl: c.gl || 'US', hl: 'en', visitorData: cfg.VISITOR_DATA || c.visitorData || '' } };
  return CACHE;
}
const ctxBody = (s) => ({ client: s.client, request: { internalExperimentFlags: [], useSsl: true }, user: { lockedSafetyMode: false } });
async function post(s, path, body) {
  const res = await req(`${BASE}${path}?prettyPrint=false`, {
    method: 'POST', body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', origin: BASE, referer: `${BASE}/`, 'user-agent': UA_WEB, 'x-goog-api-format-version': '1', 'x-youtube-client-name': String(s.cfg.INNERTUBE_CONTEXT_CLIENT_NAME ?? 67), 'x-youtube-client-version': s.client.clientVersion, 'x-goog-visitor-id': s.client.visitorData, ...(s.cookie ? { cookie: s.cookie } : {}) },
  });
  if (!res.ok) throw new FriendlyError(`YouTube Music membalas HTTP ${res.status}.`);
  return res.json();
}

/* ---------- cari ---------- */
function parseItem(it) {
  const cols = (it.flexColumns || []).map((f) => text(f.musicResponsiveListItemFlexColumnRenderer?.text)).filter(Boolean);
  const nav = it.navigationEndpoint || it.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint;
  const videoId = nav?.watchEndpoint?.videoId || it.playlistItemData?.videoId || null;
  if (!videoId) return null;
  const sub = (cols[1] || '').split(' • ').map((x) => x.trim());
  const dur = sub.find((x) => /^\d+:\d{2}(:\d{2})?$/.test(x)) || (it.fixedColumns?.[0] ? text(it.fixedColumns[0].musicResponsiveListItemFixedColumnRenderer?.text) : '');
  const stat = (x) => /\b(plays?|views?|monthly audience|songs?)$/i.test(x || '') || /^\d{4}$/.test(x || '') || x === dur;
  const artist = sub.slice(1).find((x) => x && !stat(x)) || null;
  return { videoId, type: (sub[0] || 'song').toLowerCase(), title: cols[0] || null, artist, durationSec: toSec(dur), duration: dur || '', image: lastThumb(it.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails), url: `${BASE}/watch?v=${videoId}` };
}
function parseTop(card) {
  const nav = card.title?.runs?.[0]?.navigationEndpoint || card.onTap;
  const videoId = nav?.watchEndpoint?.videoId; if (!videoId) return null;
  const sub = text(card.subtitle).split(' • ').map((x) => x.trim());
  const dur = sub.find((x) => /^\d+:\d{2}(:\d{2})?$/.test(x)) || '';
  return { videoId, type: (sub[0] || 'song').toLowerCase(), title: text(card.title), artist: sub.slice(1).find((x) => x && x !== dur && !/^\d{4}$/.test(x)) || null, durationSec: toSec(dur), duration: dur, image: lastThumb(card.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails), url: `${BASE}/watch?v=${videoId}` };
}
/** Cari lagu. Return maksimal `limit` hasil { videoId, title, artist, duration, durationSec, image, url, type }. */
export async function cari(query, limit = 10) {
  const s = await session();
  const data = await post(s, '/youtubei/v1/search', { context: ctxBody(s), query });
  const sections = data?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
  const out = [];
  for (const sec of sections) {
    if (sec.musicCardShelfRenderer) out.push(parseTop(sec.musicCardShelfRenderer));
    for (const e of [...(sec.itemSectionRenderer?.contents || []), ...(sec.musicShelfRenderer?.contents || [])]) if (e.musicResponsiveListItemRenderer) out.push(parseItem(e.musicResponsiveListItemRenderer));
  }
  const seen = new Set();
  return out.filter((x) => x && x.title && !seen.has(x.videoId) && seen.add(x.videoId) && x.type !== 'artist' && x.type !== 'playlist' && x.type !== 'album').slice(0, limit);
}

/* ---------- detail + url audio ---------- */
export function idDari(input) {
  const raw = String(input || '').trim();
  if (/^[\w-]{11}$/.test(raw)) return raw;
  try {
    const u = new URL(raw.replace(/^(?!https?:)/i, 'https://'));
    if (u.hostname === 'youtu.be') return u.pathname.split('/')[1]?.match(/^[\w-]{11}$/)?.[0] || null;
    const v = u.searchParams.get('v'); if (v && /^[\w-]{11}$/.test(v)) return v;
    return u.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})/)?.[1] || null;
  } catch { return null; }
}
async function player(videoId) {
  let s = await session(), status = 'UNKNOWN';
  for (let i = 0; i < 4; i++) {
    const body = { context: { client: { clientName: 'VISIONOS', clientVersion: '0.1', osName: 'VISION_OS', osVersion: '1.3', deviceMake: 'Apple', deviceModel: 'RealityDevice14,1', platform: 'MOBILE', gl: 'US', hl: 'en', visitorData: s.client.visitorData }, request: { internalExperimentFlags: [], useSsl: true }, user: { lockedSafetyMode: false } }, videoId, contentCheckOk: true, racyCheckOk: true };
    try {
      const res = await req(`${BASE}/youtubei/v1/player?prettyPrint=false`, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', origin: BASE, 'x-origin': BASE, referer: `${BASE}/`, 'user-agent': UA_VISION, 'x-goog-api-format-version': '1', 'x-youtube-client-name': '101', 'x-youtube-client-version': '0.1', 'x-goog-visitor-id': s.client.visitorData, ...(s.cookie ? { cookie: s.cookie } : {}) } }, 1);
      if (res.ok) { const d = await res.json(); status = d?.playabilityStatus?.status || status; if (d?.streamingData?.adaptiveFormats?.length) return d; } else status = `HTTP ${res.status}`;
    } catch (e) { status = e?.message || status; }
    if (i < 3) { await sleep(1500 * (i + 1)); s = await session(true); }
  }
  throw new FriendlyError(`Audio belum bisa diambil (${String(status).slice(0, 50)}). Coba lagi atau pilih lagu lain.`);
}
/** Detail lagu + url audio terbaik (berlaku ± 6 jam, terikat IP). input: videoId / link / judul. */
export async function detail(input) {
  let videoId = idDari(input), hit = null;
  if (!videoId) { hit = (await cari(String(input), 5))[0]; if (!hit) throw new FriendlyError(`Lagu "${String(input).slice(0, 40)}" tidak ditemukan di YouTube Music.`); videoId = hit.videoId; }
  const d = await player(videoId);
  const vd = d.videoDetails || {};
  const best = d.streamingData.adaptiveFormats.filter((f) => (f.mimeType || '').startsWith('audio/') && f.url).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0];
  if (!best) throw new FriendlyError('Lagu ini tidak punya jalur audio yang bisa diunduh.');
  return {
    videoId, url: `${BASE}/watch?v=${videoId}`,
    title: vd.title || hit?.title || 'Lagu', artist: (vd.author || hit?.artist || '').replace(/ - Topic$/, ''),
    durationSec: Number(vd.lengthSeconds) || hit?.durationSec || 0, views: Number(vd.viewCount) || null,
    image: lastThumb(vd.thumbnail?.thumbnails) || hit?.image || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    audio: { url: best.url, mime: String(best.mimeType).split(';')[0], bitrate: best.bitrate ? Math.round(best.bitrate / 1000) : null, size: Number(best.contentLength) || 0 },
  };
}

/* ---------- unduh bertahap ---------- */
/** Unduh audio dari hasil detail(); potongan 1 MB supaya tidak kena throttle. Batas ukuran default 45 MB. */
export async function unduh(d, { maxMB = 45 } = {}) {
  const size = d.audio.size, cap = maxMB * 1048576, chunks = [];
  if (size > cap) throw new FriendlyError(`Lagu terlalu besar (${(size / 1048576).toFixed(1)} MB, batas ${maxMB} MB).`);
  let pos = 0, total = size || Infinity;
  while (pos < total) {
    const end = Math.min(pos + 1048576 - 1, size ? size - 1 : pos + 1048575);
    const res = await req(d.audio.url, { headers: { 'user-agent': UA_DL, range: `bytes=${pos}-${end}` }, signal: AbortSignal.timeout(30_000) }, 3);
    if (!res.ok && res.status !== 206) throw new FriendlyError(`Unduh audio gagal (HTTP ${res.status}).`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length) break;
    chunks.push(buf); pos += buf.length;
    if (!size) { const m = /\/(\d+)$/.exec(res.headers.get('content-range') || ''); if (m) total = Number(m[1]); else if (buf.length < 1048576) break; }
    if (pos > cap) throw new FriendlyError(`Lagu terlalu besar (batas ${maxMB} MB).`);
  }
  if (!chunks.length) throw new FriendlyError('Audio kosong dari server.');
  return Buffer.concat(chunks);
}

/* ---------- lirik ---------- */
export async function lirik(title, artist, sec = 0) {
  const clean = String(title || '').replace(/\s*[([].*?(official|video|audio|lyrics?|mv|visualizer).*?[)\]]/gi, '').trim();
  const raw = await lrclib(clean || title, String(artist || '').split(/[,&]/)[0].trim(), sec);
  return raw ? stripTimes(raw) : '';
}
