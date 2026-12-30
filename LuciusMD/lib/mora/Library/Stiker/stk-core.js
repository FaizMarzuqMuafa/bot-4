/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Inti fitur stiker (lokal, tanpa API): ffmpeg + sharp. Konversi gambar/video -> WebP, EXIF pack/author, kompres, audio.
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { execFile } from 'child_process';
import sharp from 'sharp';
import zlib from 'zlib';
import config from '../Core/config.js';
import { ROOT } from '../Core/paths.js';

export const MAX_AUDIO_SEC = 60;          // batas durasi audio sticker / video .sa
export const MAX_VIDEO_STICKER_SEC = 10;  // batas video untuk stiker biasa (.s)
export const STICKER_BUDGET = 950_000;    // batas ukuran stiker animasi (WhatsApp ~1 MB)
export const packDefault = () => config.sticker?.pack || config.botName || 'Lucius MD';
export const authorDefault = () => config.sticker?.author || config.ownerName || 'zammsdev';

/* ---------- ffmpeg ---------- */
// Urutan: ffmpeg-static (npm) -> <root>/bin/ffmpeg (diunduh otomatis) -> ffmpeg sistem. Tidak ada -> unduh otomatis SEKALI (gz tunggal, tanpa tar/xz).
const FF_BIN = path.join(ROOT, 'bin', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
const FF_ASSET = { 'linux-x64': 'ffmpeg-linux-x64', 'linux-arm64': 'ffmpeg-linux-arm64', 'win32-x64': 'ffmpeg-win32-x64', 'darwin-x64': 'ffmpeg-darwin-x64', 'darwin-arm64': 'ffmpeg-darwin-arm64' }[`${process.platform}-${process.arch}`];
const FF_URL = FF_ASSET ? `https://github.com/eugeneware/ffmpeg-static/releases/download/b6.0/${FF_ASSET}.gz` : '';
let FFMPEG = 'ffmpeg';
try {
  const m = await import('ffmpeg-static');
  if (m.default && fs.existsSync(m.default)) FFMPEG = m.default;
} catch { /* lanjut */ }
if (FFMPEG === 'ffmpeg' && fs.existsSync(FF_BIN)) FFMPEG = FF_BIN;
/** Nama perintah polos ('ffmpeg') -> path absolut lewat PATH. yt-dlp --ffmpeg-location TIDAK mencari di PATH (nama polos dianggap file relatif -> "ffmpeg not found"). */
function whichBin(cmd) {
  if (path.isAbsolute(cmd) || /[\\/]/.test(cmd)) return path.resolve(cmd);
  const exts = process.platform === 'win32' ? ['.exe', '.cmd', ''] : [''];
  for (const dir of String(process.env.PATH || '').split(path.delimiter).filter(Boolean)) {
    for (const e of exts) { const f = path.join(dir, cmd + e); try { if (fs.statSync(f).isFile()) return f; } catch { /* lanjut */ } }
  }
  return cmd;
}
FFMPEG = whichBin(FFMPEG);
export const ffmpegPath = () => FFMPEG;

const ffWorks = (bin) => new Promise((r) => execFile(bin, ['-version'], { timeout: 15_000 }, (e) => r(!e)));
let ffReady = null;
/** Pastikan ffmpeg bisa jalan; belum ada -> unduh otomatis ke <root>/bin (butuh akses github.com). Aman dipanggil bersamaan. */
export function ensureFfmpeg() {
  if (ffReady) return ffReady;
  ffReady = (async () => {
    if (await ffWorks(FFMPEG)) { FFMPEG = whichBin(FFMPEG); return FFMPEG; }
    if (!FF_URL) throw new Error('ffmpeg tidak ditemukan dan platform ini tidak didukung unduhan otomatis');
    console.log('[FFMPEG] tidak ditemukan, mengunduh otomatis (sekali saja, ~25 MB)...');
    const res = await fetch(FF_URL, { redirect: 'follow', signal: AbortSignal.timeout(240_000) });
    if (!res.ok) throw new Error(`unduh ffmpeg gagal: HTTP ${res.status} (cek koneksi server ke github.com)`);
    const bin = zlib.gunzipSync(Buffer.from(await res.arrayBuffer()));
    fs.mkdirSync(path.dirname(FF_BIN), { recursive: true });
    fs.writeFileSync(`${FF_BIN}.part`, bin, { mode: 0o755 });
    fs.renameSync(`${FF_BIN}.part`, FF_BIN);
    fs.chmodSync(FF_BIN, 0o755);
    if (!(await ffWorks(FF_BIN))) throw new Error('ffmpeg terunduh tetapi tidak bisa dijalankan di server ini');
    FFMPEG = FF_BIN; console.log('[FFMPEG] siap.');
    return FFMPEG;
  })().catch((e) => { ffReady = null; throw e; });
  return ffReady;
}

export async function ff(args, { timeout = 120_000 } = {}) {
  try { await ensureFfmpeg(); } catch (e) { throw new Error(String(e.message).slice(0, 200)); }
  return new Promise((resolve, reject) =>
    execFile(FFMPEG, ['-hide_banner', '-nostdin', '-y', ...args], { timeout, maxBuffer: 16 * 1024 * 1024 }, (e, _o, stderr) =>
      e ? reject(new Error(e.code === 'ENOENT' ? 'ffmpeg tidak ditemukan di server' : String(stderr || e.message).slice(-300))) : resolve(String(stderr || ''))));
}

/** Folder sementara; selalu dibersihkan lewat withTmp */
export async function withTmp(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mora-stk-'));
  try { return await fn(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
const bytesMB = (n) => (n / 1048576).toFixed(1);
export const fmtMB = bytesMB;

/* ---------- WebP ---------- */
export const isWebp = (b) => Buffer.isBuffer(b) && b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP';
export function isAnimatedWebp(b) {
  if (!isWebp(b)) return false;
  for (let pos = 12; pos + 8 <= b.length;) {
    const id = b.toString('latin1', pos, pos + 4); const size = b.readUInt32LE(pos + 4);
    if (id === 'VP8X') return !!(b[pos + 8] & 0x02);
    if (id === 'ANIM' || id === 'ANMF') return true;
    pos += 8 + size + (size & 1);
  }
  return false;
}

function exifBuf(pack, author, emojis = ['']) {
  const json = Buffer.from(JSON.stringify({
    'sticker-pack-id': crypto.randomBytes(16).toString('hex'),
    'sticker-pack-name': String(pack ?? ''), 'sticker-pack-publisher': String(author ?? ''), emojis,
  }), 'utf8');
  const head = Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0, 0, 0, 0x01, 0, 0x41, 0x57, 0x07, 0, 0, 0, 0, 0, 0x16, 0, 0, 0]);
  head.writeUInt32LE(json.length, 14);
  return Buffer.concat([head, json]);
}

function readChunks(webp) {
  const chunks = [];
  for (let pos = 12; pos + 8 <= webp.length;) {
    const id = webp.toString('latin1', pos, pos + 4); const size = webp.readUInt32LE(pos + 4);
    chunks.push({ id, data: webp.subarray(pos + 8, Math.min(webp.length, pos + 8 + size)) });
    pos += 8 + size + (size & 1);
  }
  return chunks;
}

/** Tulis pack & author ke dalam stiker WebP (juga untuk stiker animasi) */
export async function addExif(webp, pack = packDefault(), author = authorDefault()) {
  if (!isWebp(webp)) return webp;
  const chunks = readChunks(webp);
  const has = (id) => chunks.some((c) => c.id === id);
  let vp8x = chunks.find((c) => c.id === 'VP8X');
  if (!vp8x) {
    const meta = await sharp(webp).metadata();
    const d = Buffer.alloc(10);
    d.writeUIntLE((meta.width || 512) - 1, 4, 3); d.writeUIntLE((meta.height || 512) - 1, 7, 3);
    vp8x = { id: 'VP8X', data: d };
  } else vp8x = { id: 'VP8X', data: Buffer.from(vp8x.data) };
  vp8x.data[0] = (vp8x.data[0] & ~0x08) | 0x08 | (has('ALPH') ? 0x10 : 0) | (has('ANIM') ? 0x02 : 0);
  const body = [vp8x, ...chunks.filter((c) => c.id !== 'VP8X' && c.id !== 'EXIF'), { id: 'EXIF', data: exifBuf(pack, author) }];
  const parts = [Buffer.from('WEBP')];
  for (const c of body) {
    const h = Buffer.alloc(8); h.write(c.id, 0, 'latin1'); h.writeUInt32LE(c.data.length, 4);
    parts.push(h, c.data); if (c.data.length & 1) parts.push(Buffer.alloc(1));
  }
  const all = Buffer.concat(parts); const riff = Buffer.alloc(8);
  riff.write('RIFF', 0, 'latin1'); riff.writeUInt32LE(all.length, 4);
  return Buffer.concat([riff, all]);
}

/** Baca pack & author dari stiker. return { pack, author } | null */
export function readExif(webp) {
  if (!isWebp(webp)) return null;
  const c = readChunks(webp).find((x) => x.id === 'EXIF');
  if (!c) return null;
  const s = c.data.toString('utf8'); const i = s.indexOf('{'); const j = s.lastIndexOf('}');
  if (i < 0 || j < i) return null;
  try { const o = JSON.parse(s.slice(i, j + 1)); return { pack: o['sticker-pack-name'] || '', author: o['sticker-pack-publisher'] || '' }; } catch { return null; }
}

/* ---------- gambar -> WebP ---------- */
/** mode: contain (utuh + padding transparan) | cover (isi penuh, dipotong) | circle (bulat) */
export async function imageToWebp(buffer, { mode = 'contain', animated = false, size = 512 } = {}) {
  const bg = { r: 0, g: 0, b: 0, alpha: 0 };
  let img = sharp(buffer, { animated, failOn: 'none' }).rotate();
  img = img.resize(size, size, { fit: mode === 'cover' || mode === 'circle' ? 'cover' : 'contain', background: bg });
  if (mode === 'circle') {
    const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/></svg>`);
    const base = await img.png().toBuffer();
    img = sharp(base).composite([{ input: mask, blend: 'dest-in' }]);
  }
  let out;
  for (const quality of [80, 60, 40]) {
    out = await img.clone().webp({ quality, effort: 4 }).toBuffer();
    if (out.length <= 100_000) break;
  }
  return out;
}

/* ---------- video ---------- */
export async function probeSeconds(buffer) {
  return withTmp(async (d) => {
    const f = path.join(d, 'in.bin'); fs.writeFileSync(f, buffer);
    const log = await ff(['-i', f]).catch((e) => e.message);   // ffmpeg tanpa output -> error, tapi stderr memuat Duration
    const m = String(log).match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
    return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
  });
}

/**
 * Kompres video SEBELUM diproses: sisi terpanjang 512 px, 15 fps, H.264 CRF 30, audio mono 64k.
 * return { buffer, compressed, from, to, seconds }
 */
const cCache = new Map();      // sha1(video)+detik -> { buffer, to, at }  (video yang sama tidak dikompres dua kali)
const cInflight = new Map();   // kompres yang sedang berjalan untuk video yang sama dipakai bersama
const C_TTL = 10 * 60_000, C_MAX = 6;
export const _clearCompressCache = () => { cCache.clear(); cInflight.clear(); };

export async function compressVideo(buffer, { maxSec = MAX_AUDIO_SEC, force = true } = {}) {
  const from = buffer.length;
  if (!force && from < 3 * 1048576) return { buffer, compressed: false, from, to: from };
  const key = `${crypto.createHash('sha1').update(buffer).digest('hex')}:${maxSec}`;
  const hit = cCache.get(key);
  if (hit && Date.now() - hit.at < C_TTL) return { buffer: hit.buffer, compressed: false, cached: true, from, to: hit.to };   // sudah pernah dikompres: pakai ulang, tanpa pemberitahuan lagi
  if (cInflight.has(key)) { const r = await cInflight.get(key); return { buffer: r.buffer, compressed: false, cached: true, from, to: r.to }; }
  const job = withTmp(async (d) => {
    const inp = path.join(d, 'in.bin'); const out = path.join(d, 'out.mp4');
    fs.writeFileSync(inp, buffer);
    const scale = "scale='if(gt(iw,ih),512,-2)':'if(gt(iw,ih),-2,512)':flags=bilinear";
    await ff(['-i', inp, '-t', String(maxSec), '-vf', `${scale},fps=15,format=yuv420p`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '30',
      '-maxrate', '900k', '-bufsize', '1800k', '-c:a', 'aac', '-b:a', '64k', '-ac', '1', '-movflags', '+faststart', out], { timeout: 180_000 });
    const small = fs.readFileSync(out);
    if (!small.length) throw new Error('Kompres video gagal.');
    const use = small.length < from || force;
    return { buffer: use ? small : buffer, compressed: use, from, to: use ? small.length : from };
  });
  cInflight.set(key, job);
  try {
    const r = await job;
    cCache.set(key, { buffer: r.buffer, to: r.to, at: Date.now() });
    while (cCache.size > C_MAX) cCache.delete(cCache.keys().next().value);
    return r;
  } finally { cInflight.delete(key); }
}

// (fps, kualitas, sisi) dari terbaik ke paling hemat
const LADDER = [[12, 50, 512], [10, 40, 512], [8, 32, 448], [6, 24, 384], [5, 18, 320], [4, 12, 256]];

/** Video/gif -> WebP animasi dengan ukuran <= budget. Durasi dipotong bertahap kalau masih terlalu besar. */
export async function videoToWebp(buffer, { maxSec = MAX_VIDEO_STICKER_SEC, budget = STICKER_BUDGET } = {}) {
  return withTmp(async (d) => {
    const inp = path.join(d, 'in.bin'); const out = path.join(d, 'out.webp');
    fs.writeFileSync(inp, buffer);
    const caps = [maxSec, 30, 20, 12, 8, 5].filter((x, i) => i === 0 || x < maxSec);
    let last;
    for (const cap of caps) {
      for (const [fps, q, side] of LADDER.slice(cap > 30 ? 3 : cap > 15 ? 2 : 0)) {   // video panjang langsung mulai dari kualitas hemat
        const vf = `fps=${fps},scale=${side}:${side}:force_original_aspect_ratio=decrease,format=rgba,pad=${side}:${side}:(ow-iw)/2:(oh-ih)/2:color=#00000000,setsar=1`;
        await ff(['-i', inp, '-t', String(cap), '-vf', vf, '-an', '-c:v', 'libwebp', '-lossless', '0', '-compression_level', '4', '-q:v', String(q), '-loop', '0', '-preset', 'picture', '-vsync', '0', out], { timeout: 180_000 });
        last = fs.readFileSync(out);
        if (last.length <= budget) return { webp: last, seconds: cap };
      }
    }
    if (last && last.length <= 1_000_000) return { webp: last, seconds: caps.at(-1) };
    throw new Error('Stiker animasi masih terlalu besar. Coba video yang lebih pendek.');
  });
}

