/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .tt (video + MP3 / album foto) · .ttmp4 (video) · .ttmp3 (audio)
// Sumber UTAMA: TikWM (data, foto, musik) + yt-dlp (video). CADANGAN: SSSTik (ssstik.io).
// Alamat di Setting/baseapi.js -> layanan.tiktok.tikwm / .ssstik

import * as cheerio from 'cheerio';
import S from '../../Library/Core/setting.js';
import { mp3Message } from '../../Library/Audio/mp3.js';
import { card, info as note } from '../../Library/Menu/ui.js';
import { downloadCaption, dur, count } from '../../Library/Menu/unduhcaption.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { sendAlbum } from '../../Library/Cari/pinterest.js';
import { safeFetch } from '../../Library/Core/Jaringan/safefetch.js';
import { ytdlp } from '../../Library/Downloader/ytdlp.js';

const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
const SSS = () => S.url('layanan.tiktok.ssstik').replace(/\/+$/, '');

const MAX_VIDEO = 60 * 1024 * 1024;
const MAX_AUDIO = 20 * 1024 * 1024;
const MAX_PHOTO = 10 * 1024 * 1024;
const MAX_PHOTOS = 30;

// diganti oleh tes (tanpa internet / tanpa ffmpeg)
export const hooks = { fetch: safeFetch, ytdlp };
export const audio = {
  async convert(buf) {
    const [{ ff, withTmp }, fs, path] = await Promise.all([
      import('../../Library/Stiker/stk-core.js'), import('node:fs'), import('node:path'),
    ]);
    return withTmp(async (dir) => {
      const input = path.join(dir, 'in.bin');
      const output = path.join(dir, 'out.mp3');
      fs.writeFileSync(input, buf);
      await ff(['-i', input, '-vn', '-c:a', 'libmp3lame', '-b:a', '128k', output]);
      return fs.readFileSync(output);
    });
  },
};

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const cut = (s, n) => { const t = clean(s); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };
const uniq = (a) => [...new Set(a.filter(Boolean))];
const isMp3 = (b) => b.subarray(0, 3).toString('latin1') === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0);
const safeName = (s, fb) => String(s || '').replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || fb;

