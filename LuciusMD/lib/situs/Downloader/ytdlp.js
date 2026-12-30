/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Downloader/ytdlp.js — pembungkus yt-dlp untuk semua downloader (TikTok, YouTube, IG, FB, X, dst).
// Binary yt-dlp diunduh otomatis SEKALI saat pertama dipakai ke <root>/bin/ (tanpa python). Perbarui: .updateytdlp (owner).
// ffmpeg diambil dari ffmpeg-static (sama dengan fitur stiker / audio).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import S from '../../modul/Core/setting.js';
import { ROOT, TEMP_DIR } from '../../modul/Core/paths.js';
import { ffmpegPath, ensureFfmpeg } from '../../modul/Stiker/stk-core.js';
import { FriendlyError } from '../../modul/Core/Jaringan/netutil.js';

const WIN = process.platform === 'win32';
const BIN_DIR = path.join(ROOT, 'bin');
const BIN = path.join(BIN_DIR, WIN ? 'yt-dlp.exe' : 'yt-dlp');
const ASSET = WIN ? 'yt-dlp.exe'
  : process.platform === 'darwin' ? 'yt-dlp_macos'
    : process.arch === 'arm64' ? 'yt-dlp_linux_aarch64' : 'yt-dlp_linux';
const RELEASE = `https://github.com/yt-dlp/yt-dlp/releases/latest/download/${ASSET}`;

/** hanya untuk tes: ganti eksekusi proses / unduhan */
export const hooks = { exec: execFile, download: null };

const works = (bin) => new Promise((r) => hooks.exec(bin, ['--version'], { timeout: 20_000 }, (e) => r(!e)));

async function fetchBinary() {
  fs.mkdirSync(BIN_DIR, { recursive: true });
  const part = `${BIN}.part`;
  if (hooks.download) { await hooks.download(part); } else {
    const res = await fetch(RELEASE, { redirect: 'follow', signal: AbortSignal.timeout(180_000) });
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
    await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(part));
  }
  fs.chmodSync(part, 0o755);
  fs.renameSync(part, BIN);
}