/** Kumpulan frame PNG -> WebP animasi (dipakai attp / bratanim) */
export async function framesToWebp(frames, fps = 6, { budget = STICKER_BUDGET } = {}) {
  return withTmp(async (d) => {
    frames.forEach((b, i) => fs.writeFileSync(path.join(d, `f${String(i).padStart(3, '0')}.png`), b));
    const out = path.join(d, 'out.webp'); let res;
    for (const q of [60, 40, 25]) {
      await ff(['-framerate', String(fps), '-i', path.join(d, 'f%03d.png'), '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000',
        '-c:v', 'libwebp', '-lossless', '0', '-q:v', String(q), '-loop', '0', '-preset', 'picture', '-an', out]);
      res = fs.readFileSync(out); if (res.length <= budget) break;
    }
    return res;
  });
}

/** WebP animasi/diam -> MP4 (opsional dengan audio, video diulang sampai audio selesai) */
export async function webpToMp4(webp, { audio = null, audioSeconds = 0 } = {}) {
  return withTmp(async (d) => {
    const meta = await sharp(webp, { animated: true }).metadata();
    const pages = meta.pages || 1; const delays = meta.delay || [];
    const lines = [];
    for (let i = 0; i < pages; i++) {
      const png = await sharp(webp, { page: i }).flatten({ background: '#ffffff' }).png().toBuffer();
      const f = `p${String(i).padStart(3, '0')}.png`; fs.writeFileSync(path.join(d, f), png);
      lines.push(`file '${f}'`, `duration ${Math.max(0.04, (delays[i] || 100) / 1000)}`);
    }
    lines.push(`file 'p${String(pages - 1).padStart(3, '0')}.png'`);   // frame terakhir perlu diulang untuk concat demuxer
    fs.writeFileSync(path.join(d, 'list.txt'), lines.join('\n'));
    const out = path.join(d, 'out.mp4');
    const vf = 'scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p';
    if (audio) {
      const a = path.join(d, 'a.ogg'); fs.writeFileSync(a, audio);
      await ff(['-stream_loop', '-1', '-f', 'concat', '-safe', '0', '-i', path.join(d, 'list.txt'), '-i', a, '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28',
        '-c:a', 'aac', '-b:a', '96k', '-shortest', ...(audioSeconds ? ['-t', String(audioSeconds)] : []), '-movflags', '+faststart', out], { timeout: 180_000 });
    } else {
      await ff(['-f', 'concat', '-safe', '0', '-i', path.join(d, 'list.txt'), '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-movflags', '+faststart', out]);
    }
    return fs.readFileSync(out);
  });
}

