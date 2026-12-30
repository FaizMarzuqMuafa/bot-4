/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Cari/pinterest.js — .pin: cari foto Pinterest (tanpa API key) + unduh dari link pin, kirim sebagai ALBUM (1 pesan banyak foto).
// Sumber logika: .pin / .pinterest dari Kaguya & Elysia (header Link BaseSearchResource, PinResource). Cadangan: API Theresav /api/search/pinterest bila key diisi.
import crypto from 'crypto';
import { FriendlyError } from '../Core/Jaringan/netutil.js';
import { withoutSaluran } from '../Core/saluran.js';
import { apiGet, apiKey, collectUrls } from '../Musik/theresav.js';
import S from '../Core/setting.js';

export const hooks = { fetch: null, baileys: null, album: null };   // hanya untuk tes offline
const doFetch = (...a) => (hooks.fetch || fetch)(...a);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';
const PIN = () => S.url('layanan.pinterest.base');
const HEAD = { 'user-agent': UA, 'accept-language': 'en-US,en;q=0.9', get referer() { return `${PIN()}/`; } };
export const PIN_URL = /^https?:\/\/(?:[a-z0-9-]+\.)?(?:pinterest\.[a-z.]+|pin\.it)\/\S+/i;
export const MAX_PIN = 30;   // maksimal gambar per .pin (dikirim sebagai 1 album)

/** Naikkan resolusi: /236x/ /474x/ -> /736x/ (bila tidak ada, dicoba aslinya) */
export const upsize = (u) => String(u).replace(/\/(?:\d+x(?:\d+)?|originals)\//, '/736x/');

async function scrapeSearch(query, limit) {
  const data = encodeURIComponent(JSON.stringify({ options: { query } }));
  const res = await doFetch(`${PIN()}/resource/BaseSearchResource/get/?data=${data}`, {
    method: 'HEAD', headers: { ...HEAD, 'screen-dpr': '4', 'x-pinterest-pws-handler': 'www/search/[scope].js' }, signal: AbortSignal.timeout(20_000),
  });
  const link = res.headers.get('link') || '';
  const re = /<\s*(https:\/\/i\.pinimg\.com\/[^>]+)\s*>\s*;\s*rel=preload;\s*as=image/gi;
  return [...new Set([...link.matchAll(re)].map((v) => v[1]))].slice(0, limit);
}
async function scrapeMore(query, limit) {
  const out = []; let bookmark = null;
  for (let round = 0; round < 4 && out.length < limit; round++) {
    const options = { query, scope: 'pins', page_size: 50, ...(bookmark ? { bookmarks: [bookmark] } : {}) };
    const data = encodeURIComponent(JSON.stringify({ options, context: {} }));
    const res = await doFetch(`${PIN()}/resource/BaseSearchResource/get/?data=${data}`, {
      headers: { ...HEAD, accept: 'application/json, text/javascript, */*, q=0.01', 'x-pinterest-pws-handler': 'www/search/[scope].js' }, signal: AbortSignal.timeout(20_000),
    });
    const json = await res.json();
    const rr = json?.resource_response;
    for (const r of rr?.data?.results || []) { const u = r?.images?.['736x']?.url || r?.images?.['474x']?.url || r?.images?.orig?.url; if (u) out.push(u); }
    bookmark = rr?.bookmark || json?.resource?.options?.bookmarks?.[0];
    if (!bookmark || bookmark === '-end-') break;
  }
  return [...new Set(out)];
}
async function apiSearch(query, limit) {
  if (!apiKey()) return [];
  try {
    const r = await apiGet('/api/search/pinterest', { q: query }, 30_000);
    return [...new Set(collectUrls(r.json).map((c) => c.url).filter((u) => /pinimg\.com/i.test(u) || /\.(jpe?g|png|webp)(\?|$)/i.test(u)))].slice(0, limit);
  } catch { return []; }
}

/** Daftar URL gambar hasil pencarian (maks `limit`). */
export async function searchPins(query, limit = MAX_PIN) {
  let list = [];
  try { list = await scrapeSearch(query, limit); } catch { /* coba cadangan */ }
  if (list.length < limit) { try { const more = await scrapeMore(query, limit); list = [...new Set([...list, ...more])].slice(0, limit); } catch { /* coba cadangan */ } }
  if (list.length < limit) {
    const more = await apiSearch(query, limit);
    list = [...new Set([...list, ...more.filter((u) => !list.some((x) => x.split('/').pop() === u.split('/').pop()))])].slice(0, limit);
  }
  if (!list.length) throw new FriendlyError('Gambar tidak ditemukan, coba kata kunci lain.');
  return list;
}

/** Unduh satu gambar (mencoba versi besar dulu, lalu aslinya). return Buffer | null */
export async function pullImage(url, { big = true } = {}) {
  for (const u of [...new Set([big ? upsize(url) : url, url])]) {
    try {
      const res = await doFetch(u, { headers: HEAD, signal: AbortSignal.timeout(30_000) });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 3000 && buf.length < 15 * 1024 * 1024) return buf;
    } catch { /* coba berikutnya */ }
  }
  return null;
}
export async function pullAll(urls, opts) {
  const out = new Array(urls.length).fill(null); let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, urls.length) }, async () => { while (next < urls.length) { const i = next++; out[i] = await pullImage(urls[i], opts); } }));
  return out.filter(Boolean);
}

