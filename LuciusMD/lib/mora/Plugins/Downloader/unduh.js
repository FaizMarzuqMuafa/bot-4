/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Downloader (dipindah dari bot-downloader v3.1). TikTok ada di tiktok.js.
// Media Sosial: .aio .ig .fb .yt .ytmp4 .ytmp3 .x .threads .pindl .cc .snackvideo .likee .bili .dl   
// Musik: .spotify · File & APK: .mediafire .gdrive .dropbox .github .fdroid · Sistem: .updateytdlp (owner)
import { download, detect, SITES, videoToMp3, searchSpotify, getCollection, parseSpotifyUrl, resolveShortLink } from '../../Library/Downloader/unduh.js';
import S from '../../Library/Core/setting.js';
import { sendImageListCard } from '../../Library/Core/listbtn.js';
import { sendResultCard, thumbOf, grabImage, cleanName, searchCollage, resultLines } from '../Musik/play2.js';
import { updateYtdlp } from '../../Library/Downloader/ytdlp.js';
import { sendAlbum } from '../../Library/Cari/pinterest.js';
import { mp3Message } from '../../Library/Audio/mp3.js';
import { card, ok, info as note, row } from '../../Library/Menu/ui.js';
import { lrclib, stripTimes } from '../../Library/Musik/lrclib.js';
import { downloadCaption, dur, size, count } from '../../Library/Menu/unduhcaption.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';

/** hanya untuk tes */
export const hooks = { download, sendAlbum, searchSpotify, getCollection, lyrics: (t) => lrclib(t.title, t.artist, (t.ms || 0) / 1000) };

const MAX_INLINE_VIDEO = 60 * 1024 * 1024;   // video lebih besar dikirim sebagai dokumen
const MIME = {
  zip: 'application/zip', rar: 'application/x-rar-compressed', '7z': 'application/x-7z-compressed', apk: 'application/vnd.android.package-archive',
  pdf: 'application/pdf', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg',
  wav: 'audio/wav', flac: 'audio/flac', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
};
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
  if (key === 'spotify' || key === 'fdroid') return clean((ctx.args || []).join(' ')) || (key === 'spotify' ? clean(quotedOf(ctx)) : '');
  return '';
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
  // kartu proses untuk semua unduhan; pencarian judul Spotify (tampil daftar pilihan) tanpa kartu
  card: (ctx) => !(key === 'spotify' && !/^https?:/i.test(String(inputOf(ctx, key) || ''))),
  run: safe(async (ctx) => {
    const input = inputOf(ctx, key);
    if (!input) return ctx.reply(help(name, key, desc, usage));
    if (key === 'dl' && /(^|\.)tiktok\.com$/i.test((() => { try { return new URL(input).hostname; } catch { return ''; } })())) {
      const { registry } = await import('../../Library/Core/loader.js');
      return registry.get('tt').run(ctx);
    }
    if (key === 'spotify' && !/^https?:/i.test(input)) return spotifySearch(ctx, input);
    if (key === 'spotify') {
      let link = input;
      if (/spotify\.(app\.)?link\//i.test(link)) link = await resolveShortLink(link).catch(() => link);
      const ps = parseSpotifyUrl(link);
      if (ps && ps.type !== 'track') return spotifyCollection(ctx, ps);
      if (ps) input = `https://open.spotify.com/track/${ps.id}`;
    }
    const target = key === 'dl' ? detect(input) : key;
    const res = await hooks.download(key === 'dl' ? 'dl' : key, input);
    await deliver(ctx, target || key, res, input);
  }),
});