/* ---------- audio ---------- */
/** Audio/video apa pun -> OGG Opus mono 48k (dikompres), maksimal MAX_AUDIO_SEC. return { ogg, seconds } */
export async function audioToOgg(buffer, maxSec = MAX_AUDIO_SEC, start = 0) {
  return withTmp(async (d) => {
    const inp = path.join(d, 'in.bin'); const out = path.join(d, 'out.ogg');
    fs.writeFileSync(inp, buffer);
    const log = await ff([...(start > 0 ? ['-ss', String(start)] : []), '-i', inp, '-vn', '-map', '0:a:0', '-t', String(maxSec), '-af', 'aresample=48000:async=1:first_pts=0', '-c:a', 'libopus', '-b:a', '40k',
      '-vbr', 'on', '-compression_level', '10', '-ac', '1', '-ar', '48000', '-application', 'audio', '-f', 'ogg', out]).catch((e) => { throw new Error(/Stream map|matches no streams/i.test(e.message) ? 'Media ini tidak punya suara.' : e.message); });
    const ogg = fs.readFileSync(out);
    if (ogg.length < 200) throw new Error('Audio kosong atau tidak valid.');
    const times = [...log.matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)]; const t = times.at(-1);
    return { ogg, seconds: t ? Number(t[1]) * 3600 + Number(t[2]) * 60 + Number(t[3]) : 0 };
  });
}

