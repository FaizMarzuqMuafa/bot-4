/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .play <judul lagu> : cari lagu di YouTube, kirim kartu lagu (thumbnail + info) lalu audio MP3. Gaya Elysia (langsung putar hasil pertama).
// Inti ada di lib/ytplay.js. Lagu yang sama otomatis diambil dari cache.

// Fitur ini SATU FILE: kode pendukung (dulu lib/ytplay.js) sudah digabung di bawah.

import { mp3Message } from '../../Library/Audio/mp3.js';
import { card, err, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { safeFetch, safeJSON } from '../../Library/Core/Jaringan/safefetch.js';
import { DATA_DIR } from '../../Library/Core/database.js';
import S from '../../Library/Core/setting.js';
import { searchSpotify, parseSpotifyUrl } from '../../Library/Downloader/unduh.js';
import { sendTrack } from '../Downloader/unduh.js';
import { pilihLagu } from '../../Library/Musik/pilihlagu.js';

// ─── digabung dari lib/ytplay.js ───
export const hooks = { search: null, getAudio: null, thumb: null };   // hanya untuk tes offline

const CACHE_DIR = path.join(DATA_DIR, 'cache', 'audio');
const MAX_FILES = 300, MAX_BYTES = 800 * 1024 * 1024, MAX_ITEM = 40 * 1024 * 1024, MIN_ITEM = 10 * 1024, ALIAS_TTL = 30 * 24 * 3600 * 1000;
const MAX_DOWNLOAD = 100 * 1024 * 1024;
const P = (...a) => path.join(CACHE_DIR, ...a);
const safeKey = (k) => String(k || '').replace(/[^\w-]/g, '');
const norm = (q) => String(q).toLowerCase().replace(/\s+/g, ' ').trim();
const aliasPath = (q) => P(`q-${crypto.createHash('sha1').update(`yt|${norm(q)}`).digest('hex').slice(0, 24)}.json`);
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const rm = (...f) => f.forEach((x) => { try { fs.rmSync(x, { force: true }); } catch { /* abaikan */ } });
const ensureDir = () => { try { fs.mkdirSync(CACHE_DIR, { recursive: true }); return true; } catch { return false; } };

/* ---------- cache ---------- */
export function cacheGet(key) {
  key = safeKey(key); if (!key) return null;
  const meta = readJson(P(`${key}.json`)); if (!meta) return null;
  try {
    const audio = fs.readFileSync(P(`${key}.mp3`));
    if (audio.length < MIN_ITEM) throw new Error('cache rusak');
    const now = new Date(); try { fs.utimesSync(P(`${key}.mp3`), now, now); } catch { /* abaikan */ }
    let thumb = null; try { thumb = fs.readFileSync(P(`${key}.jpg`)); } catch { /* tanpa thumbnail */ }
    return { key, meta, audio, thumb };
  } catch { rm(P(`${key}.mp3`), P(`${key}.json`), P(`${key}.jpg`)); return null; }
}
export function cacheFindByQuery(q) {
  if (!norm(q)) return null;
  const a = readJson(aliasPath(q)); if (!a?.key) return null;
  const hit = cacheGet(a.key); if (!hit) rm(aliasPath(q));
  return hit;
}
function prune() {
  let names = []; try { names = fs.readdirSync(CACHE_DIR); } catch { return; }
  const now = Date.now(), items = [];
  for (const f of names) {
    let st; try { st = fs.statSync(P(f)); } catch { continue; }
    if (f.startsWith('q-')) { if (now - st.mtimeMs > ALIAS_TTL) rm(P(f)); continue; }
    if (f.endsWith('.mp3')) items.push({ key: f.slice(0, -4), size: st.size, t: st.mtimeMs });
  }
  items.sort((a, b) => a.t - b.t);
  let total = items.reduce((n, i) => n + i.size, 0), count = items.length;
  for (const it of items) { if (count <= MAX_FILES && total <= MAX_BYTES) break; rm(P(`${it.key}.mp3`), P(`${it.key}.json`), P(`${it.key}.jpg`)); total -= it.size; count--; }
}
export function cacheSave({ key, meta, audio, thumb, query }) {
  try {
    key = safeKey(key);
    if (!key || !Buffer.isBuffer(audio) || audio.length < MIN_ITEM || audio.length > MAX_ITEM || !ensureDir()) return false;
    const tmp = P(`${key}.mp3.tmp-${process.pid}-${Date.now()}`);
    fs.writeFileSync(tmp, audio); fs.renameSync(tmp, P(`${key}.mp3`));
    if (Buffer.isBuffer(thumb) && thumb.length > 1000) fs.writeFileSync(P(`${key}.jpg`), thumb);
    fs.writeFileSync(P(`${key}.json`), JSON.stringify(meta || {}));
    if (query && norm(query)) fs.writeFileSync(aliasPath(query), JSON.stringify({ key }));
    prune(); return true;
  } catch (e) { console.log('[PLAY] cache gagal:', e?.message || e); return false; }
}
export const cacheAlias = (query, key) => { try { if (safeKey(key) && norm(query) && ensureDir()) fs.writeFileSync(aliasPath(query), JSON.stringify({ key: safeKey(key) })); } catch { /* abaikan */ } };
export const ytKey = (id) => (id ? `yt-${id}` : null);

/* ---------- pencarian ---------- */
export async function searchFirst(query) {
  if (hooks.search) return hooks.search(query);
  let yts;
  try { yts = (await import('yt-search')).default; } catch { throw new FriendlyError('Paket yt-search belum terpasang. Jalankan npm install di server bot.'); }
  let r;
  try { r = await Promise.race([yts(query), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 20_000))]); }
  catch (e) { console.log('[PLAY] pencarian gagal:', e?.message || e); throw new FriendlyError('Pencarian lagu gagal / YouTube sedang tidak merespons. Coba lagi sebentar.'); }
  const v = r?.videos?.[0];
  if (!v) return null;
  return { videoId: v.videoId, title: v.title, author: v.author?.name || '-', timestamp: v.timestamp || '-', views: v.views || 0, ago: v.ago || '-', url: v.url, thumbnail: v.thumbnail };
}

