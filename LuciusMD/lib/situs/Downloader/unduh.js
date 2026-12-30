/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Downloader/unduh.js — mesin downloader (dipindah dari bot-downloader v3.1).
// Utama: yt-dlp. Cadangan tanpa API key (server pihak ketiga, bisa mati sewaktu-waktu): IG, FB, X, Threads, Likee, lalu baca halaman (og:video).
// Hasil: { mode, files: [{ name, kind, buffer }], audio?: { name, buffer }, caption }
import { safeFetch } from '../../modul/Core/Jaringan/safefetch.js';
import { FriendlyError } from '../../modul/Core/Jaringan/netutil.js';
import S from '../../modul/Core/setting.js';
import { ytdlp, ytdlpSearch, kindOf } from './ytdlp.js';
import * as ythub from './ytdownloaderhub.mjs';
import { savefrom, pickFormat, SAVEFROM_HOSTS } from './savefrom.js';
import { searchTracks as spotifyTracks, getTrack, getCollection, parseSpotifyUrl, resolveShortLink } from '../Musik/spotifysearch.js';
import { ff, withTmp } from '../../modul/Stiker/stk-core.js';
import fs from 'node:fs';
import path from 'node:path';

/** hanya untuk tes */
export const hooks = { fetch: safeFetch, ytdlp, spotifyTracks, ytSearch: null, scSearch: null, hub: ythub };
export { getCollection, parseSpotifyUrl, resolveShortLink };

const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36' };
const maxBytes = () => S.num('layanan.downloader.maxMB', 100) * 1024 * 1024;
const q = encodeURIComponent;

const C = (hosts, mode = 'auto', label = '') => ({ hosts, mode, label });
const YT = ['youtube.com', 'youtu.be'];
/** Peta perintah -> situs. mode: auto (video/foto) | both (video + MP3) | video | audio | tt | spotify | mediafire | gdrive | dropbox | github | fdroid */
export const SITES = {
  ig: C(['instagram.com'], 'auto', 'INSTAGRAM'),
  fb: C(['facebook.com', 'fb.watch', 'fb.com'], 'auto', 'FACEBOOK'),
  yt: C(YT, 'both', 'YOUTUBE'),
  ytmp4: C(YT, 'video', 'YOUTUBE MP4'),
  ytmp3: C(YT, 'audio', 'YOUTUBE MP3'),
  x: C(['x.com', 'twitter.com'], 'auto', 'X / TWITTER'),
  threads: C(['threads.net', 'threads.com'], 'auto', 'THREADS'),
  pindl: C(['pinterest.com', 'pin.it'], 'auto', 'PINTEREST'),
  cc: C(['capcut.com'], 'auto', 'CAPCUT'),
  snackvideo: C(['snackvideo.com', 'sck.io'], 'auto', 'SNACKVIDEO'),
  likee: C(['likee.video', 'likee.com'], 'auto', 'LIKEE'),
  soundcloud: C(['soundcloud.com'], 'audio', 'SOUNDCLOUD'),
  spotify: C(['spotify.com', 'spotify.link'], 'spotify', 'SPOTIFY'),
  bili: C(['bilibili.tv', 'bilibili.com', 'bili.im', 'b23.tv'], 'auto', 'BILIBILI'),
  mediafire: C(['mediafire.com'], 'mediafire', 'MEDIAFIRE'),
  gdrive: C(['drive.google.com'], 'gdrive', 'GOOGLE DRIVE'),
  dropbox: C(['dropbox.com'], 'dropbox', 'DROPBOX'),
  github: C(['github.com', 'githubusercontent.com'], 'github', 'GITHUB'),   // termasuk gist.github.com, raw/gist.githubusercontent.com, codeload.github.com
  fdroid: C(['f-droid.org'], 'fdroid', 'F-DROID'),
};

const match = (hosts, host) => hosts.some((h) => host === h || host.endsWith(`.${h}`));

/** Tebak perintah dari link (untuk .dl) */
export function detect(input) {
  let host;
  try { host = new URL(input).hostname; } catch { return null; }
  return Object.keys(SITES).find((c) => match(SITES[c].hosts, host)) || null;
}