/* ---------- .spotify <judul> : 10 pilihan tombol + link, baru diunduh setelah dipilih ---------- */
/** "1. Judul - Artis" (artis dipotong; tanpa artis -> judul saja) */
const lineOf = (t, n) => `${n}. ${cut(t.title, t.artist ? 32 : 48)}${t.artist ? ` - ${cut(t.artist, 26)}` : ''}`;
const SESSIONS = new Map();   // sid -> { jid, tracks, at }
const LATEST = new Map();     // jid -> sid terbaru
const TTL = 15 * 60_000;
function saveSession(jid, tracks, extra = {}) {
  const now = Date.now();
  for (const [k, v] of SESSIONS) if (now - v.at > TTL) SESSIONS.delete(k);
  while (SESSIONS.size >= 200) SESSIONS.delete(SESSIONS.keys().next().value);
  const sid = Math.random().toString(36).slice(2, 8);
  SESSIONS.set(sid, { jid, tracks, at: now, ...extra }); LATEST.set(jid, sid);
  return sid;
}
function getSession(jid, sid) {
  const s = SESSIONS.get(sid || LATEST.get(jid));
  return s && s.jid === jid && Date.now() - s.at <= TTL ? s : null;
}

async function spotifySearch(ctx, input) {
  const p = mainPrefix();
  if (input.length > 100) throw new FriendlyError('Judulnya kepanjangan, maksimal 100 huruf.');
  const tracks = await hooks.searchSpotify(input);
  if (!tracks.length) throw new FriendlyError(`Lagu "${cut(input, 40)}" tidak ditemukan. Coba judul / nama artis lain, atau kirim link Spotify-nya.`);
  const sid = saveSession(ctx.jid, tracks);
  const rows = tracks.map((t, i) => ({ header: '', title: cut(`${i + 1}. ${t.title}`, 24), description: cut([t.artist, t.duration].filter(Boolean).join(' · '), 72), id: `cmd:spotifypick ${sid} ${i + 1}` }));
  const text = card('SPOTIFY', [
    `🔎 ${cut(input, 40)}`, '',
    ...tracks.map((t, i) => lineOf(t, i + 1)),
    '', `Tekan tombol Pilih Lagu, atau ketik ${p}spotifypick <nomor>`,
  ]);
  // kolase 10 sampul bernomor (beda tiap lagu) + daftar judul + tombol Pilih Lagu dalam SATU pesan
  const collage = await searchCollage(tracks).catch((e) => { console.log('[SPOTIFY] kolase gagal:', e?.message || e); return null; });
  await sendImageListCard(ctx, { image: collage, text, title: 'Pilih lagu', rows, buttonTitle: '🎵 Pilih Lagu', footer: 'Tekan tombol, lalu pilih nomor lagunya' });
}

/* ---------- .spotify <link playlist / album> : daftar lagu berhalaman, pilih satu atau unduh semua ---------- */
const PER_PAGE = 8;
async function showPage(ctx, sid, s, page) {
  const p = mainPrefix();
  const pages = Math.max(1, Math.ceil(s.tracks.length / PER_PAGE));
  page = Math.min(Math.max(1, page), pages);
  const from = (page - 1) * PER_PAGE; const slice = s.tracks.slice(from, from + PER_PAGE);
  const rows = slice.map((t, i) => ({ header: '', title: cut(`${from + i + 1}. ${t.title}`, 24), description: cut([t.artist, t.duration].filter(Boolean).join(' · '), 72), id: `cmd:spotifypick ${sid} ${from + i + 1}` }));
  if (page > 1) rows.push({ header: '', title: '⬅️ Halaman sebelumnya', description: `Halaman ${page - 1} dari ${pages}`, id: `cmd:spotifypage ${sid} ${page - 1}` });
  if (page < pages) rows.push({ header: '', title: '➡️ Halaman berikutnya', description: `Halaman ${page + 1} dari ${pages}`, id: `cmd:spotifypage ${sid} ${page + 1}` });
  const allMax = S.num('layanan.downloader.spotifyAllMax', 10);
  const text = card('SPOTIFY', [
    `${s.kind === 'album' ? '💿' : '📃'} ${cut(s.title || 'Tanpa judul', 44)}`,
    ...(s.owner ? [`◇ ${s.kind === 'album' ? 'Artis' : 'Pembuat'}: ${cut(s.owner, 40)}`] : []),
    `◇ ${s.tracks.length} lagu · halaman ${page}/${pages}`, '',
    ...slice.map((t, i) => lineOf(t, from + i + 1)),
    '', `Tekan Pilih Lagu, atau ketik ${p}spotifypick <nomor>`, `Unduh banyak sekaligus: ${p}spotifyall (maks ${allMax} lagu pertama)`,
  ]);
  const collage = await searchCollage(slice).catch((e) => { console.log('[SPOTIFY] kolase gagal:', e?.message || e); return null; });
  await sendImageListCard(ctx, { image: collage, text, title: 'Pilih lagu', rows, buttonTitle: '🎵 Pilih Lagu', footer: 'Tekan tombol, lalu pilih nomor lagunya' });
}