/* ---------- ambil audio ---------- */
const YT_ID = /(?:youtu\.be\/|v=|\/shorts\/|\/embed\/)([\w-]{11})/;

/** Cadangan: scraper ytmp3.mobi (dari Elysia). Return { title, dl } atau throw. */
async function ytmp3mobi(url) {
  const id = String(url).match(YT_ID)?.[1];
  if (!id) throw new Error('Link YouTube tidak valid');
  const H = { 'user-agent': 'Mozilla/5.0 (Linux; Android 16; NX729J) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.7271.123 Mobile Safari/537.36', referer: `${S.url('layanan.ytmp3.home')}/` };
  const init = await safeJSON(`${S.url('layanan.ytmp3.init')}/api/v1/init?p=y&23=1llum1n471&_=${Math.random()}`, { headers: H, timeout: 30_000 });
  if (!init?.convertURL) throw new Error('Server konversi tidak merespons (init)');
  const conv = await safeJSON(`${init.convertURL}${init.convertURL.includes('?') ? '&' : '?'}v=${id}&f=mp3&_=${Math.random()}`, { headers: H, timeout: 30_000 });
  if (!conv?.progressURL || !conv?.downloadURL) throw new Error('Gagal mendapatkan data konversi');
  let progress = 0, title = conv.title || '';
  for (let i = 0; i < 40 && progress < 3; i++) {
    const d = await safeJSON(conv.progressURL, { headers: H, timeout: 20_000 });
    if ((d?.error || 0) > 0) throw new Error(`Server konversi error ${d.error}`);
    progress = Number(d?.progress || 0); title = d?.title || title;
    if (progress < 3) await new Promise((r) => setTimeout(r, 400));
  }
  if (progress < 3) throw new Error('Konversi terlalu lama');
  return { title, dl: conv.downloadURL };
}

/** Unduh file lalu ubah ke MP3 192k (ffmpeg). Dipakai untuk sumber cadangan (formatnya bisa bukan mp3). */
async function toMp3(buffer) {
  const { ff } = await import('../../Library/Stiker/stk-core.js');
  const id = crypto.randomBytes(6).toString('hex');
  const inp = path.join(os.tmpdir(), `mora-yt-${id}.bin`), out = path.join(os.tmpdir(), `mora-yt-${id}.mp3`);
  try {
    fs.writeFileSync(inp, buffer);
    await ff(['-i', inp, '-vn', '-map_metadata', '-1', '-ac', '2', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '192k', out], { timeout: 120_000 });
    const mp3 = fs.readFileSync(out);
    if (!mp3.length) throw new Error('Konversi ke MP3 gagal');
    return mp3;
  } finally { rm(inp, out); }
}

async function download(url) {
  const r = await safeFetch(url, { timeout: 120_000, maxBytes: MAX_DOWNLOAD });
  if (r.status < 200 || r.status >= 300) throw new Error(`Unduhan HTTP ${r.status}`);
  if (/text\/html|application\/json/.test(r.mime)) throw new Error('URL download tidak mengembalikan audio');
  if (!r.buffer.length) throw new Error('Audio kosong');
  return r.buffer;
}