/* ---------- jaringan ---------- */
async function get(url, headers = {}, opts = {}) {
  const r = await hooks.fetch(String(url), { timeout: 60_000, maxBytes: 5 * 1024 * 1024, headers: { ...UA, ...headers }, ...opts });
  if (r.status < 200 || r.status >= 300) throw new Error(`server membalas ${r.status}`);
  return r;
}
const json = async (url, headers) => JSON.parse((await get(url, headers)).buffer.toString('utf8'));
const html = async (url, headers) => (await get(url, headers)).buffer.toString('utf8');

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'video/mp4': '.mp4', 'audio/mpeg': '.mp3' };
/** Unduh file -> { name, kind, buffer } (nama dari content-disposition / URL) */
async function save(url, fallback, headers = {}) {
  const r = await get(url, headers, { timeout: 300_000, maxBytes: maxBytes() });
  if (r.mime === 'text/html') throw new Error('link bukan file publik');
  if (!r.buffer?.length) throw new Error('file kosong');
  const cd = String(r.headers?.['content-disposition'] || '');
  let name = cd.match(/filename\*=UTF-8''([^;]+)/i)?.[1] || cd.match(/filename="?([^";]+)/i)?.[1]
    || (() => { try { return new URL(r.url).pathname.split('/').pop(); } catch { return ''; } })() || fallback;
  try { name = decodeURIComponent(name); } catch { /* biarkan */ }
  name = path.basename(name).replace(/[\\/:*?"<>|]/g, '_').slice(-80) || fallback;
  if (EXT[r.mime] && !path.extname(name)) name += EXT[r.mime];
  return { name, kind: kindOf(name), buffer: r.buffer };
}
async function saveAll(urls) {
  const out = [];
  for (const [i, url] of urls.filter(Boolean).slice(0, 10).entries()) out.push(await save(url, `media_${i + 1}`));
  if (!out.length) throw new Error('media tidak ditemukan');
  return out;
}
const unescapeUrl = (s) => String(s).replaceAll('&amp;', '&').replaceAll('\\u002F', '/').replaceAll('\\/', '/');


/** Cadangan savefrom.co.id (YT / IG / FB / X). mode audio -> MP3; selain itu video (atau foto). */
async function viaSavefrom(mode, href) {
  const items = await savefrom(href);
  const files = []; let caption = ''; let title = '';
  for (const [i, it] of items.slice(0, 10).entries()) {
    title ||= String(it.meta?.title || it.title || '').slice(0, 200);
    caption ||= String(it.meta?.title || it.title || '').slice(0, 900);
    if (mode === 'audio') {
      const a = pickFormat(it, 'audio');
      if (a) { files.push(await saveAs(a.url, `audio_${i + 1}`, a.ext, 'audio')); continue; }
      const v = pickFormat(it, 'video');   // tidak ada format audio -> ambil video lalu jadikan MP3
      if (v) { const f = await saveAs(v.url, `audio_${i + 1}`, v.ext, 'video'); files.push(await videoToMp3(f.buffer, baseNameOf(title) || 'audio')); }
    } else {
      const v = pickFormat(it, 'video') || pickFormat(it, 'image');
      if (v) files.push(await saveAs(v.url, `media_${i + 1}`, v.ext, v.kind));
    }
  }
  if (!files.length) throw new Error('savefrom tidak punya format yang cocok');
  console.log(`[UNDUH savefrom] ${files.length} file (${files.map((f) => f.kind).join(',')})`);
  return { files, caption, meta: { title } };
}
const baseNameOf = (t) => String(t || '').replace(/[\\/:*?"<>|]/g, '_').slice(0, 80);
/** save() + pastikan nama punya ekstensi yang benar (link savefrom sering tanpa ekstensi) */
async function saveAs(url, fallback, ext, kind) {
  const f = await save(url, `${fallback}.${ext}`, { referer: 'https://savefrom.co.id/' });
  if (f.kind !== kind) { const name = `${fallback}.${ext}`; return { name, kind, buffer: f.buffer }; }
  return f;
}

/** MP3 dari video (ffmpeg) */
export async function videoToMp3(buffer, name = 'audio') {
  return withTmp(async (dir) => {
    const input = path.join(dir, 'in.bin'); const out = path.join(dir, 'out.mp3');
    fs.writeFileSync(input, buffer);
    await ff(['-i', input, '-vn', '-c:a', 'libmp3lame', '-b:a', '128k', out]);
    return { name: `${name}.mp3`, kind: 'audio', buffer: fs.readFileSync(out) };
  });
}

/* ---------- cadangan tanpa yt-dlp ---------- */
async function backup(cmd, u) {
  let urls = []; let caption = '';
  try {
    if (cmd === 'ig') {
      const d = await json(`https://api.azbry.com/api/download/instagramv2?url=${q(u.href)}`);
      urls = d.links?.map((l) => l.url) || []; caption = d.links?.[0]?.text || '';
    } else if (cmd === 'fb') {
      const d = await json(`https://api.azbry.com/api/download/facebook?url=${q(u.href)}`);
      const m = d.result?.medias || [];
      urls = [(m.find((x) => x.quality === 'hd') || m.find((x) => x.quality === 'sd') || m[0])?.url];
    } else if (cmd === 'x') {
      const d = await json(`https://api.fxtwitter.com/status/${u.pathname.match(/status\/(\d+)/)?.[1]}`);
      urls = d.tweet?.media?.all?.map((m) => m.url) || []; caption = d.tweet?.text || '';
    } else if (cmd === 'threads') {
      const d = (await json(`https://workers-playground-cool-wood-c008.accoutydusra.workers.dev?url=${q(u.href)}`,
        { origin: 'https://threadsvid.com', referer: 'https://threadsvid.com/' })).data || {};
      urls = [...(d.video?.qualities?.slice(0, 1) || []), ...(d.images?.urls || [])].map((x) => x.url);
    } else if (cmd === 'likee') {
      const r = await get('https://likeedownloader.com/process', { 'x-requested-with': 'XMLHttpRequest', 'content-type': 'application/x-www-form-urlencoded' },
        { method: 'POST', body: new URLSearchParams({ id: u.href, locale: 'en' }).toString() });
      const t = JSON.parse(r.buffer.toString('utf8')).template || '';
      urls = [t.match(/without_watermark[^>]+href="([^"]+)"/)?.[1]];
    }
  } catch (e) { console.log(`[UNDUH cadangan ${cmd}]`, e.message); }
  if (!urls.filter(Boolean).length) {
    // terakhir: baca data video / foto dari halaman
    const page = await html(u.href, { 'user-agent': 'facebookexternalhit/1.1' });
    const hit = page.match(/property="og:video(?::secure_url)?" content="([^"]+)"/)
      || page.match(/"(?:contentUrl|videoUrl|video_url)"\s*:\s*"(http[^"]+)"/)
      || (['ig', 'fb', 'pindl', 'threads'].includes(cmd) && page.match(/property="og:image" content="([^"]+)"/));
    if (hit) urls = [unescapeUrl(hit[1])];
  }
  return { files: await saveAll(urls), caption };
}

/* ---------- khusus ---------- */
/**
 * Cari lagu Spotify -> sampai 10 hasil { title, artist, url, image, duration }. HANYA untuk mencari link, bukan untuk mengunduh lagunya.
 * Sumber (berurutan, tanpa API key): (1) nexray (2) server spotify-api milik sendiri bila diisi di lib/modul/Core/setting.js -> layanan.downloader.spotifySearch
 * (alamat dasar, mis. https://spotify-api-kamu.vercel.app ; dicoba /search?q=<judul> dan /api/search?q=<judul>).
 */
const pick = (o, ...ks) => { for (const k of ks) if (o?.[k] != null && o[k] !== '') return o[k]; return ''; };
function normTrack(x) {
  const url = pick(x, 'url', 'link', 'uri', 'spotify_url', 'external_url') || pick(x?.external_urls, 'spotify') || (x?.id ? `https://open.spotify.com/track/${x.id}` : '');
  if (!/^https?:\/\/(open\.)?spotify\.com\/track\//i.test(url) && !/spotify\.link\//i.test(url)) return null;
  const artist = pick(x, 'artist', 'artists', 'author', 'singer');
  return {
    title: String(pick(x, 'title', 'name', 'track') || 'Tanpa judul'),
    artist: Array.isArray(artist) ? artist.map((a) => a?.name || a).join(', ') : String(artist?.name || artist || ''),
    url,
    image: pick(x, 'image', 'artworkUrl', 'thumbnail', 'cover', 'thumb') || x?.album?.images?.[0]?.url || '',
    duration: String(pick(x, 'duration', 'durasi') || ''),
  };
}
const listOf = (d) => {
  const c = [d?.result, d?.results, d?.data, d?.tracks?.items, d?.tracks, d?.items, d];
  return c.find((v) => Array.isArray(v)) || [];
};
export async function searchSpotify(query) {
  const input = String(query || '').trim();
  // (1) mesin sendiri (token anonim Spotify, diport dari repo spotify-api) -> metadata resmi, urutan paling relevan
  try { const t = await hooks.spotifyTracks(input); if (t.length) return t.slice(0, 10); } catch (e) { console.log('[UNDUH spotify cari lokal]', e.message); }
  // (2) cadangan: nexray, lalu server spotify-api milik sendiri bila diisi
  const custom = S.str('layanan.downloader.spotifySearch', '').replace(/\/+$/, '');
  const sources = [
    `https://api.nexray.eu.cc/search/spotify?q=${q(input)}`,
    ...(custom ? [`${custom}/api/search?query=${q(input)}`, `${custom}/search?q=${q(input)}`] : []),
  ];
  const seen = new Set(); const out = [];
  for (const url of sources) {
    try {
      const d = await json(url);
      for (const x of [...listOf(d), ...(Array.isArray(d?.tracks) ? d.tracks : [])]) {
        const t = normTrack(x);
        if (t && !seen.has(t.url)) { seen.add(t.url); out.push(t); }
      }
    } catch (e) { console.log('[UNDUH spotify cari]', e.message); }
    if (out.length >= 10) break;
  }
  return out.slice(0, 10);
}

/**
 * Scrape spotidown.app (alur berantai ala situs downloader): halaman dibaca -> form + input tersembunyi (token acak) dikirim bersama link Spotify
 * ke /action -> balasan (JSON { data: "<html>" } atau HTML) berisi form langkah berikut (/action/track, dst) atau tombol unduh -> diulang sampai ketemu tautan MP3.
 * Alamat dasar: lib/modul/Core/setting.js -> layanan.downloader.spotidown. Setiap langkah dicatat di log ([SPOTIDOWN]) supaya mudah dilacak. Gagal -> Error, pemanggil lanjut ke cadangan.
 */
const deepUrls = (v, out = []) => {
  if (typeof v === 'string') { if (/^https?:\/\//i.test(v)) out.push(v); }
  else if (v && typeof v === 'object') for (const x of Object.values(v)) deepUrls(x, out);
  return out;
};
const attr = (tag, name) => unescapeUrl(tag.match(new RegExp(`${name}=["']([^"']*)["']`, 'i'))?.[1] ?? '').replaceAll('&quot;', '"');
function formsOf(h) {
  return [...String(h).matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)].map((m) => ({
    action: attr(m[1], 'action'),
    fields: Object.fromEntries([...m[2].matchAll(/<input\b[^>]*>/gi)].map((i) => [attr(i[0], 'name'), attr(i[0], 'value')]).filter(([k]) => k)),
  }));
}
function linksOf(h) {
  return [...String(h).matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)]
    .map((m) => ({ href: attr(m[1], 'href'), text: m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() }))
    .filter((l) => /^https?:|^\//.test(l.href) && !/spotify\.com|\.(jpe?g|png|webp|gif|svg)(\?|$)/i.test(l.href));
}
async function spotidown(link) {
  const base = S.str('layanan.downloader.spotidown', 'https://spotidown.app').replace(/\/+$/, '');
  const cookies = new Map();
  const jar = (r) => { const c = r.headers?.['set-cookie']; for (const x of [].concat(c || [])) { const kv = String(x).split(';')[0]; cookies.set(kv.split('=')[0], kv); } };
  const cookie = () => ({ ...(cookies.size ? { cookie: [...cookies.values()].join('; ') } : {}) });
  const abs = (u) => { try { return new URL(u, `${base}/`).href; } catch { return ''; } };
  // form selalu dikirim ke situs yang sama (alamat lain di HTML diabaikan); galat jaringan diberi nama host-nya supaya terlacak di log
  const same = (u) => { try { const x = new URL(u, `${base}/`); return `${base}${x.pathname}${x.search}`; } catch { return `${base}/action`; } };
  const call = async (url, ...rest) => { try { return await get(url, ...rest); } catch (e) { throw new Error(`${new URL(url).host} -> ${e.message}`); } };

  const home = await call(`${base}/en7`, { referer: `${base}/` }); jar(home);
  const page = home.buffer.toString('utf8');
  const first = formsOf(page).find((f) => /action/i.test(f.action) || Object.keys(f.fields).length) || { action: '/action', fields: {} };
  let step = { action: first.action || '/action', fields: { ...first.fields, url: link } };

  for (let n = 1; n <= 3; n++) {
    const r = await call(same(step.action), { 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8', 'x-requested-with': 'XMLHttpRequest', origin: base, referer: `${base}/en7`, ...cookie() },
      { method: 'POST', body: new URLSearchParams(step.fields).toString() });
    jar(r);
    const txt = r.buffer.toString('utf8'); let d = null; try { d = JSON.parse(txt); } catch { /* HTML langsung */ }
    console.log(`[SPOTIDOWN] langkah ${n} ${step.action}: ${txt.replace(/\s+/g, ' ').slice(0, 140)}`);
    if (d?.error === true || d?.status === 'error') throw new Error(String(d.message || d.msg || d.data || 'ditolak spotidown').replace(/<[^>]+>/g, '').slice(0, 100));
    const h = d ? String(d.data ?? d.html ?? d.result ?? '') : txt;
    const links = [...linksOf(h), ...(d ? deepUrls(d).map((href) => ({ href, text: '' })) : [])];
    const mp3 = links.find((l) => /\.mp3(\?|$)/i.test(l.href)) || links.find((l) => /mp3|audio/i.test(l.text) && /download|dl|get|file|\.mp3/i.test(l.text + l.href)) || (n > 1 && links.find((l) => /download|dl|convert/i.test(l.text + l.href)));
    if (mp3) { const file = abs(mp3.href); console.log(`[SPOTIDOWN] unduh MP3 dari ${new URL(file).host}`); return save(file, 'lagu.mp3', { referer: `${base}/`, ...cookie() }); }
    const next = formsOf(h).find((f) => f.action || Object.keys(f.fields).length);
    if (!next) throw new Error('tidak ada tautan MP3 maupun langkah lanjutan di balasan');
    step = { action: next.action || step.action, fields: next.fields };
  }
  throw new Error('tautan MP3 tidak ditemukan setelah 3 langkah');
}

/**
 * Cocokkan lagu Spotify -> video YouTube (ide dari spotDL: nama + artis + DURASI). Skor tertinggi menang.
 * meta = { title, artist, ms }. return URL video atau '' bila tidak ada yang cukup cocok.
 */
// versi lain yang BUKAN lagu aslinya (penalti besar) vs video lirik (audio sama, penalti kecil)
const BAD = /\b(live|cover|remix|karaoke|reaction|slowed|sped ?up|nightcore|8d|instrumental|acoustic|akustik|versi|version|tutorial|reverb|mashup|piano|remaster(?:ed)?)\b/i;
const SOFT = /\b(lirik|lyrics?|lyric video|visualizer)\b/i;
const norm = (x) => String(x || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
export function scoreVideo(v, meta) {
  const title = norm(v.title); const chan = norm(v.author?.name || v.channel || '');
  const wantT = norm(meta.title).replace(/\b(feat|ft|with)\b.*$/, '').trim();
  const artists = String(meta.artist || '').split(/,|&| x /i).map(norm).filter(Boolean);
  let sc = 0;
  if (wantT && title.includes(wantT)) sc += 40; else if (wantT) sc += (wantT.split(' ').filter((w) => w.length > 2 && title.includes(w)).length / Math.max(1, wantT.split(' ').length)) * 25;
  if (artists.some((a) => title.includes(a) || chan.includes(a))) sc += 25;
  if (/ topic$/.test(chan) || chan.endsWith('vevo')) sc += 12;
  if (/official audio|official music video|audio/.test(title)) sc += 4;
  const sec = Number(v.seconds ?? v.duration?.seconds ?? 0);
  if (meta.ms && sec) { const d = Math.abs(sec - meta.ms / 1000); sc += d <= 3 ? 30 : d <= 8 ? 20 : d <= 15 ? 6 : -30; }
  if (BAD.test(v.title || '') && !BAD.test(meta.title || '')) sc -= 40;
  if (SOFT.test(v.title || '') && !SOFT.test(meta.title || '')) sc -= 8;
  return sc;
}
async function ytSearch(query) {
  if (hooks.ytSearch) return hooks.ytSearch(query);
  const yts = (await import('yt-search')).default;
  return (await yts(query)).videos || [];
}
const rank = (vids, meta) => vids.map((v) => ({ v, sc: scoreVideo(v, meta) })).sort((a, b) => b.sc - a.sc);
/** Sampai n URL video YouTube terbaik (skor >= 35), urut dari yang paling cocok */
export async function pickYoutube(meta, n = 1) {
  const query = `${meta.artist || ''} ${meta.title || ''}`.trim();
  if (!query) return [];
  const ranked = rank((await ytSearch(`${query} audio`)).slice(0, 8), meta);
  console.log('[UNDUH spotify] kandidat YouTube:', ranked.slice(0, 3).map((x) => `${x.sc.toFixed(0)}:${String(x.v.title).slice(0, 40)}`).join(' | '));
  return ranked.filter((x) => x.sc >= 35).slice(0, n).map((x) => x.v.url || `https://www.youtube.com/watch?v=${x.v.videoId}`);
}
/** Cadangan saat YouTube minta login (bot check): SoundCloud lewat yt-dlp, dipilih dengan skor yang sama */
export async function pickSoundcloud(meta) {
  const query = `${meta.artist || ''} ${meta.title || ''}`.trim();
  if (!query) return '';
  const vids = await (hooks.scSearch ? hooks.scSearch(query) : ytdlpSearch(`scsearch5:${query}`));
  const ranked = rank(vids, meta);
  console.log('[UNDUH spotify] kandidat SoundCloud:', ranked.slice(0, 3).map((x) => `${x.sc.toFixed(0)}:${String(x.v.title).slice(0, 40)}`).join(' | '));
  return ranked[0] && ranked[0].sc >= 35 ? ranked[0].v.url : '';
}

/** Proxy spotidown milik sendiri (tools/spotidown-proxy: Chrome headless menjalankan reCAPTCHA). Alamat proxy dipercaya (boleh lokal), tautan MP3-nya tetap lewat save() */
async function spotidownProxy(link) {
  const base = S.str('layanan.downloader.spotidownProxy', '').replace(/\/+$/, '');
  if (!base) throw new Error('proxy belum diisi (lib/modul/Core/setting.js -> layanan.downloader.spotidownProxy)');
  const id = String(link).match(/track\/([A-Za-z0-9]+)/)?.[1];
  if (!id) throw new Error('bukan link track Spotify');
  const key = S.str('layanan.downloader.spotidownKey', '');
  const res = await fetch(`${base}/resolve/${id}`, { headers: key ? { 'x-key': key } : {}, signal: AbortSignal.timeout(90_000) }).catch((e) => { throw new Error(`proxy tidak terjangkau: ${e.message}`); });
  const d = await res.json().catch(() => ({}));
  if (!res.ok || d.error || !d.url) throw new Error(`proxy: ${String(d.message || `HTTP ${res.status}`).slice(0, 100)}`);
  console.log(`[SPOTIDOWN-PROXY] dapat tautan MP3 (${new URL(d.url).host})`);
  return { file: await save(d.url, 'lagu.mp3', { referer: 'https://spotidown.app/' }), name: [d.artist, d.name].filter(Boolean).join(' - ') };
}

async function spotify(input, hint = '', given = null, free = false) {   // free: hanya sumber MP3 gratis (tanpa YouTube / SoundCloud) — dipakai .play2
  let link = /^https?:/.test(input) ? input : ''; let title = input;
  let meta = given && given.title ? given : null;   // { title, artist, ms } dari hasil pencarian / daftar playlist
  if (link) {
    if (!meta) { const id = parseSpotifyUrl(link)?.id; if (id) meta = await getTrack(id).catch((e) => { console.log('[UNDUH spotify] metadata lagu gagal:', e.message); return null; }); }
    title = hint || (meta ? `${meta.title} ${meta.artist}`.trim() : '') || (await json(`https://open.spotify.com/oembed?url=${q(link)}`).catch(() => ({}))).title || '';
  } else {
    const hit = (await searchSpotify(input).catch(() => []))[0];
    if (hit) { link = hit.url; title = `${hit.title} ${hit.artist}`; meta = hit; }
  }
  const sources = link ? [
    ...(S.str('layanan.downloader.spotidownProxy', '') ? [() => spotidownProxy(link)] : []),
    // spotidown.app dilindungi reCAPTCHA v3 -> scrape polos selalu 'error_token'; hanya dicoba bila spotidownDirect: true
    ...(S.bool('layanan.downloader.spotidownDirect', false) ? [async () => ({ file: await spotidown(link), name: title })] : []),
    async () => {
      const d = (await json(`https://api.nexray.eu.cc/downloader/spotify?url=${q(link)}`)).result;
      return { file: await save(d.url, 'lagu.mp3'), name: `${d.artist} - ${d.title}` };
    },
    async () => {
      const d = await json(`https://api.azbry.com/api/download/spotify?url=${q(link)}`);
      return { file: await save(d.downloadLink || d.rawLink, 'lagu.mp3', { referer: 'https://musicfab.org/' }), name: title };
    },
  ] : [];
  for (const source of sources) {
    try { const { file, name } = await source(); return { files: [], audio: file, caption: `${name}\n${link}`, meta: { title: name } }; } catch (e) { console.log('[UNDUH spotify]', e.message); }
  }
  if (!title) throw new Error('lagu tidak ditemukan');
  if (free) throw new FriendlyError('MP3 lagu belum bisa diambil dari sumber gratis (spotidown proxy / nexray / azbry). Coba lagi sebentar atau judul lain.');
  console.log('[UNDUH spotify] semua sumber MP3 gagal, cari di YouTube:', title);
  const m = meta || { title, artist: '', ms: 0 };
  let r = null; let blocked = false;
  const targets = [];
  if (meta) { try { targets.push(...await pickYoutube(meta, 2)); } catch (e) { console.log('[UNDUH spotify] pencocokan YouTube gagal:', e.message); } }
  if (!targets.length) targets.push(`ytsearch1:${title} audio`);
  for (const t of targets) {
    try { r = await hooks.ytdlp(t, { audio: true }); break; } catch (e) {
      console.log('[UNDUH spotify] YouTube gagal:', e.message);
      if (/sign in|not a bot|cookies|429|too many requests/i.test(e.message)) { blocked = true; break; }   // IP yang sama -> kandidat lain pun diblokir
    }
  }
  if (!r) {
    try { const u = await pickSoundcloud(m); if (u) r = await hooks.ytdlp(u, { audio: true }); } catch (e) { console.log('[UNDUH spotify] SoundCloud gagal:', e.message); }
  }
  if (!r?.files?.[0]) throw new FriendlyError(blocked
    ? 'YouTube memblokir server ini (minta login) dan SoundCloud tidak punya lagunya. Isi cookies.txt YouTube di lib/modul/Core/setting.js -> layanan.downloader.cookies, atau pakai .play2.'
    : 'MP3 lagu tidak berhasil diambil dari sumber mana pun. Coba lagu lain.');
  return { files: [], audio: r.files[0], caption: `${title} (dari YouTube)${link ? `\n${link}` : ''}`, meta: { title } };
}


/* ---------- GitHub: repo, release, gist, raw, blob, tree, commit ---------- */
const GH_SKIP = /\.(sha\d*|md5|sig|asc|sbom|txt)$/i;   // berkas pendamping release (checksum, tanda tangan) tidak ikut dikirim
const ghJson = (url) => json(url, { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' });
const rename = (f, name) => { const n = path.basename(String(name || f.name)).replace(/[\\/:*?"<>|]/g, '_').slice(-80) || f.name; return { ...f, name: n, kind: kindOf(n) }; };
const ghNotFound = (what) => new FriendlyError(`${what} tidak ditemukan (dihapus / privat / link salah).`);

async function zipFiles(files, name) {
  const JSZip = (await import('jszip')).default;
  const z = new JSZip(); for (const f of files) z.file(f.name, f.buffer);
  return { name, kind: kindOf(name), buffer: await z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }) };
}

/** gist.github.com/<user>/<id>[/<sha>] -> semua berkas gist (API -> cadangan scrape halaman -> raw berkas pertama) */
async function gistHost(u) {
  const segs = u.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  if (segs.includes('raw') || segs.includes('archive')) return { files: [await save(u.href, 'gist.txt')], caption: '' };   // link raw / zip langsung
  const id = segs.length >= 2 ? segs[1] : segs[0];
  const sha = /^[0-9a-f]{40}$/i.test(segs[2] || '') ? segs[2] : '';
  if (!id || !/^[0-9a-f]{6,}$/i.test(id)) throw new FriendlyError('Format link gist: gist.github.com/user/id');
  const user = segs.length >= 2 ? segs[0] : '';
  let files = []; let limited = false;
  try {
    const g = await ghJson(`https://api.github.com/gists/${id}${sha ? `/${sha}` : ''}`);
    for (const f of Object.values(g.files || {})) if (f.raw_url) files.push(rename(await save(f.raw_url, f.filename), f.filename));
  } catch (e) {
    console.log('[UNDUH github] API gist gagal, coba halaman:', e.message);
    limited = /403|429/.test(e.message);
    files = [];
    try {
      const page = await html(`https://gist.github.com/${user ? `${user}/` : ''}${id}`);
      const raws = [...new Set([...page.matchAll(/href="(\/[^"]+\/raw\/[0-9a-f]{40}\/[^"]+)"/g)].map((m) => m[1]))].slice(0, 10);
      for (const r of raws) files.push(rename(await save(`https://gist.github.com${r}`, 'gist.txt'), decodeURIComponent(r.split('/').pop())));
    } catch (e2) { console.log('[UNDUH github] halaman gist gagal:', e2.message); }
    if (!files.length && user) { try { files = [await save(`https://gist.githubusercontent.com/${user}/${id}/raw`, 'gist.txt')]; } catch { /* lanjut */ } }
  }
  if (!files.length) throw limited ? new FriendlyError('GitHub membatasi permintaan (rate limit) dan halaman gist juga tidak bisa dibaca. Coba lagi nanti, .') : ghNotFound('Gist');
  if (files.length > 10) files = [await zipFiles(files, `gist-${id.slice(0, 8)}.zip`)];
  return { files, caption: '' };
}

/** Release: tag tertentu / terbaru -> aset (maks 3, tanpa checksum), tanpa aset -> zip kode sumber */
async function releaseHost(owner, name, tag) {
  let rel;
  try { rel = await ghJson(`https://api.github.com/repos/${owner}/${name}/releases/${tag ? `tags/${q(tag)}` : 'latest'}`); } catch (e) {
    if (/403|429/.test(e.message)) throw new FriendlyError('GitHub membatasi permintaan (rate limit). Coba lagi nanti, .');
    throw ghNotFound('Release');
  }
  const aset = (rel.assets || []).filter((a) => !GH_SKIP.test(a.name));
  const muat = aset.filter((a) => !a.size || a.size <= maxBytes()).slice(0, 3);
  if (aset.length && !muat.length) throw new FriendlyError(`Semua berkas release lebih besar dari batas ${S.num('layanan.downloader.maxMB', 100)} MB.`);
  if (muat.length) return { files: await Promise.all(muat.map(async (a) => rename(await save(a.browser_download_url, a.name), a.name))), caption: '' };
  return { files: [await save(`https://github.com/${owner}/${name}/archive/refs/tags/${q(rel.tag_name)}.zip`, `${name}-${rel.tag_name}.zip`)], caption: '' };
}

async function githubHost(u) {
  const host = u.hostname;
  if (host === 'gist.github.com') return gistHost(u);
  if (host.endsWith('githubusercontent.com') || host === 'codeload.github.com') return { files: [await save(u.href, 'file.bin')], caption: '' };   // raw / gist raw / zip langsung
  const segs = u.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const [owner, repoRaw, kind] = segs;
  if (!repoRaw) throw new FriendlyError('Tulis link repo, mis. github.com/user/repo (atau link gist / release / file).');
  const name = repoRaw.replace(/\.git$/, '');
  const one = (f) => ({ files: [f], caption: '' });
  if (kind === 'releases') {
    if (segs[3] === 'download') return one(await save(u.href, 'asset.bin'));
    return releaseHost(owner, name, segs[3] === 'tag' ? segs.slice(4).join('/') : '');
  }
  if (kind === 'blob' || kind === 'raw') {   // file tunggal di repo -> raw.githubusercontent.com
    if (segs.length < 5) throw new FriendlyError('Link file GitHub tidak lengkap.');
    return one(await save(`https://raw.githubusercontent.com/${owner}/${name}/${segs.slice(3).map(q).join('/')}`, 'file.txt'));
  }
  if (kind === 'archive' || kind === 'zipball' || kind === 'tarball') return one(await save(u.href, `${name}.zip`));
  if (kind === 'commit' && segs[3]) return one(await save(`https://github.com/${owner}/${name}/archive/${q(segs[3])}.zip`, `${name}-${segs[3].slice(0, 7)}.zip`));
  if (kind === 'tree' && segs[3]) {   // nama branch boleh mengandung "/": coba dari yang terpanjang, maks 5 kali
    let last;
    for (let k = segs.length, n = 0; k >= 4 && n < 5; k -= 1, n += 1) {
      const ref = segs.slice(3, k).join('/');
      try { return one(await save(`https://github.com/${owner}/${name}/archive/${ref.split('/').map(q).join('/')}.zip`, `${name}-${ref.replace(/\//g, '-')}.zip`)); } catch (e) { last = e; }
    }
    throw last || ghNotFound('Branch');
  }
  return one(await save(`https://github.com/${owner}/${name}/archive/HEAD.zip`, `${name}.zip`));   // repo biasa (halaman lain: issues, wiki, dst) -> ZIP cabang utama
}

async function fileHost(mode, u) {
  const one = (file) => ({ files: [file], caption: '' });
  switch (mode) {
    case 'mediafire': {
      const page = await html(u.href);
      const b64 = page.match(/data-scrambled-url="([^"]+)"/)?.[1];
      const link = b64 ? Buffer.from(b64, 'base64').toString() : page.match(/href="(https:\/\/download[^"]+mediafire\.com[^"]+)"/)?.[1];
      if (!link) throw new Error('link MediaFire tidak ditemukan (file privat / dihapus)');
      return one(await save(link, 'file.bin'));
    }
    case 'gdrive': {
      const id = u.pathname.match(/\/d\/([\w-]+)/)?.[1] || u.searchParams.get('id');
      if (!id) throw new Error('ID file tidak ditemukan');
      return one(await save(`https://drive.usercontent.google.com/download?id=${q(id)}&export=download&confirm=t`, 'file.bin'));
    }
    case 'dropbox': u.searchParams.set('dl', '1'); return one(await save(u.href, 'file.bin'));
    case 'github': return githubHost(u);
    case 'fdroid': {
      const id = u.pathname.match(/packages\/([\w.]+)/)?.[1];
      if (!id) throw new Error('package tidak ditemukan');
      const info = await json(`https://f-droid.org/api/v1/packages/${id}`);
      return one(await save(`https://f-droid.org/repo/${id}_${info.suggestedVersionCode}.apk`, `${id}.apk`));
    }
  }
  return null;
}

/**
 * Unduh. cmd = kunci SITES atau 'dl' (deteksi otomatis dari link).
 * Throw FriendlyError dengan pesan yang bisa langsung dibaca pengguna.
 */
/** ytdownloaderhub.com: utama untuk YouTube, cadangan terakhir untuk situs lain. null = gagal */
async function viaHub(mode, url) {
  try {
    const data = await hooks.hub.info(url);
    const muat = data.options.filter((o) => !o.sizeOverLimit && (!o.filesizeMb || o.filesizeMb * 1024 * 1024 <= maxBytes()));
    const audio = mode === 'audio';
    let pilih;
    if (audio) pilih = muat.find((o) => o.formatId === 'audio:mp3') || muat.find((o) => o.formatId.startsWith('audio:'));
    else {
      // resolusi tertinggi sampai 720p; kalau semua di atas itu, ambil yang paling kecil
      const video = muat.filter((o) => o.formatId.startsWith('video:') && o.ext === 'mp4');
      const tinggi = (o) => o.qualityHeight || parseInt(o.label, 10) || 0;
      video.sort((a, b) => tinggi(b) - tinggi(a));
      pilih = video.find((o) => tinggi(o) <= 720) || video.at(-1);
    }
    if (!pilih) throw new Error('format tidak tersedia');
    const job = await hooks.hub.download(url, pilih.formatId);
    if (!job.downloadUrl) throw new Error('link unduhan kosong');
    const r = await get(job.downloadUrl, {}, { timeout: 300_000, maxBytes: maxBytes() });
    if (!(r.buffer?.length >= 2048)) throw new Error('file kosong / gagal diambil');
    const title = String(data.title || 'video').replace(/[\\/:*?"<>|]/g, '_').slice(0, 80);
    let file = { name: `${title}.${audio ? pilih.ext : 'mp4'}`, kind: audio ? 'audio' : 'video', buffer: r.buffer };
    if (audio && pilih.ext !== 'mp3') file = { ...(await videoToMp3(r.buffer, title)), kind: 'audio' };
    return { files: [file], caption: data.title || '', meta: { title: data.title, uploader: data.uploader, duration: data.duration } };
  } catch (e) {
    console.log('[UNDUH hub] gagal:', String(e?.message || e).slice(0, 140));
    return null;
  }
}

export async function download(cmd, input, opts = {}) {
  input = String(input || '').trim();
  if (cmd === 'dl') { cmd = detect(input); if (!cmd) throw new FriendlyError('Situs itu belum didukung. Ketik .menu downloader untuk daftar situs.'); }
  const site = SITES[cmd];
  if (!site) throw new FriendlyError('Perintah downloader tidak dikenal.');
  const { hosts, mode } = site;
  try {
    if (mode === 'spotify' && !/^https?:/.test(input)) return { mode, ...await spotify(input) };
    if (mode === 'fdroid' && /^[\w.]+$/.test(input)) input = `https://f-droid.org/packages/${input}`;
    let u;
    try { u = new URL(input); } catch { throw new FriendlyError('Link tidak valid.'); }
    if (!/^https?:$/.test(u.protocol) || !match(hosts, u.hostname)) throw new FriendlyError(`Link harus dari ${hosts.join(' / ')}.`);

    if (mode === 'spotify') return { mode, ...await spotify(u.href, opts.hint, opts.track, opts.free) };
    const fh = await fileHost(mode, u);
    if (fh) return { mode, ...fh };

    if (['bili.im', 'b23.tv'].includes(u.hostname)) u = new URL((await get(u.href)).url);   // link pendek -> alamat asli (bilibili.tv / bilibili.com)
    const yt = ['yt', 'ytmp4', 'ytmp3'].includes(cmd) && match(YT, u.hostname);
    if (yt) { const r = await viaHub(mode, u.href); if (r) return { mode, ...r }; }
    try {
      const r = await hooks.ytdlp(u.href, { audio: mode === 'audio', needVideo: mode !== 'audio' && match(YT, u.hostname) });
      // hasil kosong / file rusak (hampir 0 byte) dianggap gagal supaya cadangan jalan, bukan terkirim salah
      if (!r.files?.length || r.files.every((f) => (f.buffer?.length || 0) < 2048)) throw new Error('hasil unduhan kosong');
      return { mode, files: r.files, caption: r.caption, meta: r.meta || {} };
    } catch (e) {
      if (e instanceof FriendlyError && /yt-dlp belum terpasang/.test(e.message)) console.log('[UNDUH] yt-dlp tidak tersedia, pakai cadangan');
      console.log(`[UNDUH ${cmd}] yt-dlp gagal: ${String(e?.message || e).slice(0, 140)}`);
      const sf = ['yt', 'ytmp4', 'ytmp3', 'ig', 'fb', 'x'].includes(cmd) && match(SAVEFROM_HOSTS, u.hostname);
      const viaSf = async () => { try { return { mode, ...await viaSavefrom(mode, u.href) }; } catch (s) { console.log('[UNDUH savefrom] gagal:', s.message); return null; } };
      // YouTube: cadangan scrape halaman tidak berguna -> savefrom dulu. IG / FB / X: API cadangan dulu, lalu savefrom.
      if (sf && match(YT, u.hostname)) { const r = await viaSf(); if (r) return r; }
      if (mode === 'audio') throw e;
      try { return { mode, ...await backup(cmd, u) }; } catch (b) {
        console.log('[UNDUH] cadangan gagal:', b.message);
        if (sf && !match(YT, u.hostname)) { const r = await viaSf(); if (r) return r; }
        if (!yt && ythub.detectPlatform(u.href)) { const r = await viaHub(mode, u.href); if (r) return { mode, ...r }; }
        throw e;
      }
    }
  } catch (e) {
    if (e instanceof FriendlyError) throw e;
    if (/ENOSPC/.test(String(e?.message))) throw new FriendlyError('Penyimpanan server penuh (ENOSPC). Kosongkan ruang di panel (hapus folder temp/, file lama, atau naikkan disk) lalu coba lagi.');
    throw new FriendlyError(`Gagal mengunduh: ${String(e.message || e).slice(0, 160)}`);
  }
}
