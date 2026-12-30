/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Downloader/aio.js — scraper AIO (mediadownloader.web.id), diadaptasi dari aio-media-downloader.js (CJS) ke ESM tanpa axios.
// Satu link dari banyak platform (TikTok, IG, FB, YouTube, X, dll). Tanpa apikey, server pihak ketiga (bisa mati sewaktu-waktu).
// Hasil: { title, platform, owner, duration, thumbnail, medias: [{ label, url, quality, type, ext }] }
import { safeFetch } from '../../modul/Core/Jaringan/safefetch.js';
import { FriendlyError } from '../../modul/Core/Jaringan/netutil.js';

const ENDPOINT = 'https://mediadownloader.web.id/api/download';
const HEADERS = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  accept: 'application/json, text/plain, */*',
  'accept-language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
  referer: 'https://mediadownloader.web.id/',
  origin: 'https://mediadownloader.web.id',
};

/** Hanya untuk tes */
export const hooks = { fetch: safeFetch };

export async function aioInfo(targetUrl) {
  if (!/^https?:\/\//i.test(String(targetUrl || ''))) throw new FriendlyError('Link tidak valid. Awali dengan https://');
  const r = await hooks.fetch(ENDPOINT, { method: 'POST', headers: HEADERS, json: { url: targetUrl }, timeout: 30_000, maxBytes: 2 * 1024 * 1024 });
  let data = null;
  try { data = JSON.parse(r.buffer.toString('utf8')); } catch { /* bukan JSON */ }
  if (r.status >= 400) throw new FriendlyError(`Server AIO membalas ${r.status}: ${String(data?.message || data?.error || r.statusText || 'gagal').slice(0, 80)}`);
  if (!data?.success || !data?.result) throw new FriendlyError('Link ini tidak bisa diproses AIO (tidak didukung, privat, atau sudah dihapus).');
  const res = data.result;
  const medias = (Array.isArray(res.downloads) ? res.downloads : [])
    .filter((d) => d?.url)
    .map((d) => ({ label: d.label || 'Media', url: d.url, quality: d.quality || 'Default', type: String(d.type || 'media').toLowerCase(), ext: String(d.ext || '').toLowerCase().replace(/^\./, '') }));
  if (!medias.length) throw new FriendlyError('AIO tidak menemukan media di link itu.');
  return { title: res.title || res.description || '', platform: res.platform || '', owner: res.owner || '', duration: res.duration || null, thumbnail: res.thumbnail || null, medias };
}

const IMG = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);
const AUD = new Set(['mp3', 'm4a', 'aac', 'ogg', 'wav', 'opus']);
export const kindOfMedia = (m) => {
  if (m.type.includes('image') || m.type.includes('photo') || IMG.has(m.ext)) return 'image';
  if (m.type.includes('audio') || m.type.includes('music') || AUD.has(m.ext)) return 'audio';
  return 'video';
};
const height = (m) => Number((String(m.quality + ' ' + m.label).match(/(\d{3,4})\s*p/i) || [])[1]) || 0;

/** Pilih media yang dikirim: video terbaik (≤ batas ukuran lewat urutan kualitas, tanpa watermark didahulukan), atau semua foto, atau audio. */
export function pickMedia(medias) {
  const by = { video: [], image: [], audio: [] };
  for (const m of medias) by[kindOfMedia(m)].push(m);
  if (by.video.length) {
    const score = (m) => (/watermark|\bwm\b/i.test(m.label + m.quality) && !/no.?watermark|tanpa|without/i.test(m.label + m.quality) ? -10000 : 0) + Math.min(height(m), 1080);
    return { kind: 'video', items: [[...by.video].sort((a, b) => score(b) - score(a))[0]], fallback: [...by.video].sort((a, b) => score(b) - score(a)).slice(1, 4) };
  }
  if (by.image.length) return { kind: 'image', items: by.image.slice(0, 10), fallback: [] };
  if (by.audio.length) return { kind: 'audio', items: [by.audio[0]], fallback: by.audio.slice(1, 3) };
  return { kind: 'video', items: [medias[0]], fallback: [] };
}

/** Unduh satu media jadi Buffer (dibatasi maxBytes). */
export async function fetchMedia(m, maxBytes) {
  const r = await hooks.fetch(m.url, { timeout: 90_000, maxBytes, headers: { referer: 'https://mediadownloader.web.id/' } });
  if (r.status >= 400 || !r.buffer?.length) throw new FriendlyError(`Media gagal diunduh (status ${r.status}).`);
  return r.buffer;
}
