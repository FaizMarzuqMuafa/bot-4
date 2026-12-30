/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// SoundCloud tanpa API key: cari lewat m.soundcloud.com (data __NEXT_DATA__), unduh MP3 lewat convertico.com.
import { safeFetch } from '../Core/Jaringan/safefetch.js';
import S from '../Core/setting.js';

const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
const BASE = () => `${S.url('layanan.soundcloud.convert')}/`;
const ENDPOINT = () => `${BASE()}soundcloud-downloader/soundcloud-downloader.php`;
export const MAX_SC_BYTES = 30 * 1024 * 1024;

export const isScUrl = (s) => /^https?:\/\/((www|m|on)\.)?soundcloud\.com\/\S+$/i.test(String(s || '').trim()) || /^https?:\/\/soundcloud\.app\.goo\.gl\/\S+$/i.test(String(s || '').trim());
export const fmtDur = (ms) => { const s = Math.round(Number(ms || 0) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const fmtNum = (n) => (Number.isFinite(Number(n)) ? Number(n).toLocaleString('id-ID') : '-');

/** [{ id, title, url, artwork, duration(ms), plays, likes }] */
export async function scSearch(query) {
  const r = await fetch(`${S.url('layanan.soundcloud.search')}/search?q=${encodeURIComponent(query)}`, { headers: { 'user-agent': UA, 'accept-language': 'en' }, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`SoundCloud HTTP ${r.status}`);
  const html = await r.text();
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return [];
  let json; try { json = JSON.parse(m[1]); } catch { return []; }
  const tracks = json?.props?.pageProps?.initialStoreState?.entities?.tracks;
  if (!tracks) return [];
  return Object.values(tracks).filter((v) => v?.data?.title && v.data.permalink_url).map((v) => {
    const d = v.data;
    return { id: d.id, title: String(d.title), url: d.permalink_url, artwork: d.artwork_url || null, duration: d.duration || 0, plays: d.playback_count, likes: d.likes_count };
  });
}

async function post(body) {
  const r = await fetch(ENDPOINT(), { method: 'POST', headers: { accept: '*/*', origin: BASE(), referer: `${BASE()}soundcloud-downloader/`, 'user-agent': UA, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body), signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

/** Info + MP3 (Buffer) dari link SoundCloud. throw Error berpesan singkat bila gagal. */
export async function scDownload(url) {
  const info = await post({ action: 'fetch', url });
  if (!info?.status) throw new Error('info lagu tidak bisa diambil (lagu privat / link salah)');
  const dl = await post({ action: 'download', url, quality: '192', is_playlist: '0' });
  if (!dl?.file_url) throw new Error('link unduhan tidak berhasil dibuat');
  if (Number(dl.size) > MAX_SC_BYTES) throw new Error(`file terlalu besar (${(dl.size / 1048576).toFixed(1)} MB, maks 30 MB)`);
  const fileUrl = BASE() + 'soundcloud-downloader/' + String(dl.file_url).split('/').map(encodeURIComponent).join('/');
  const f = await safeFetch(fileUrl, { headers: { 'user-agent': UA, referer: `${BASE()}soundcloud-downloader/` }, timeout: 90_000, maxBytes: MAX_SC_BYTES });
  if (f.status !== 200 || !f.buffer.length) throw new Error('file audio gagal diunduh');
  const sec = Number(info.duration || 0);
  return {
    title: String(info.title || 'soundcloud'), uploader: String(info.author || '-'), duration: `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`,
    views: Number(info.view_count || 0), likes: Number(info.like_count || 0), thumbnail: info.thumbnail || null, size: f.buffer.length, audio: f.buffer,
  };
}

export async function fetchThumb(u) {
  if (!u) return null;
  try { const r = await safeFetch(String(u).replace('-large.', '-t500x500.'), { timeout: 15_000, maxBytes: 5 * 1024 * 1024 }); return r.status === 200 && /^image\//.test(r.mime) ? r.buffer : null; } catch { return null; }
}