/* ---------- pack stiker (satu pesan, bukan kirim satu-satu) ---------- */
export const MAX_PACK = 60;   // batas WhatsApp per pack
/** Sampul pack: bingkai pertama, statis, 512x512 */
async function packCover(webp) {
  return sharp(webp).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 80 }).toBuffer();
}
/**
 * Kirim banyak stiker sebagai PACK (satu pesan "stickerPackMessage").
 * stickers: Buffer WebP[]. WhatsApp tidak mau mencampur statis & animasi dalam satu pack,
 * jadi bila campur dipecah jadi dua pack. Gagal kirim pack -> cadangan: satu-satu (return { packs:0, single:n }).
 * return { packs, single, sent }
 */
export async function sendStickerPack(ctx, stickers, { name = packDefault(), publisher = authorDefault(), description = '', emojis = ['✨'], quoted } = {}) {
  const all = stickers.filter(isWebp).slice(0, MAX_PACK * 2);
  const anim = all.filter(isAnimatedWebp), stat = all.filter((b) => !isAnimatedWebp(b));
  const groups = [[stat, ''], [anim, ' (animasi)']].filter(([g]) => g.length).map(([g, suf]) => [g.slice(0, MAX_PACK), suf]);
  const q = quoted === undefined ? ctx.m : quoted;
  let packs = 0, single = 0, sent = 0;
  for (const [list, suf] of groups) {
    try {
      await ctx.send({
        cover: await packCover(list[0]),
        stickers: list.map((data) => ({ data, emojis })),
        name: `${name}${suf}`.slice(0, 60), publisher: String(publisher || '-').slice(0, 60),
        description: description || `${list.length} stiker · ${packDefault()}`,
      }, { quoted: q });
      packs++; sent += list.length;
    } catch (e) {
      console.log('[STIKERPACK] gagal kirim pack, kirim satu-satu:', String(e?.message || e).slice(0, 160));
      for (const data of list) {
        try { await ctx.send({ sticker: data }, { quoted: q }); single++; sent++; } catch { /* lanjut */ }
        await new Promise((r) => setTimeout(r, 700));
      }
    }
  }
  return { packs, single, sent };
}
