/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Downloader (dipindah dari bot-downloader v3.1). TikTok ada di tiktok.js.
// Media Sosial: .aio .ig .fb .yt .ytmp4 .ytmp3 .x .threads .pindl .cc .snackvideo .likee .bili .dl   (.bili: 1 pesan, video atau dokumen bila besar)
// File & APK: .mediafire .gdrive .dropbox .github .fdroid · Sistem: .updateytdlp (owner)
import { download, detect, SITES, videoToMp3 } from '../../../situs/Downloader/unduh.js';
import S from '../../Core/setting.js';
import { updateYtdlp } from '../../../situs/Downloader/ytdlp.js';
import { sendAlbum } from '../../../situs/Cari/pinterest.js';
import { mp3Message } from '../../Audio/mp3.js';
import { card, ok, info as note, row } from '../../Menu/ui.js';
import { downloadCaption, dur, size, count } from '../../Menu/unduhcaption.js';
import { mainPrefix } from '../../Core/settings.js';
import { safe, FriendlyError } from '../../Core/Jaringan/netutil.js';

/** hanya untuk tes */
export const hooks = { download, sendAlbum };

const MAX_INLINE_VIDEO = 60 * 1024 * 1024;   // video lebih besar dikirim sebagai dokumen
const MIME = {
  zip: 'application/zip', rar: 'application/x-rar-compressed', '7z': 'application/x-7z-compressed', apk: 'application/vnd.android.package-archive',
  pdf: 'application/pdf', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg',
  wav: 'audio/wav', flac: 'audio/flac', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
};
const cleanName = (s) => String(s || 'file').replace(/[\\/:*?"<>|]/g, '_').slice(0, 100);
const mimeOf = (name) => MIME[(String(name).split('.').pop() || '').toLowerCase()] || 'application/octet-stream';
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const cut = (s, n) => { const t = clean(s); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };
const baseName = (name) => String(name).replace(/\.[a-z0-9]{1,5}$/i, '');

const linkIn = (text) => (String(text || '').match(/https?:\/\/[^\s<>"']+/gi) || []).map((l) => l.replace(/[),.!?]+$/, ''));
const quotedOf = (ctx) => ctx.quotedText || ctx.quoted?.text
  || ctx.m?.message?.extendedTextMessage?.contextInfo?.quotedMessage?.conversation
  || ctx.m?.message?.extendedTextMessage?.contextInfo?.quotedMessage?.extendedTextMessage?.text || '';

/** Link (atau teks, untuk spotify / fdroid) dari pesan atau pesan yang di-reply */
function inputOf(ctx, key) {
  const link = linkIn(ctx.text)[0] || linkIn(quotedOf(ctx))[0];
  if (link) return link;
  if (key === 'fdroid') return clean((ctx.args || []).join(' '));
  return '';
}

/** Downloader file (GitHub, Drive, dll) yang hasilnya lebih dari 1 berkas -> dibungkus jadi 1 ZIP. */
const FILE_KEYS = ['mediafire', 'gdrive', 'dropbox', 'github', 'fdroid'];
export async function satukanZip(res) {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip(), terpakai = new Set();
  for (const f of res.files) {
    let nama = cleanName(f.name || 'file'), n = 2;
    while (terpakai.has(nama.toLowerCase())) nama = cleanName(f.name || 'file').replace(/(\.[^.]*)?$/, (ext) => ` (${n++})${ext}`);
    terpakai.add(nama.toLowerCase());
    zip.file(nama, f.buffer);
  }
  const utama = res.files.find((f) => !/readme|license/i.test(f.name || '')) || res.files[0];
  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  return { ...res, files: [{ name: `${cleanName(baseName(utama.name || 'file'))}.zip`, kind: 'document', buffer }] };
}

/** Caption hasil unduhan: judul, rincian (akun, durasi, ukuran, dll), keterangan asli, sumber. Semua baris diawali "> ". */
export function buildCaption(key, res, source = '') {
  const label = SITES[key].label;
  const m = res.meta || {};
  const main = res.audio || res.files[0] || {};
  const total = [...res.files, ...(res.audio ? [res.audio] : [])].reduce((a, f) => a + (f.buffer?.length || 0), 0);
  const isFile = FILE_KEYS.includes(key);
  const photos = res.files.filter((f) => f.kind === 'image').length;
  const firstLine = clean(String(res.caption || '').split('\n')[0]);
  const title = isFile ? main.name : (m.title || firstLine);
  const rows = isFile
    ? [['Ukuran', size(total)], ['Tipe', (String(main.name || '').split('.').pop() || '').toUpperCase()]]
    : [['Akun', m.uploader], ['Durasi', dur(m.duration)], ['Foto', photos > 1 ? `${photos} slide` : ''], ['Dilihat', count(m.views)], ['Suka', count(m.likes)], ['Ukuran', size(total)]];
  return downloadCaption({ label, title, rows, note: isFile ? '' : String(res.caption || '').replace(/^https?:\S+$/gm, ''), source: /^https?:/.test(source) ? source : '' });
}

async function deliver(ctx, key, res, source) {
  if (FILE_KEYS.includes(key) && res.files.length > 1) res = await satukanZip(res);
  const cap = buildCaption(key, res, source);
  const opt = { quoted: ctx.m };
  const images = res.files.filter((f) => f.kind === 'image');
  const rest = res.files.filter((f) => f.kind !== 'image');

  if (images.length > 1) {
    const sent = await hooks.sendAlbum(ctx.sock, ctx.jid, images.map((f) => f.buffer), { caption: cap, quoted: ctx.quoteMsg ? ctx.quoteMsg() : ctx.m });
    if (!sent) throw new FriendlyError('Foto gagal dikirim, coba lagi.');
  } else if (images.length === 1) await ctx.send({ image: images[0].buffer, caption: cap }, opt);

  let firstVideo = null;
  for (const f of rest) {
    if (f.kind === 'video') {
      firstVideo ||= f;
      if (key === 'bili') {   // Bilibili: SATU pesan = video, atau dokumen bila terlalu besar
        const docName = /\.[a-z0-9]{2,4}$/i.test(f.name || '') ? f.name : `${cleanName(res.meta?.title || 'bilibili')}.mp4`;
        if (f.buffer.length <= MAX_INLINE_VIDEO) {
          await ctx.send({ video: f.buffer, mimetype: 'video/mp4', caption: cap }, opt);
        } else await ctx.send({ document: f.buffer, fileName: docName, mimetype: 'video/mp4', caption: `${cap}\n> ◇ Ukuran terlalu besar untuk video, jadi dikirim sebagai dokumen.` }, opt);
      } else if (f.buffer.length > MAX_INLINE_VIDEO) await ctx.send({ document: f.buffer, fileName: f.name, mimetype: 'video/mp4', caption: cap }, opt);
      else await ctx.send({ video: f.buffer, mimetype: 'video/mp4', caption: cap }, opt);
    } else if (f.kind === 'audio') {
      await ctx.send(await mp3Message(f.buffer, baseName(f.name)), opt);
    } else {
      await ctx.send({ document: f.buffer, fileName: f.name, mimetype: mimeOf(f.name), caption: `${f.name}` }, opt);
    }
  }

  if (res.audio) {
    if (res.caption) await ctx.send({ text: res.caption }, opt).catch(() => {});
    await ctx.send(await mp3Message(res.audio.buffer, baseName(res.audio.name)), opt);
  } else if (res.mode === 'both' && firstVideo) {
    try { const a = await videoToMp3(firstVideo.buffer, 'audio'); await ctx.send(await mp3Message(a.buffer, cut(res.caption, 60) || 'youtube'), opt); } catch (e) {
      console.log('[UNDUH] mp3 setelah video:', e?.message || e);
      await ctx.reply(note(`Videonya sudah terkirim, tetapi MP3-nya gagal dibuat. Coba ${mainPrefix()}ytmp3 <link>.`)).catch(() => {});
    }
  }
}

const help = (name, key, desc, usage) => card(SITES[key]?.label || name.toUpperCase(), [
  desc, '', '◈ Contoh', `◇ ${mainPrefix()}${name} ${usage}`, `◇ Atau balas pesan berisi link + ${mainPrefix()}${name}`,
  ...(SITES[key]?.hosts ? ['', `> Situs: ${SITES[key].hosts.join(', ')}`] : []),
]);

const make = (sec, name, alias, desc, key, usage = '<link>') => ({
  sec, name, alias, desc, usage, slow: true, cooldown: 15,
  run: safe(async (ctx) => {
    const input = inputOf(ctx, key);
    if (!input) return ctx.reply(help(name, key, desc, usage));
    if (key === 'dl' && detect(input) === 'spotify') throw new FriendlyError('Link Spotify tidak didukung.');
    if (key === 'dl' && /(^|\.)tiktok\.com$/i.test((() => { try { return new URL(input).hostname; } catch { return ''; } })())) {
      const { default: tt } = await import('./tiktok.js');
      return tt[0].run(ctx);
    }
    const target = key === 'dl' ? detect(input) : key;
    const res = await hooks.download(key === 'dl' ? 'dl' : key, input);
    await deliver(ctx, target || key, res, input);
  }),
});


const SOS = 'Media Sosial';
export default [
  make(SOS, 'ig', ['igdl', 'instagram'], 'Unduh foto / video / reel Instagram', 'ig'),
  make(SOS, 'fb', ['fbdl', 'facebook'], 'Unduh video / foto Facebook', 'fb'),
  make(SOS, 'yt', ['youtube'], 'Unduh video YouTube + MP3-nya', 'yt'),
  make(SOS, 'ytmp4', ['ytv', 'youtubemp4'], 'Unduh video YouTube (MP4)', 'ytmp4'),
  make(SOS, 'ytmp3', ['yta', 'ytaudio'], 'Unduh audio YouTube (MP3)', 'ytmp3'),
  make(SOS, 'x', ['twitter', 'twdl'], 'Unduh video / foto X (Twitter)', 'x'),
  make(SOS, 'threads', ['thread'], 'Unduh video / foto Threads', 'threads'),
  make(SOS, 'pindl', [], 'Unduh foto / video Pinterest dari link', 'pindl'),
  make(SOS, 'cc', ['capcut'], 'Unduh video CapCut', 'cc'),
  make(SOS, 'snackvideo', ['snack'], 'Unduh video SnackVideo', 'snackvideo'),
  make(SOS, 'likee', [], 'Unduh video Likee', 'likee'),
  make(SOS, 'bili', ['bilitv', 'bilibili'], 'Unduh video Bilibili (bilibili.tv, bilibili.com, bili.im, b23.tv)', 'bili'),
  make(SOS, 'dl', ['unduh', 'download'], 'Unduh otomatis dari link situs apa pun yang didukung', 'dl'),
  make('File & APK', 'mediafire', ['mfdl'], 'Unduh file MediaFire', 'mediafire'),
  make('File & APK', 'gdrive', ['drive', 'drivedl'], 'Unduh file publik Google Drive', 'gdrive'),
  make('File & APK', 'dropbox', ['dbdl'], 'Unduh file Dropbox', 'dropbox'),
  make('File & APK', 'gitclone', ['githubdl', 'gitdl', 'repodl'], 'Unduh dari GitHub: repo (ZIP), gist, release, file (blob/raw), branch, commit', 'github'),
  make('File & APK', 'fdroid', ['apkdl'], 'Unduh APK dari F-Droid (link atau nama package)', 'fdroid', '<link atau nama.package>'),
  {
    sec: 'Sistem', name: 'updateytdlp', alias: ['ytdlpupdate'], desc: 'Perbarui yt-dlp ke versi terbaru', owner: true, slow: true,
    run: safe(async (ctx) => {
      const v = await updateYtdlp();
      await ctx.reply(ok(`yt-dlp diperbarui. Versi: ${v}`));
    }),
  },
];