/** Audio MP3 (Buffer) dari link YouTube. Urutan: API izuka -> ytmp3.mobi. */
export async function fetchAudio(video) {
  if (hooks.getAudio) return hooks.getAudio(video);
  try {
    const d = await safeJSON(`${S.url('layanan.ytmp3.izuka')}/api/downloader/ytmp3?url=${encodeURIComponent(video.url)}`, { timeout: 60_000 });
    const link = d?.result?.download_url || d?.result?.download;
    if (link) return await download(link);
  } catch (e) { console.log('[PLAY] API utama gagal:', e?.message || e); }
  try {
    const b = await ytmp3mobi(video.url);
    return await toMp3(await download(b.dl));
  } catch (e) { console.log('[PLAY] cadangan gagal:', e?.message || e); }
  throw new FriendlyError('Gagal mengambil audio dari semua sumber. Coba lagi nanti atau pakai judul lain.');
}

export async function fetchThumb(video) {
  if (hooks.thumb) return hooks.thumb(video);
  for (const u of [video.videoId ? `${S.url('layanan.ytmp3.thumb')}/vi/${video.videoId}/hqdefault.jpg` : null, video.thumbnail].filter(Boolean)) {
    try { const r = await safeFetch(u, { timeout: 15_000, maxBytes: 5 * 1024 * 1024 }); if (r.status === 200 && r.buffer.length > 1000) return r.buffer; } catch { /* coba berikutnya */ }
  }
  return null;
}

// ─── command ───
const fmtNum = (n) => Number(n || 0).toLocaleString('id-ID');
const cleanName = (s) => String(s || 'lagu').replace(/[\\/:*?"<>|]/g, '_').slice(0, 100);

export default {
  sec: 'Putar & Download', slow: true, cooldown: 5, name: 'play', alias: ['putar', 'lagu', 'musik', 'carilagu'],
  desc: 'Putar lagu dari Spotify (kartu lagu + audio MP3)', usage: '<judul lagu>',
  run: safe(async (ctx) => {
    const p = mainPrefix();
    const input = (ctx.text || '').trim();
    if (!input) return ctx.reply(card('LUCIUS MUSIC', ['Ketik judul lagu, bot langsung memutarnya.', '', '◈ Contoh', `◇ ${p}play sedia aku sebelum hujan`]));
    if (input.length > 100) throw new FriendlyError('Judulnya kepanjangan, maksimal 100 huruf.');
    ctx.react('🕐');
    try {
      // judul / link Spotify -> Spotify. Hanya link YouTube yang masih lewat jalur lama di bawah.
      if (!YT_ID.test(input)) {
        const link = parseSpotifyUrl(input);
        if (link?.type === 'track') {
          const url = `https://open.spotify.com/track/${link.id}`;
          const meta = await (await import('../../Library/Musik/spotifysearch.js')).getTrack(link.id).catch(() => null);
          await sendTrack(ctx, { title: 'Lagu Spotify', artist: '', ...meta, url });
        } else {
          const t = pilihLagu(input, await searchSpotify(input));
          if (!t) throw new FriendlyError(`Lagu "${input.slice(0, 40)}" tidak ditemukan di Spotify. Coba tambah nama artisnya.`);
          await sendTrack(ctx, t);
        }
        ctx.react('✅');
        return;
      }
      let hit = cacheFindByQuery(input), info, audio, thumb;
      if (!hit) {
        info = await searchFirst(input);
        if (!info) throw new FriendlyError(`Lagu "${input.slice(0, 40)}" tidak ditemukan. Coba judul / nama artis lain.`);
        const key = ytKey(info.videoId);
        hit = key ? cacheGet(key) : null;
        if (hit) cacheAlias(input, key);
        else {
          [audio, thumb] = await Promise.all([fetchAudio(info), fetchThumb(info)]);
          if (key) cacheSave({ key, meta: info, audio, thumb, query: input });
        }
      }
      if (hit) ({ meta: info, audio, thumb } = hit);

      const caption = card('LUCIUS MUSIC', [
        `🎧 ${info.title}`, row('Channel', info.author || '-'), row('Durasi', info.timestamp || '-'), row('Views', fmtNum(info.views)), row('Upload', info.ago || '-'), '', '◈ Sumber', info.url,
      ]);
      if (thumb) await ctx.send({ image: thumb, caption }, { quoted: ctx.m }).catch(() => ctx.reply(caption));
      else await ctx.reply(caption);
      await ctx.send(await mp3Message(audio, cleanName(info.title)), { quoted: ctx.m });
      ctx.react('✅');
    } catch (e) {
      ctx.react('❌');
      if (e instanceof FriendlyError) throw e;
      console.log('[PLAY]', e?.stack || e);
      throw new FriendlyError(`Play gagal: ${String(e?.message || 'tidak diketahui').slice(0, 120)}`);
    }
  }),
};
