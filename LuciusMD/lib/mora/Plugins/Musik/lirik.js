/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .lirik <judul> / <artis - judul> : cari lirik lagu (LRCLIB, tanpa API key). Mesin pencarinya (findLyrics / lirikUntuk) juga dipakai .play2.

// Fitur ini SATU FILE: kode pendukung (dulu lib/lyrics.js) sudah digabung di bawah.

import { card, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import S from '../../Library/Core/setting.js';
import { stripTimes } from '../../Library/Musik/lrclib.js';

// ─── digabung dari lib/lyrics.js ───
// Pencari lirik tanpa API key: LRCLIB (utama) lalu lyrics.ovh (cadangan). Dipakai command/music/lirik.js
const UA = 'MoraBot/2.0 (+WhatsApp)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJSON(url, tries = 2) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(15_000) });
      if (r.ok) return await r.json();
      last = new Error(`HTTP ${r.status}`);
      if (r.status < 500 && r.status !== 429) break;   // 4xx biasa tidak perlu diulang
    } catch (e) { last = e; }
    await sleep(800 * (i + 1));
  }
  throw last;
}

/** "artis - judul" | "judul" -> daftar percobaan pencarian LRCLIB */
export function attempts(query) {
  const clean = String(query || '').replace(/\s+/g, ' ').trim();
  const parts = clean.split(/\s+[-–]\s+/).map((s) => s.trim()).filter(Boolean);
  const list = [{ q: parts.join(' ') }];
  if (parts.length >= 2) {
    const rest = parts.slice(1).join(' ');
    list.push({ artist_name: parts[0], track_name: rest }, { artist_name: rest, track_name: parts[0] });
  }
  return list;
}

/** return { title, artist, album, lyrics, source } | null */
export async function findLyrics(query) {
  let failed = 0, tried = 0;
  for (const params of attempts(query)) {
    tried++;
    try {
      const data = await getJSON(`${S.url('layanan.lrclib.base')}/api/search?${new URLSearchParams(params)}`);
      const t = (Array.isArray(data) ? data : []).find((x) => (x.plainLyrics || x.syncedLyrics) && !x.instrumental);
      if (t) return { title: t.trackName || query, artist: t.artistName || '-', album: t.albumName || '', lyrics: t.plainLyrics ? String(t.plainLyrics).trim() : stripTimes(t.syncedLyrics), source: 'LRCLIB' };
    } catch (e) { failed++; }
  }
  const parts = String(query).split(/\s+[-–]\s+/);
  if (parts.length >= 2) {
    const a = parts[0].trim(), b = parts.slice(1).join(' ').trim();
    for (const [artist, title] of [[a, b], [b, a]]) {
      try {
        const d = await getJSON(`${S.url('layanan.lyricsovh.base')}/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`, 1);
        if (d?.lyrics) return { title, artist, album: '', lyrics: String(d.lyrics).trim(), source: 'lyrics.ovh' };
      } catch { /* lanjut */ }
    }
  }
  if (failed === tried) throw new Error('layanan lirik sedang tidak bisa dihubungi');
  return null;
}

/** Dipakai .play2: lirik dari mesin .lirik (LRCLIB, tanpa API key) untuk satu lagu. Return teks lirik atau '' (tidak pernah melempar). */
export async function lirikUntuk(title, artist = '') {
  const t = String(title || '').replace(/\s*[([].*?(feat|ft\.|with|remaster|live|version)[^)\]]*[)\]]/gi, '').trim();
  const a = String(artist || '').split(/,|&| feat\.? | ft\.? /i)[0].trim();
  for (const q of [a && t ? `${a} - ${t}` : t, t]) {
    if (!q) continue;
    try { const hit = await findLyrics(q.slice(0, 100)); if (hit?.lyrics) return hit.lyrics; } catch { /* coba berikutnya */ }
  }
  return '';
}

// ─── command ───
const MAX = 3500;

export default {
  sec: 'Lirik & Kenali', cooldown: 5, name: 'lirik', alias: ['lyrics', 'lyric', 'liriklagu'],
  desc: 'Cari lirik lagu', usage: '<judul> atau <artis - judul>',
  run: safe(async (ctx) => {
    const p = mainPrefix();
    const input = (ctx.text || '').trim();
    if (!input) return ctx.reply(card('LIRIK LAGU', ['Ketik judul lagunya (boleh pakai nama artis).', '', '◈ Contoh', `◇ ${p}lirik bunga maaf`, `◇ ${p}lirik the weeknd - blinding lights`]));
    if (input.length > 100) throw new FriendlyError('Judulnya kepanjangan, maksimal 100 huruf.');
    ctx.react('🕐');
    let hit;
    try { hit = await findLyrics(input); } catch (e) { ctx.react('❌'); throw new FriendlyError(`Pencarian lirik gagal: ${String(e?.message || 'tidak diketahui').slice(0, 100)}.`); }
    if (!hit) { ctx.react('❌'); throw new FriendlyError(`Lirik "${input.slice(0, 40)}" tidak ditemukan. Coba tambah nama artis: ${p}lirik artis - judul`); }
    let text = hit.lyrics; const cut = text.length > MAX;
    if (cut) text = `${text.slice(0, MAX).trimEnd()}\n…(lirik dipotong)`;
    await ctx.reply(card('LIRIK LAGU', [`🎵 ${hit.title}`, row('Artis', hit.artist), ...(hit.album ? [row('Album', hit.album)] : []), '', ...text.split('\n'), '', `◈ Sumber : ${hit.source}`]));
    ctx.react('✅');
  }),
};