export function findTikTokUrl(text) {
  for (const raw of String(text || '').match(/https?:\/\/[^\s<>"']+/gi) || []) {
    try {
      const u = new URL(raw.replace(/[),.!?]+$/, ''));
      if (/(^|\.)tiktok\.com$/i.test(u.hostname)) return u.href;
    } catch { /* lanjut */ }
  }
  return null;
}

// ─── SSSTIK ───

/** Link ssscdn/tikcdn membungkus alamat asli dalam base64 di path-nya. Ambil alamat aslinya (cadangan). */
function unwrap(href) {
  try {
    for (const part of new URL(href).pathname.split('/').filter(Boolean).reverse()) {
      const d = Buffer.from(part, 'base64').toString('utf8').trim();
      if (/^https?:\/\//i.test(d)) return d;
    }
  } catch { /* bukan base64 */ }
  return null;
}

/**
 * HTML balasan ssstik -> { title, author, cover, videos[], musics[], photos[] }.
 * Tiap kandidat berurutan: link milik ssstik dulu (paling mungkin lolos), alamat asli TikTok sebagai cadangan.
 */
export function parseSsstik(html) {
  const $ = cheerio.load(String(html || ''));
  const videos = [];
  const hd = [];
  const musics = [];
  const photos = [];

  const abs = (h) => { try { const u = new URL(String(h || ''), `${SSS()}/`); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; } };
  const both = (href) => { const raw = unwrap(href); return raw ? [href, raw] : [href]; };

  $('.slide[href], .carousel-item a[href]').each((_, el) => { const u = abs($(el).attr('href')); if (u) photos.push(u); });

  $('a[href]').each((_, el) => {
    const a = $(el);
    const href = abs(a.attr('href'));
    if (!href) return;
    const cls = a.attr('class') || '';
    const label = `${cls} ${a.text()} ${a.attr('title') || ''}`.toLowerCase();
    const host = new URL(href).hostname;
    const media = /download_link|without_watermark|music|slide/.test(cls) || /tikcdn|ssscdn|tiktokcdn|musical\.ly|byteoversea/i.test(host);
    if (!media || photos.includes(href)) return;
    if (/\bmusic\b|mp3|audio/.test(label) || /\.mp3(\?|$)/i.test(href)) musics.push(...both(href));
    else if (/\bhd\b/.test(label)) hd.push(...both(href));
    else videos.push(...both(href));
  });

  return {
    title: clean($('.maintext, .main_text, #video-info h3').first().text()),
    author: clean($('#mainpicture h2, .result_overlay h2, h2').first().text()),
    cover: abs($('#mainpicture img, img.result_author').first().attr('src')),
    videos: uniq([...hd, ...videos]),
    musics: uniq(musics),
    photos: uniq(photos),
  };
}

async function ssstik(url) {
  const base = { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,*/*;q=0.8', 'accept-language': 'id,en;q=0.8' };
  const opt = { timeout: 30_000, maxBytes: 5 * 1024 * 1024 };
  const blocked = () => new FriendlyError('SSSTik menolak koneksi bot (diblokir Cloudflare / captcha). Coba lagi nanti atau ganti IP hosting.');

  let page; let first; let token;
  for (const p of ['/id', '/']) {
    page = `${SSS()}${p}`;
    first = await hooks.fetch(page, { ...opt, headers: base });
    if (first.status === 403 || first.status === 503) throw blocked();
    if (first.status < 200 || first.status >= 300) throw new FriendlyError(`SSSTik tidak bisa dibuka (HTTP ${first.status}).`);
    token = first.buffer.toString('utf8').match(/(?:s_tt\s*=\s*|\btt\s*:\s*)['"]([\w-]+)['"]/i)?.[1];
    if (token) break;
  }
  if (!token) throw new FriendlyError('Token SSSTik tidak ditemukan (tampilan situsnya berubah / ada captcha).');

  const cookie = [].concat(first.headers?.['set-cookie'] || []).map((v) => v.split(';')[0]).filter(Boolean).join('; ');
  const res = await hooks.fetch(`${SSS()}/abc?url=dl`, {
    ...opt,
    method: 'POST',
    body: new URLSearchParams({ id: url, locale: 'id', tt: token }).toString(),
    headers: {
      ...base,
      'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
      origin: SSS(),
      referer: page,
      'hx-current-url': page,
      'hx-request': 'true',
      'hx-target': 'target',
      'hx-trigger': '_gcaptcha_pt',
      ...(cookie ? { cookie } : {}),
    },
  });
  if (res.status === 403 || res.status === 503) throw blocked();
  if (res.status < 200 || res.status >= 300) throw new FriendlyError(`SSSTik membalas HTTP ${res.status}.`);

  const html = res.buffer.toString('utf8');
  const out = parseSsstik(html);
  if (!out.videos.length && !out.musics.length && !out.photos.length) {
    console.log('[TIKTOK ssstik] tanpa media:', clean(cheerio.load(html).text()).slice(0, 200));
    throw new FriendlyError('SSSTik tidak memberi tautan media. Pastikan videonya publik dan linknya benar.');
  }
  return { ...out, link: url };
}


// ─── SUMBER UTAMA: TikWM + yt-dlp ───

const TIKWM = () => S.url('layanan.tiktok.tikwm').replace(/\/+$/, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Data TikTok dari TikWM -> { title, author, cover, videos[], musics[], photos[] } (link relatif dilengkapi) */
export async function tikwm(url) {
  const abs = (h) => (h ? (String(h).startsWith('/') ? `${TIKWM()}${h}` : String(h)) : null);
  let d;
  for (let i = 0; i < 2; i++) {
    const r = await hooks.fetch(`${TIKWM()}/api/?url=${encodeURIComponent(url)}&hd=1`, { timeout: 30_000, maxBytes: 2 * 1024 * 1024, headers: { 'user-agent': UA, accept: 'application/json' } });
    if (r.status < 200 || r.status >= 300) throw new Error(`TikWM HTTP ${r.status}`);
    let j; try { j = JSON.parse(r.buffer.toString('utf8')); } catch { throw new Error('TikWM: balasan bukan JSON'); }
    if (j?.data && (j.code === 0 || j.data.play || j.data.images)) { d = j.data; break; }
    if (i === 0 && /limit/i.test(String(j?.msg))) { await sleep(1500); continue; }
    throw new Error(`TikWM: ${String(j?.msg || 'tanpa data').slice(0, 80)}`);
  }
  return {
    title: clean(d.title),
    author: clean(d.author?.unique_id ? `@${d.author.unique_id}` : d.author?.nickname),
    cover: abs(d.cover || d.origin_cover),
    videos: uniq([abs(d.hdplay), abs(d.play)]),
    musics: uniq([abs(d.music)]),
    photos: uniq((d.images || []).map(abs)),
    duration: d.duration, views: d.play_count, likes: d.digg_count,
  };
}

/** Video lewat yt-dlp -> { title, buffer } */
async function viaYtdlp(url) {
  const r = await hooks.ytdlp(url, { audio: false });
  const v = r.files.find((f) => f.kind === 'video');
  if (!v) throw new Error('yt-dlp tidak menghasilkan video');
  return { title: clean(r.title), buffer: v.buffer };
}

/** Sumber utama. Foto -> TikWM. Video -> yt-dlp (isi file langsung), kalau gagal pakai link video dari TikWM. */
async function primary(link) {
  let meta = null;
  try { meta = await tikwm(link); } catch (e) { console.log('[TIKTOK tikwm]', e?.message || e); }
  if (meta?.photos.length) return { ...meta, link, primary: true };

  try {
    const v = await viaYtdlp(link);
    return {
      title: meta?.title || v.title, author: meta?.author || '', cover: meta?.cover || null, duration: meta?.duration, views: meta?.views, likes: meta?.likes,
      videos: [], musics: meta?.musics || [], photos: [], link, primary: true, buf: { video: v.buffer },
    };
  } catch (e) { console.log('[TIKTOK yt-dlp]', e?.message || e); }

  if (meta && (meta.videos.length || meta.musics.length)) return { ...meta, link, primary: true };
  throw new Error('sumber utama tidak memberi media');
}

/** Utama dulu; gagal -> SSSTik (cadangan) */
async function tiktokInfo(link) {
  try { return await primary(link); } catch (e) {
    console.log('[TIKTOK] sumber utama gagal, pakai SSSTik:', e?.message || e);
    return ssstik(link);
  }
}

// ─── UNDUH FILE ───

const styles = () => [
  { 'user-agent': UA, referer: `${SSS()}/`, accept: '*/*' },
  { 'user-agent': UA, accept: '*/*' },                                    // tanpa referer
  { 'user-agent': UA, referer: `${S.url('layanan.tiktok.web')}/`, accept: '*/*', range: 'bytes=0-' },
];

async function pull(urls, { maxBytes, timeout = 60_000, required = false, label = 'media' } = {}) {
  let last = 'tidak ada alamat';
  for (const url of [].concat(urls || []).filter(Boolean).slice(0, 6)) {
    for (const headers of styles()) {
      try {
        const r = await hooks.fetch(url, { timeout, maxBytes, headers });
        if (r.status < 200 || r.status >= 300 || !r.buffer?.length) throw new Error(`HTTP ${r.status}`);
        if (/^\s*[<{]/.test(r.buffer.subarray(0, 64).toString('latin1'))) throw new Error('balasan bukan file media');
        return r.buffer;
      } catch (e) {
        last = String(e?.message || 'tidak diketahui').slice(0, 80);
        if (!/HTTP 40[13]/.test(last)) break;      // ganti header hanya kalau ditolak (401/403)
      }
    }
  }
  if (required) throw new FriendlyError(`Gagal mengunduh ${label}: ${last}`);
  return null;
}

const pullCover = (info) => (info.cover ? pull(info.cover, { maxBytes: 5 * 1024 * 1024, timeout: 15_000 }) : Promise.resolve(null));

async function audioMessage(info, pre = {}) {
  let buf = pre.music !== undefined ? pre.music : await pull(info.musics, { maxBytes: MAX_AUDIO, timeout: 60_000 });
  const fromVideo = !buf;
  if (!buf) buf = pre.video || info.buf?.video || await pull(info.videos, { maxBytes: MAX_VIDEO, timeout: 90_000, required: true, label: 'audio' });

  let out;
  if (!fromVideo && isMp3(buf)) out = { buffer: buf, mime: 'audio/mpeg', ext: 'mp3' };
  else {
    try { out = { buffer: await audio.convert(buf), mime: 'audio/mpeg', ext: 'mp3' }; } catch (e) {
      if (fromVideo) throw new FriendlyError('Audio gagal diambil dari video. Pastikan ffmpeg terpasang.');
      console.log('[TIKTOK] konversi mp3:', e?.message || e);
      out = { buffer: buf, mime: 'audio/mp4', ext: 'm4a' };
    }
  }
  return mp3Message(out.buffer, safeName(info.title, 'tiktok-audio'), { mime: out.mime, ext: out.ext });
}

// ─── KIRIM ───

export function captionOf(info, label = 'TIKTOK') {
  return downloadCaption({
    label, title: info.title,
    rows: [['Akun', info.author], ['Durasi', dur(info.duration)], ['Foto', info.photos.length ? `${info.photos.length} slide` : ''],
      ['Dilihat', count(info.views)], ['Suka', count(info.likes)], ['Watermark', label.includes('MP3') ? '' : 'Tidak ada ✅']],
    source: info.link,
  });
}

async function sendVideo(ctx, info, caption, { withAudio = false } = {}) {
  if (!info.videos.length && !info.buf?.video) throw new FriendlyError('Video tidak tersedia dari link itu.');
  const [video, thumb, music] = await Promise.all([
    info.buf?.video || pull(info.videos, { maxBytes: MAX_VIDEO, timeout: 90_000, required: true, label: 'video' }),
    pullCover(info),
    withAudio ? pull(info.musics, { maxBytes: MAX_AUDIO, timeout: 60_000 }) : undefined,
  ]);
  await ctx.send({ video, mimetype: 'video/mp4', caption, ...(thumb ? { jpegThumbnail: thumb } : {}) }, { quoted: ctx.m });
  if (!withAudio) return;
  try { await ctx.send(await audioMessage(info, { music, video }), { quoted: ctx.m }); } catch (e) {
    console.log('[TIKTOK] mp3 setelah video:', e?.message || e);
    await ctx.reply(note(`Videonya sudah terkirim, tetapi MP3-nya gagal diambil. Coba ${mainPrefix()}ttmp3 <link>.`)).catch(() => {});
  }
}

async function sendPhotos(ctx, info, caption) {
  const bufs = (await Promise.all(info.photos.slice(0, MAX_PHOTOS).map((u) => pull(u, { maxBytes: MAX_PHOTO, timeout: 30_000 })))).filter(Boolean);
  if (!bufs.length) throw new FriendlyError('Foto ditemukan, tetapi tidak ada yang berhasil diunduh.');
  const sent = await sendAlbum(ctx.sock, ctx.jid, bufs, { caption, quoted: ctx.quoteMsg ? ctx.quoteMsg() : ctx.m });
  if (!sent) throw new FriendlyError('Foto gagal dikirim, coba lagi.');
  if (info.musics.length) {
    try { await ctx.send(await audioMessage(info), { quoted: ctx.m }); } catch (e) { console.log('[TIKTOK] audio slide:', e?.message || e); }
  }
}

async function sendAudio(ctx, info, caption) {
  if (!info.musics.length && !info.videos.length && !info.buf?.video) throw new FriendlyError('Audio tidak tersedia dari link itu.');
  const [message, thumb] = await Promise.all([audioMessage(info), pullCover(info)]);
  if (thumb) await ctx.send({ image: thumb, caption }, { quoted: ctx.m }).catch(() => ctx.reply(caption));
  else await ctx.reply(caption);
  await ctx.send(message, { quoted: ctx.m });
}

// ─── COMMAND ───

const linkOf = (ctx) => findTikTokUrl(ctx.text) || findTikTokUrl(
  ctx.quotedText || ctx.quoted?.text
  || ctx.m?.message?.extendedTextMessage?.contextInfo?.quotedMessage?.conversation
  || ctx.m?.message?.extendedTextMessage?.contextInfo?.quotedMessage?.extendedTextMessage?.text,
);

const help = (title, cmd, what) => card(title, [
  what, '', '◈ Contoh',
  `◇ ${mainPrefix()}${cmd} https://vt.tiktok.com/ZSjXYaBc/`,
  `◇ Atau balas pesan berisi link + ${mainPrefix()}${cmd}`,
  '', '> Link video / foto TikTok, termasuk link pendek (vt / vm).',
]);

const run = (title, cmd, what, work) => safe(async (ctx) => {
  const link = linkOf(ctx);
  if (!link) return ctx.reply(help(title, cmd, what));
  // react status (stiker proses / berhasil / gagal) + kartu proses diurus handler (slow: true)
  const first = await tiktokInfo(link);
  try { await work(ctx, first); } catch (e) {
    if (!first.primary) throw e;                       // sumber utama gagal saat unduh / kirim -> coba cadangan
    console.log('[TIKTOK] kirim dari sumber utama gagal, coba SSSTik:', e?.message || e);
    await work(ctx, await ssstik(link));
  }
});

const base = { sec: 'TikTok', slow: true, cooldown: 10 };

export default [
  {
    ...base, name: 'tt', alias: ['tiktok', 'ttdl', 'tiktokdl', 'ttnowm', 'tt2', 'tiktok2'],
    desc: 'Unduh video TikTok tanpa watermark + MP3-nya (foto dikirim sebagai album)', usage: '<link TikTok>',
    run: run('TIKTOK', 'tt', 'Unduh video TikTok tanpa watermark, lalu MP3-nya menyusul. Kalau isinya foto, dikirim sebagai album.', async (ctx, info) => {
      const caption = captionOf(info);
      if (info.photos.length) return sendPhotos(ctx, info, caption);
      return (info.videos.length || info.buf?.video) ? sendVideo(ctx, info, caption, { withAudio: true }) : sendAudio(ctx, info, caption);
    }),
  },
  {
    ...base, name: 'ttmp4', alias: ['tiktokmp4', 'ttvideo'], desc: 'Unduh TikTok khusus video (MP4)', usage: '<link TikTok>',
    run: run('TIKTOK MP4', 'ttmp4', 'Kirim khusus video MP4 dari link TikTok.', async (ctx, info) => {
      if (info.photos.length) throw new FriendlyError(`Link itu berisi foto, bukan video. Pakai ${mainPrefix()}tt untuk album fotonya.`);
      return sendVideo(ctx, info, captionOf(info, 'TIKTOK MP4'));
    }),
  },
  {
    ...base, name: 'ttmp3', alias: ['tiktokmp3', 'ttaudio'], desc: 'Unduh TikTok khusus audio (MP3)', usage: '<link TikTok>',
    run: run('TIKTOK MP3', 'ttmp3', 'Kirim khusus audio MP3 dari link TikTok.', (ctx, info) => sendAudio(ctx, info, captionOf(info, 'TIKTOK MP3'))),
  },
];
