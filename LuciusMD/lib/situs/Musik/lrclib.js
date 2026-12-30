/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Musik/lrclib.js — pencari lirik LRCLIB (https://lrclib.net/docs): GRATIS, TANPA API KEY. Dipakai .spotify (lirik di kartu) dan sejalan dengan .lirik.
// Endpoint: GET /api/get (track_name, artist_name, duration) · GET /api/search (q | track_name, artist_name). Base URL: lib/modul/Core/setting.js -> layanan.lrclib.base.

import S from '../../modul/Core/setting.js';

/**
 * LRCLIB (gratis, tanpa key). seconds (opsional, durasi lagu) -> cocokkan persis lewat /api/get lalu pilih hasil pencarian dengan durasi terdekat,
 * supaya lirik yang keluar versi lagu yang benar. return teks (plain, atau synced bila plain kosong) / ''.
 */
export async function lrclib(title, artist = '', seconds = 0) {
  const q = (o) => Object.entries(o).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  const get = async (url) => { const res = await fetch(url, { headers: { 'User-Agent': 'Mora-WhatsApp-Bot/2.0 (WhatsApp bot)', Accept: 'application/json' }, signal: AbortSignal.timeout(12_000) }); return res.ok ? res.json() : null; };
  const text = (x) => String(x?.plainLyrics || x?.syncedLyrics || '').trim();
  const base = S.url('layanan.lrclib.base');
  const sec = Math.round(Number(seconds) || 0);
  try {
    if (sec && title && artist) {
      const exact = await get(`${base}/api/get?${q({ track_name: title, artist_name: artist.split(/,|&/)[0].trim(), duration: sec })}`).catch(() => null);
      if (text(exact)) return text(exact);
    }
    let list = await get(`${base}/api/search?${q({ track_name: title, artist_name: artist })}`);
    if (!Array.isArray(list) || !list.length) list = await get(`${base}/api/search?${q({ q: `${title} ${artist}`.trim() })}`);
    const withText = (Array.isArray(list) ? list : []).filter((x) => text(x));
    if (!withText.length) return '';
    if (sec) withText.sort((x, y) => Math.abs((x.duration || 0) - sec) - Math.abs((y.duration || 0) - sec));
    return text(withText[0]);
  } catch { return ''; }
}
/** Buang penanda waktu [mm:ss.xx] supaya lirik enak dibaca */
export const stripTimes = (lrc) => String(lrc).replace(/^\s*\[\d+:\d+(?:[.:]\d+)?\]\s*/gm, '').replace(/\n{3,}/g, '\n\n').trim();