async function spotifyCollection(ctx, { type, id }) {
  let c;
  try { c = await hooks.getCollection(type, id); } catch (e) {
    throw new FriendlyError(`Daftar lagu ${type === 'album' ? 'album' : 'playlist'} tidak bisa dibaca (${cut(e.message, 80)}). Pastikan playlist-nya publik.`);
  }
  const sid = saveSession(ctx.jid, c.tracks, { kind: type, title: c.title, owner: c.owner });
  await showPage(ctx, sid, SESSIONS.get(sid), 1);
}

/** Unduh satu lagu dan kirim: kartu (sampul + judul + link) lalu MP3 sebagai audio */
export async function sendTrack(ctx, t) {
  const lyricsP = Promise.resolve(hooks.lyrics(t)).then((l) => (l ? stripTimes(l) : '')).catch(() => '');   // lirik (LRCLIB) diambil bersamaan dengan unduhan
  const res = await hooks.download('spotify', t.url, { hint: [t.artist, t.title].filter(Boolean).join(' '), track: t });
  if (!res.audio) throw new FriendlyError('MP3-nya tidak berhasil diambil, coba lagu lain.');
  const [cover, lyrics] = await Promise.all([grabImage(t.image, 8 * 1024 * 1024).catch(() => null), lyricsP]);
  // pesan 1: kartu LUCIUS MUSIC (thumbnail, pencipta, durasi, sumber, lirik) ; pesan 2: MP3 sebagai audio (bukan dokumen)
  const text = card('LUCIUS MUSIC', resultLines(t, { title: t.title, artist: t.artist, album: t.album, duration: t.duration }, lyrics, row));
  await sendResultCard(ctx, { text, title: t.title, description: t.artist || 'Spotify', url: t.url, thumb: await thumbOf(cover), cover });
  await ctx.send(await mp3Message(res.audio.buffer, cleanName(t.title)), { quoted: ctx.m });
}
const ALL_BUSY = new Set();   // jid yang sedang menjalankan .spotifyall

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
  make('Musik', 'spotify', ['spotifydl'], 'Unduh lagu Spotify (judul, link lagu, link playlist / album)', 'spotify', '<judul atau link>'),
  {
    sec: 'Musik', name: 'spotifypick', alias: ['pilihspotify'], hide: true, slow: true, cooldown: 3,
    desc: 'Pilih lagu dari hasil .spotify (dipakai tombol Pilih Lagu)', usage: '<nomor>',
    run: safe(async (ctx) => {
      const p = mainPrefix();
      const a = (ctx.args || []).map(String).filter(Boolean);
      const sid = a.length >= 2 ? a[0] : ''; const n = parseInt(a.length >= 2 ? a[1] : a[0], 10);
      const s = getSession(ctx.jid, sid);
      if (!s) throw new FriendlyError(`Daftar lagunya sudah kedaluwarsa. Cari lagi pakai ${p}spotify <judul atau link playlist>.`);
      if (!Number.isInteger(n) || n < 1) return ctx.reply(`Tulis nomor lagunya (1-${s.tracks.length}).\n> Contoh: ${p}spotifypick 3`);
      const t = s.tracks[n - 1];
      if (!t) throw new FriendlyError(`Nomor ${n} tidak ada di daftar (hanya 1-${s.tracks.length}).`);
      await sendTrack(ctx, t);
    }),
  },
  {
    sec: 'Musik', name: 'spotifypage', alias: [], hide: true, card: false, cooldown: 2,
    desc: 'Ganti halaman daftar playlist / album (dipakai tombol)', usage: '<id> <halaman>',
    run: safe(async (ctx) => {
      const a = (ctx.args || []).map(String).filter(Boolean);
      const sid = a.length >= 2 ? a[0] : ''; const page = parseInt(a.length >= 2 ? a[1] : a[0], 10) || 1;
      const s = getSession(ctx.jid, sid);
      if (!s) throw new FriendlyError(`Daftar lagunya sudah kedaluwarsa. Kirim ulang link playlist-nya.`);
      await showPage(ctx, sid || LATEST.get(ctx.jid), s, page);
    }),
  },
  {
    sec: 'Musik', name: 'spotifyall', alias: ['spotifysemua'], slow: true, cooldown: 60,
    desc: 'Unduh lagu-lagu dari daftar playlist / album terakhir sekaligus', usage: '[jumlah]',
    run: safe(async (ctx) => {
      const p = mainPrefix();
      const s = getSession(ctx.jid, '');
      if (!s) throw new FriendlyError(`Belum ada daftar. Kirim dulu ${p}spotify <link playlist / album>.`);
      if (ALL_BUSY.has(ctx.jid)) throw new FriendlyError('Unduhan massal di chat ini masih berjalan, tunggu selesai ya.');
      const cap = S.num('layanan.downloader.spotifyAllMax', 10);
      const want = parseInt((ctx.args || [])[0], 10);
      const total = Math.min(s.tracks.length, cap, Number.isInteger(want) && want > 0 ? want : cap);
      ALL_BUSY.add(ctx.jid);
      try {
        const info0 = `Mengunduh ${total} lagu pertama dari "${cut(s.title, 40)}", satu per satu. Sabar ya, bisa beberapa menit.`;
        if (ctx.proc) await ctx.proc.edit(info0).catch(() => {}); else await ctx.reply(info0);   // kartu proses diedit (bukan diganti); ringkasan akhir menutup kartu
        let okN = 0; let failStreak = 0; const failed = [];
        for (let i = 0; i < total; i++) {
          try { await sendTrack(ctx, s.tracks[i]); okN++; failStreak = 0; } catch (e) {
            failed.push(`${i + 1}. ${cut(s.tracks[i].title, 30)}`); failStreak++;
            console.log('[SPOTIFYALL]', i + 1, e?.message || e);
            if (failStreak >= 3) { await ctx.reply('Tiga lagu berturut-turut gagal, unduhan massal dihentikan. Coba lagi nanti.'); break; }
          }
        }
        await ctx.reply(`${okN === total ? '✅' : '⚠️'} Selesai: ${okN}/${total} lagu terkirim.${failed.length ? `\nGagal: ${failed.join(', ')}` : ''}${s.tracks.length > total ? `\n> Lagu lain: ${p}spotifypick <nomor>` : ''}`);
        if (!okN) ctx.failed = true;   // handler memberi stiker gagal
      } finally { ALL_BUSY.delete(ctx.jid); }
    }),
  },
  make('File & APK', 'mediafire', ['mfdl'], 'Unduh file MediaFire', 'mediafire'),
  make('File & APK', 'gdrive', ['drive', 'drivedl'], 'Unduh file publik Google Drive', 'gdrive'),
  make('File & APK', 'dropbox', ['dbdl'], 'Unduh file Dropbox', 'dropbox'),
  make('File & APK', 'github', ['githubdl', 'gitdl', 'repodl'], 'Unduh dari GitHub: repo (ZIP), gist, release, file (blob/raw), branch, commit', 'github'),
  make('File & APK', 'fdroid', ['apkdl'], 'Unduh APK dari F-Droid (link atau nama package)', 'fdroid', '<link atau nama.package>'),
  {
    sec: 'Sistem', name: 'updateytdlp', alias: ['ytdlpupdate'], desc: 'Perbarui yt-dlp ke versi terbaru', owner: true, slow: true,
    run: safe(async (ctx) => {
      const v = await updateYtdlp();
      await ctx.reply(ok(`yt-dlp diperbarui. Versi: ${v}`));
    }),
  },
];