let ready = null;
/** Pastikan yt-dlp siap; return path/perintah yang bisa dijalankan. Aman dipanggil bersamaan. */
export function ensureYtdlp() {
  if (ready) return ready;
  ready = (async () => {
    if (fs.existsSync(BIN) && await works(BIN)) return BIN;
    if (await works('yt-dlp')) return 'yt-dlp';           // yt-dlp bawaan server
    console.log('[YTDLP] mengunduh yt-dlp (sekali saja)...');
    try { await fetchBinary(); } catch (e) {
      fs.rmSync(`${BIN}.part`, { force: true });
      if (e?.code === 'ENOSPC') throw new FriendlyError('Penyimpanan server penuh (ENOSPC), yt-dlp tidak bisa diunduh. Kosongkan ruang di panel lalu coba lagi.');
      throw new FriendlyError(`yt-dlp belum terpasang dan gagal diunduh otomatis (${String(e.message).slice(0, 80)}). Cek koneksi server ke github.com.`);
    }
    if (!(await works(BIN))) throw new FriendlyError('yt-dlp terunduh tetapi tidak bisa dijalankan di server ini.');
    console.log('[YTDLP] siap.');
    return BIN;
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

/** Hapus binary lama, unduh versi terbaru. return teks versi. */
export async function updateYtdlp() {
  ready = null;
  fs.rmSync(BIN, { force: true });
  const bin = await ensureYtdlp();
  return new Promise((resolve) => hooks.exec(bin, ['--version'], { timeout: 20_000 }, (_e, out) => resolve(String(out || '').trim() || 'tidak diketahui')));
}

/** Hapus sisa folder unduhan (dl-*) yang tertinggal, mis. karena bot mati di tengah proses */
function sweepStale() {
  try {
    for (const d of fs.readdirSync(TEMP_DIR)) {
      const p = path.join(TEMP_DIR, d);
      if (d.startsWith('dl-') && Date.now() - fs.statSync(p).mtimeMs > 10 * 60_000) fs.rmSync(p, { recursive: true, force: true });
    }
  } catch { /* folder belum ada */ }
}

const run = (bin, args) => new Promise((resolve, reject) => {
  hooks.exec(bin, args, { env: { ...process.env, TMPDIR: TEMP_DIR }, timeout: 300_000, maxBuffer: 10 * 1024 * 1024 }, (e, _o, stderr) => {
    if (!e) return resolve();
    const last = String(stderr || '').trim().split('\n').filter(Boolean).pop() || e.message || 'proses gagal';
    reject(new Error(last.replace(/^ERROR:\s*/, '').slice(0, 160)));
  });
});

export const KIND = { video: /\.(mp4|mov|webm|mkv|m4v)$/i, image: /\.(jpe?g|png|webp|gif)$/i, audio: /\.(mp3|m4a|opus|ogg|wav|flac|aac)$/i };
export const kindOf = (name) => (KIND.video.test(name) ? 'video' : KIND.image.test(name) ? 'image' : KIND.audio.test(name) ? 'audio' : 'file');

/**
 * Unduh lewat yt-dlp. audio:true -> MP3. return { files: [{ name, kind, buffer }], caption, title }.
 * Maks 10 item (carousel IG dst). Folder sementara selalu dihapus.
 */
export async function ytdlp(url, { audio = false, needVideo = false } = {}) {
  const bin = await ensureYtdlp();
  const maxMB = S.num('layanan.downloader.maxMB', 100);
  const cookies = S.str('layanan.downloader.cookies', '');
  fs.mkdirSync(TEMP_DIR, { recursive: true });
  sweepStale();
  const dir = path.join(TEMP_DIR, `dl-${crypto.randomBytes(6).toString('hex')}`);
  fs.mkdirSync(dir, { recursive: true });
  try {
    try { await ensureFfmpeg(); } catch (e) { throw new FriendlyError(`ffmpeg belum tersedia: ${String(e.message).slice(0, 120)}. Pasang manual: npm rebuild ffmpeg-static (atau apt install ffmpeg).`); }
    const args = ['--no-playlist', '--playlist-items', '1:10', '--write-info-json', '--restrict-filenames',
      '--max-filesize', `${maxMB}M`, '--ffmpeg-location', ffmpegPath(), '-o', path.join(dir, '%(autonumber)s_%(id).40s.%(ext)s')];
    if (cookies) args.push('--cookies', path.isAbsolute(cookies) ? cookies : path.join(ROOT, cookies));
    if (audio) {
      args.push('-x', '--audio-format', 'mp3');
      await run(bin, [...args, '--', url]);
    } else {
      // Format WAJIB berisi video. Dulu fallback "/b" bisa jatuh ke audio-only (m4a) saat YouTube menyembunyikan format video,
      // lalu bot mengirimnya sebagai MP3 -> semua .yt jadi MP3.
      args.push('-f', needVideo ? 'bv*[vcodec^=avc1]+ba[ext=m4a]/bv*[ext=mp4]+ba/bv*+ba/b[vcodec!=none]' : 'bv*[vcodec^=avc1]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b', '--merge-output-format', 'mp4');
      const hasVideo = () => fs.readdirSync(dir).some((f) => KIND.video.test(f));
      const clear = () => { for (const f of fs.readdirSync(dir)) fs.rmSync(path.join(dir, f), { recursive: true, force: true }); };
      // berurutan: biasa -> client YouTube lain -> dengan runtime JS node (yt-dlp baru butuh ini untuk tantangan YouTube)
      const ladder = needVideo ? [[], ['--extractor-args', 'youtube:player_client=tv,web_safari,mweb'], ['--js-runtimes', 'node'], ['--js-runtimes', 'node', '--extractor-args', 'youtube:player_client=tv,web_safari,mweb']] : [[]];
      let lastErr = null;
      for (const extra of ladder) {
        try { await run(bin, [...args, ...extra, '--', url]); lastErr = null; } catch (e) { lastErr = e; clear(); continue; }
        if (!needVideo || hasVideo()) break;
        clear();
      }
      if (lastErr && !fs.readdirSync(dir).length) throw lastErr;
      if (needVideo && !hasVideo()) throw new FriendlyError('YouTube hanya memberi audio, videonya tidak tersedia. Jalankan .updateytdlp, pastikan node/deno terpasang di server, atau isi cookies YouTube di Setting/ (layanan.downloader.cookies). Sementara itu .ytmp3 tetap bisa.');
    }

    const all = fs.readdirSync(dir);
    let caption = '', title = ''; let meta = {};
    const info = all.find((f) => f.endsWith('.info.json'));
    if (info) {
      try {
        const j = JSON.parse(fs.readFileSync(path.join(dir, info), 'utf8'));
        title = String(j.title || '').slice(0, 200);
        caption = String(j.description || j.title || '').slice(0, 900);
        meta = { title, uploader: String(j.uploader || j.channel || j.uploader_id || '').slice(0, 60), duration: j.duration || 0, views: j.view_count ?? null, likes: j.like_count ?? null };
      } catch { /* abaikan */ }
    }
    const files = all.filter((f) => !/\.(json|part|ytdl)$/i.test(f)).sort()
      .map((name) => ({ name, kind: kindOf(name), buffer: fs.readFileSync(path.join(dir, name)) }));
    if (!files.length) throw new Error('file kosong atau melebihi batas ukuran');
    return { files, caption, title, meta };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/**
 * Cari lewat yt-dlp (mis. 'scsearch5:artis judul' untuk SoundCloud) tanpa mengunduh.
 * return [{ title, author:{name}, seconds, url }]. Dipakai sebagai cadangan saat YouTube memblokir server.
 */
export async function ytdlpSearch(query, { timeout = 60_000 } = {}) {
  const bin = await ensureYtdlp();
  const out = await new Promise((resolve, reject) => hooks.exec(bin, ['--flat-playlist', '--dump-json', '--no-warnings', query],
    { timeout, maxBuffer: 8 * 1024 * 1024, env: { ...process.env, TMPDIR: TEMP_DIR } }, (e, stdout, stderr) => (e && !stdout ? reject(new Error(String(stderr || e.message).trim().split('\n').pop().slice(0, 140))) : resolve(String(stdout || '')))));
  return out.split('\n').map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean)
    .map((j) => ({ title: String(j.title || ''), author: { name: String(j.uploader || j.channel || '') }, seconds: Number(j.duration || 0), url: j.webpage_url || j.url || '' }))
    .filter((v) => /^https?:/.test(v.url));
}