/** Kirim banyak foto sebagai SATU album WhatsApp asli. Utama: sendAlbum milik zammsdev-baileys; cadangan: Library/Core/album.js. return jumlah terkirim */
export async function sendAlbum(sock, jid, buffers, { caption = '', quoted } = {}) {
  const list = buffers.filter(Boolean);
  if (!list.length) return 0;
  let send = hooks.album;
  if (!send) { const Z = hooks.baileys || await import('../Core/wa.js'); send = Z.sendAlbum ? (s, j, l, o) => Z.sendAlbum(s, j, l, { ...o, mode: 'manual' }) : (await import('../Core/album.js')).sendAlbum; }
  return withoutSaluran(() => send(sock, jid, list, { caption, quoted }));
}

/* ---------- unduh dari link pin ---------- */
const cleanMedia = (u) => {
  try {
    let c = String(u).trim(); const em = c.match(/^(.+?\.(?:jpg|jpeg|png|webp|mp4|m3u8))/i); if (em) c = em[1];
    c = c.replace(/\\u002F/g, '/').replace(/\\u0026/g, '&').replace(/\\\//g, '/'); const ur = new URL(c); ur.search = ''; return ur.toString();
  } catch { return String(u).match(/https:\/\/[a-z0-9.-]*pinimg\.com\/.+?\.(?:jpg|jpeg|png|webp|mp4|m3u8)/i)?.[0] || u; }
};
const hlsToMp4 = (u) => (u.endsWith('.m3u8') ? u.replace('/hls/', '/720p/').replace('.m3u8', '.mp4') : u);

/** Link pin / pin.it -> { type: 'image'|'video', title, url, source } */
export async function pinFromLink(input) {
  const res = await doFetch(input, { headers: HEAD, redirect: 'follow', signal: AbortSignal.timeout(30_000) });
  const finalUrl = res.url || input;
  const html = await res.text().catch(() => '');
  const pinId = (input.match(/\/pin\/(\d+)/i) || finalUrl.match(/\/pin\/(\d+)/i) || [])[1];
  if (pinId) {
    const cleanUrl = `${PIN()}/pin/${pinId}/`;
    try {
      const api = `${PIN()}/resource/PinResource/get/?data=${encodeURIComponent(JSON.stringify({ options: { id: pinId, field_set_key: 'detailed' } }))}`;
      const r = await doFetch(api, { headers: { ...HEAD, 'x-pinterest-pws-handler': 'www/pin/[id].js', accept: 'application/json, text/javascript, */*, q=0.01', referer: cleanUrl }, signal: AbortSignal.timeout(30_000) });
      const pin = (await r.json())?.resource_response?.data;
      if (pin) {
        const title = String(pin.title || pin.grid_title || pin.closeup_unified_description || 'Pinterest').trim();
        const vl = pin.videos?.video_list || pin.story_pin_data?.pages?.[0]?.blocks?.[0]?.video?.video_list;
        if (vl) {
          const key = ['V_1080P', 'V_720P', 'V_EXP4', 'V_EXP3', 'V_EXP7', 'V_480P', 'V_HLSV4'].find((k) => vl[k]?.url) || Object.keys(vl).find((k) => vl[k]?.url);
          if (key) return { type: 'video', title, url: hlsToMp4(vl[key].url), source: cleanUrl };
        }
        const im = pin.images || {}; const best = im.orig?.url || im['736x']?.url || im['564x']?.url || im['474x']?.url;
        if (best) return { type: 'image', title, url: best, source: cleanUrl };
      }
    } catch { /* lanjut baca HTML */ }
  }
  const find = (re) => [...html.matchAll(re)].map((v) => cleanMedia(v[0]));
  const videos = [...new Set([...find(/https:\/\/[a-z0-9.-]*pinimg\.com\/videos\/[^"'\\\s<>]+\.mp4/gi), ...find(/https:\/\/[a-z0-9.-]*pinimg\.com\/videos\/[^"'\\\s<>]+\.m3u8/gi)])];
  if (videos.length) return { type: 'video', title: 'Pinterest Video', url: hlsToMp4(videos[0]), source: finalUrl };
  const images = [...new Set([...find(/https:\/\/i\.pinimg\.com\/originals\/[^"'\\\s<>()]+?\.(?:jpg|jpeg|png|webp)/gi), ...find(/https:\/\/i\.pinimg\.com\/736x\/[^"'\\\s<>()]+?\.(?:jpg|jpeg|png|webp)/gi)])].filter((u) => !/logo|favicon|default|75x75|60x60/i.test(u));
  if (images.length) return { type: 'image', title: 'Pinterest Image', url: images[0], source: finalUrl };
  throw new FriendlyError('Video / gambar tidak ditemukan di link itu.');
}
export async function pullMedia(url, cap = 60 * 1024 * 1024) {
  const res = await doFetch(url, { headers: HEAD, signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new FriendlyError(`Unduhan gagal (HTTP ${res.status}).`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > cap) throw new FriendlyError('File terlalu besar untuk dikirim.');
  return buf;
}
