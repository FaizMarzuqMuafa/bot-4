/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Muat gambar/video/audio menu. URUTAN: (1) FILE di folder assets/ dengan NAMA TETAP, (2) baru LINK di Setting/ (aset).
// Link diunduh SEKALI lalu disimpan ke assets/ dengan nama tetap di bawah, jadi menu tidak menunggu unduhan dan file bisa juga diunggah manual lewat panel:
//   Mora/Assets/Menu/menu.jpg|png|webp        foto .menu            Mora/Assets/Menu/allmenu.jpg|png|webp   foto .allmenu (kosong = pakai menu.*)
//   Mora/Assets/Menu/menu.mp4                 video .menu gif       Mora/Assets/Menu/allmenu.mp4            video .allmenu (kosong = pakai menu.mp4)
//   Mora/Assets/Audio/menu.mp3                audio menu            Mora/Assets/Audio/menu.ogg              voice note siap pakai (opus, tanpa konversi)
//   Mora/Assets/Proses/proses.jpg|png|webp    foto KARTU PROSES (kosong = pakai foto menu)
//   Mora/Assets/Donasi/qris.jpg|png|webp      gambar QRIS           Mora/Assets/React/<id>.webp           stiker bawaan
//   Mora/Assets/Fonts/<nama font>             font (nama persis seperti di Setting/ (aset))
// File yang diunduh bot diberi penanda <file>.src; file yang kamu unggah / ganti sendiri TIDAK PERNAH ditimpa oleh bot.
// Gambar dikecilkan / diberi padding otomatis.
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import config from './config.js';
import S from './setting.js';
import { ROOT, ASSETS_DIR, CACHE_DIR as ROOT_CACHE } from './paths.js';
import { safeFetch } from './Jaringan/safefetch.js';
import { validQris } from '../Tools/qris.js';
import { sys } from '../Log/konsol.js';
import { muatAssetML, lihatAssetML, DIR_RANK, DIR_KOLEKTOR } from '../Stalk/mlassetdb.js';

export const ASSETS = ASSETS_DIR;   // Mora/Assets — override lokal (.setmenuimg dst) diutamakan dari link
export const MEDIA_DIR = path.join(ROOT_CACHE, 'media');   // hasil unduhan link (Setting/asset.js -> aset)
/** Nama slot (logis, huruf kecil) -> nama folder di Mora/Assets. 'rich' (banner/bg menu rich) dan 'sticker' (stiker bawaan) numpang di Menu & React. */
export const FOLDERS = { menu: 'Menu', audio: 'Audio', proses: 'Proses', donasi: 'Donasi', react: 'React', fonts: 'Fonts', rich: 'Menu', sticker: 'React' };
export const adir = (d) => path.join(ASSETS, FOLDERS[d] || d);
export const FONTS_DIR = adir('fonts');   // font: Assets/Fonts/<nama file> (unggah manual boleh; yang ada tidak ditimpa)
const LEGACY_FONTS = path.join(MEDIA_DIR, 'fonts');     // lokasi lama (.cache/media/fonts), dipindah otomatis
try { fs.mkdirSync(FONTS_DIR, { recursive: true }); } catch { /* dibuat saat unduh */ }

const EXT = ['jpg', 'jpeg', 'png', 'webp'];
const cache = new Map();
let sharp = null;
try { sharp = (await import('sharp')).default; } catch { /* tanpa sharp: pakai file apa adanya */ }

/* ---------- link (Setting/ (aset)) ---------- */
/** Link media dibaca LANGSUNG dari Setting/ (aset.*) + override .setting, jadi ganti link = efektif tanpa restart. */
const LINKS = { ASSETS_MENU_FOTO: 'menuFoto', ASSETS_ALLMENU_FOTO: 'allmenuFoto', ASSETS_MENU_GIF: 'menuGif', ASSETS_ALLMENU_GIF: 'allmenuGif', ASSETS_MENU_AUDIO: 'menuAudio', ASSETS_EROR_CMD: 'erorCmd', ASSETS_MISSING_CMD: 'missingCmd', ASSETS_BANNER_RICH: 'bannerRich', ASSETS_BG_RICH: 'bgRich', ASSETS_MUSIC: 'musik', ASSETS_PROSES_FOTO: 'prosesFoto', ASSETS_DONASI_QRIS: 'donasiQris', REACT_PROSES: 'react.proses', REACT_BERHASIL: 'react.berhasil', REACT_GAGAL: 'react.gagal', ASSETS_STICKER: 'stiker', ASSETS_FONT: 'font' };
const M = new Proxy({}, { get: (_, k) => (k in LINKS ? S(`aset.${LINKS[k]}`) : undefined) });
const clean = (u) => String(u ?? '').trim();
export const isUrl = (u) => /^https?:\/\/\S+$/i.test(clean(u));
const h16 = (u) => crypto.createHash('sha1').update(u).digest('hex').slice(0, 16);
const linkExt = (u) => { try { return path.extname(new URL(u).pathname).slice(1).toLowerCase(); } catch { return ''; } };
const jobs = new Map(), failedAt = new Map();
/** Alasan gagal terakhir per aset ("menu/menu", "video/menu", ...) — dibaca .cekmedia supaya penyebab terlihat tanpa buka log. */
const lastError = new Map();
// pesan error ffmpeg berderet panjang: ambil dua baris terakhir yang berisi (biasanya penyebab sebenarnya)
const brief = (e) => String(e?.message || e).split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(-2).join(' | ').slice(0, 220);
const note = (key, e) => { if (e) lastError.set(key, brief(e)); else lastError.delete(key); };
const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);

/** Cadangan untuk FOTO: bila host asli (mis. i.ibb.co) tidak membalas dari server panel, minta lewat proxy gambar publik (isi file sama, tanpa diubah). */
const mirrorsFor = (u, kind) => {
  if (kind !== 'img') return [];
  try { const h = new URL(u).hostname; if (/(^|\.)(wsrv|weserv)\.nl$/.test(h)) return []; } catch { return []; }
  const q = encodeURIComponent(u);
  return [`${S.url('layanan.imgproxy.wsrv')}/?url=${q}&n=-1`, `${S.url('layanan.imgproxy.weserv')}/?url=${q}&n=-1`];
};
const UA = { 'user-agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36' };
const FATAL = /tidak valid|tidak diizinkan|bukan ke file|terlalu besar|link mati/i;   // tidak ada gunanya diulang / pakai cadangan

/** Unduh isi link ke memori (BELUM disimpan). Lempar Error berisi alasan yang bisa dibaca bila gagal.
 *  Foto: tiap percobaan maks 30 dtk (dulu satu percobaan 90 dtk yang diam-diam menggantung), diulang untuk 429 / 5xx / timeout / jaringan putus, lalu coba proxy cadangan. */
export async function downloadBuffer(url, { maxBytes = 60 * 1024 * 1024, kind = 'raw' } = {}) {
  const u = clean(url);
  if (!isUrl(u)) throw new Error('link tidak valid (harus diawali http:// atau https://)');
  const timeout = kind === 'img' ? 30_000 : 90_000;
  const targets = [[u, kind === 'img' ? 2 : 3], ...mirrorsFor(u, kind).map((m) => [m, 1])];
  let lastErr = null;
  for (const [target, tries] of targets) {
    for (let i = 1; i <= tries; i++) {
      try {
        const r = await safeFetch(target, { timeout, maxBytes, headers: UA });
        if (r.status === 404 || r.status === 410) throw new Error(`server membalas HTTP ${r.status} (link mati / file sudah dihapus, ganti linknya di Setting/)`);   // pasti bukan gangguan sementara: jangan diulang & jangan lewat proxy (dulu bikin start lama ~70 dtk)
        if (r.status === 429 || r.status >= 500) throw new Error(`server membalas HTTP ${r.status}`);
        if (r.status !== 200 || !r.buffer?.length) throw new Error(`server membalas HTTP ${r.status}`);
        if (/html/.test(r.mime)) throw new Error('link mengarah ke halaman web, bukan ke file langsung');
        if (target !== u) console.log(`[ASSET] host asli tidak membalas, dipakai proxy cadangan untuk ${u.slice(0, 70)}`);
        return { buffer: r.buffer, mime: r.mime };
      } catch (e) {
        lastErr = e;
        if (FATAL.test(String(e?.message))) throw e;
        if (i < tries) await new Promise((res) => setTimeout(res, i * 2000));
      }
    }
  }
  throw lastErr || new Error('gagal mengunduh');
}

/* ---------- simpan LANGSUNG ke assets/ dengan NAMA TETAP (tanpa cache, tanpa nama acak) ---------- */
export const IMG_EXT = ['jpg', 'jpeg', 'png', 'webp'], VID_EXT = ['mp4', 'mov', 'webm', 'mkv', 'gif'], AUD_EXT = ['mp3', 'ogg', 'm4a', 'wav', 'opus'];
const sniffImg = (b) => { if (b[0] === 0xff && b[1] === 0xd8) return 'jpg'; if (b[0] === 0x89 && b[1] === 0x50) return 'png'; if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'webp'; return null; };
const sniffVid = (b) => { if (b.subarray(4, 8).toString() === 'ftyp') return b.subarray(8, 10).toString() === 'qt' ? 'mov' : 'mp4'; if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'webm'; if (b.subarray(0, 3).toString() === 'GIF') return 'gif'; return null; };
const sniffAud = (b) => { if (b.subarray(0, 4).toString() === 'OggS') return 'ogg'; if (b.subarray(0, 3).toString() === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'mp3'; if (b.subarray(4, 8).toString() === 'ftyp') return 'm4a'; if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WAVE') return 'wav'; return null; };
/** Ekstensi file dari ISI-nya (bukan dari nama link): foto -> jpg/png/webp, video -> mp4/..., audio -> mp3/ogg/... */
export function extFor(buffer, kind, link = '', exts = []) {
  const head = buffer.subarray(0, 16);
  if (kind === 'img') {
    const e = sniffImg(head); if (e) return e;
    if (head[0] === 0x3c || head[0] === 0x7b) throw new Error('isinya bukan gambar (teks / halaman web)');
    return 'jpg';
  }
  if (kind === 'vid') return sniffVid(head) || (VID_EXT.includes(link) ? link : 'mp4');
  if (kind === 'aud') return sniffAud(head) || (AUD_EXT.includes(link) ? link : 'mp3');
  return exts[0] ?? '';
}
const srcFile = (f) => `${f}.src`;
const readSrc = (f) => { try { return JSON.parse(fs.readFileSync(srcFile(f), 'utf8')); } catch { return null; } };
/** File bikinan bot = punya penanda .src yang ukurannya masih cocok. Selain itu dianggap milik pengguna (unggahan manual / .setmenuimg dst). */
const botOwned = (f) => { const r = readSrc(f); try { return !!r && r.size === fs.statSync(f).size ? r : null; } catch { return null; } };

/**
 * Tulis aset ke assets/<dir>/<base>.<ext>. Versi lama dengan ekstensi lain (exts) dibuang supaya tidak ada dua file untuk satu nama.
 * src = { url } -> diberi penanda .src (bikinan bot, boleh diunduh ulang bila link berganti). Tanpa src = milik pengguna, TIDAK PERNAH ditimpa bot.
 */
export function writeAsset(buffer, { dir, base, exts, ext, src = null }) {
  const folder = path.join(adir(dir)); fs.mkdirSync(folder, { recursive: true });
  const dest = path.join(folder, ext ? `${base}.${ext}` : base);
  for (const e of exts) { const o = path.join(folder, e ? `${base}.${e}` : base); if (o !== dest) { fs.rmSync(o, { force: true }); fs.rmSync(srcFile(o), { force: true }); } }
  fs.writeFileSync(`${dest}.part`, buffer); fs.renameSync(`${dest}.part`, dest);
  if (src) fs.writeFileSync(srcFile(dest), JSON.stringify({ url: clean(src.url), size: fs.statSync(dest).size })); else fs.rmSync(srcFile(dest), { force: true });
  return dest;
}

/** Dipakai command .setmenu* / .setprosesimg: simpan media dari chat (foto/video/audio kiriman atau hasil unduh link) sebagai file milik pengguna. return path file. */
export function saveUserMedia(buffer, { dir, base, exts, kind, link = '' }) {
  const ext = extFor(buffer, kind, linkExt(clean(link)), exts);
  if (exts.length && !exts.includes(ext)) throw new Error(`format .${ext} tidak didukung (pakai ${exts.join(' / ')})`);
  return writeAsset(buffer, { dir, base, exts, ext });
}
/** Hapus file milik pengguna (dan bikinan bot) untuk satu nama, mis. .setprosesimg reset. return jumlah file yang dihapus. */
export function removeAsset({ dir, base, exts }) {
  let n = 0;
  for (const e of exts) { const f = path.join(adir(dir), e ? `${base}.${e}` : base); if (fs.existsSync(f)) { fs.rmSync(f, { force: true }); fs.rmSync(srcFile(f), { force: true }); n++; } }
  return n;
}

/**
 * Pastikan aset ada di assets/<dir>/<base>.<ext>. opt = { dir, base, exts, kind: 'img'|'vid'|'aud'|'raw' }.
 * Link diunduh LANGSUNG ke nama tetap itu (tidak lewat folder cache / nama acak). Return path file | null.
 * File lokal yang sudah ada (bukan bikinan bot, atau link-nya belum berubah) dipakai apa adanya.
 */
export async function ensureLocal(url, { dir, base, exts, kind = 'raw' }) {
  const u = clean(url);
  const folder = path.join(adir(dir));
  const existing = exts.map((e) => path.join(folder, e ? `${base}.${e}` : base)).find((f) => fs.existsSync(f));
  if (existing) { const own = botOwned(existing); if (!own || own.url === u || !isUrl(u)) return existing; }
  if (!isUrl(u)) return existing || null;
  if (dir === 'fonts') {   // lokasi lama font (.cache/media/fonts): pindahkan saja, tanpa unduh lagi
    const old = path.join(LEGACY_FONTS, base);
    try { if (fs.statSync(old).size > 0) return writeAsset(fs.readFileSync(old), { dir, base, exts, ext: exts[0] ?? '', src: { url: u } }); } catch { /* tidak ada */ }
  }
  const jk = `${dir}/${base}|${u}`;
  if (Date.now() - (failedAt.get(jk) || 0) < 60_000) return existing || null;
  if (!jobs.has(jk)) {
    jobs.set(jk, (async () => {
      const { buffer } = await downloadBuffer(u, { kind });
      const f = writeAsset(buffer, { dir, base, exts, ext: extFor(buffer, kind, linkExt(u), exts), src: { url: u } });
      note(`${dir}/${base}`, null);
      return f;
    })()
      .catch((e) => { failedAt.set(jk, Date.now()); note(`${dir}/${base}`, e); console.log(`[ASSET] gagal unduh ${dir}/${base} (${u.slice(0, 90)}) : ${e?.message || e}`); return null; })
      .finally(() => jobs.delete(jk)));
  }
  return (await jobs.get(jk)) || existing || null;
}

const AUDIO_NAME = () => config.menu.audioFile || 'menu.mp3';
/** Daftar aset: label, link, dan nama file tujuan di assets/. allmenu yang linknya sama dengan menu tidak diunduh dua kali (otomatis pakai menu.*). */
function assetPlan() {
  const plan = [], seen = new Set();
  const add = (label, url, opt) => { if (!isUrl(url)) return; plan.push({ label, url: clean(url), opt }); };
  add('foto menu', M.ASSETS_MENU_FOTO, { dir: 'menu', base: 'menu', exts: IMG_EXT, kind: 'img' });
  if (clean(M.ASSETS_ALLMENU_FOTO) !== clean(M.ASSETS_MENU_FOTO)) add('foto allmenu', M.ASSETS_ALLMENU_FOTO, { dir: 'menu', base: 'allmenu', exts: IMG_EXT, kind: 'img' });
  add('gif menu', M.ASSETS_MENU_GIF, { dir: 'menu', base: 'menu', exts: VID_EXT, kind: 'vid' });
  if (clean(M.ASSETS_ALLMENU_GIF) !== clean(M.ASSETS_MENU_GIF)) add('gif allmenu', M.ASSETS_ALLMENU_GIF, { dir: 'menu', base: 'allmenu', exts: VID_EXT, kind: 'vid' });
  const an = AUDIO_NAME(), ab = path.basename(an, path.extname(an));
  add('audio menu', M.ASSETS_MENU_AUDIO, { dir: 'audio', base: ab, exts: [path.extname(an).slice(1) || 'mp3', ...AUD_EXT.filter((e) => e !== (path.extname(an).slice(1) || 'mp3'))], kind: 'aud' });
  for (const [base, url] of Object.entries(CMD_AUDIO())) add(`audio ${base}`, url, { dir: 'audio', base, exts: AUD_EXT, kind: 'aud' });
  add('musik rich', M.ASSETS_MUSIC, { dir: 'audio', base: 'music', exts: AUD_EXT, kind: 'aud' });
  add('banner rich', M.ASSETS_BANNER_RICH, { dir: 'rich', base: 'rich-banner', exts: IMG_EXT, kind: 'img' });
  add('background rich', M.ASSETS_BG_RICH, { dir: 'rich', base: 'rich-bg', exts: IMG_EXT, kind: 'img' });
  add('foto proses', M.ASSETS_PROSES_FOTO, { dir: 'proses', base: 'proses', exts: IMG_EXT, kind: 'img' });
  for (const [k, n] of Object.entries(REACT_SLOTS)) add(`react ${k}`, M[n], { dir: 'react', base: k, exts: IMG_EXT, kind: 'img' });
  if (!validQris(config.donasi?.qris)) add('qris donasi', M.ASSETS_DONASI_QRIS, { dir: 'donasi', base: 'qris', exts: IMG_EXT, kind: 'img' });
  for (const [n, u] of Object.entries(M.ASSETS_FONT || {})) add(`font ${n}`, u, { dir: 'fonts', base: n, exts: [''], kind: 'raw' });
  for (const st of M.ASSETS_STICKER || []) add('stiker', st?.url, { dir: 'sticker', base: stickerId(st), exts: ['webp'], kind: 'raw' });
  const ml = lihatAssetML();   // Database/assetsml/assetsml.js: gambar rank & kolektor Mobile Legends
  for (const [k, u] of Object.entries(ml.rank)) add(`ml rank ${k}`, u, { dir: DIR_RANK, base: k, exts: IMG_EXT, kind: 'img' });
  for (const [k, u] of Object.entries(ml.kolektor)) add(`ml kolektor ${k}`, u, { dir: DIR_KOLEKTOR, base: k, exts: IMG_EXT, kind: 'img' });
  return plan.filter((x) => { const k = `${x.opt.dir}/${x.opt.base}/${x.opt.kind}`; if (seen.has(k)) return false; seen.add(k); return true; });   // kunci termasuk jenis: foto menu & video menu sama-sama bernama menu/menu, TIDAK boleh saling membuang
}
const stickerId = (s) => (/^[a-z0-9_-]{3,20}$/i.test(s?.id || '') ? s.id : h16(clean(s?.url)).slice(0, 6));

/** Unduh semua link yang terisi (dipanggil sekali saat start; setelah itu cukup baca dari cache). */
export async function preloadAssets() {
  const unset = [];
  await muatAssetML();
  const plan = assetPlan();
  for (const [k, v] of [['ASSETS_MENU_FOTO', M.ASSETS_MENU_FOTO], ['ASSETS_MENU_GIF', M.ASSETS_MENU_GIF], ['ASSETS_MENU_AUDIO', M.ASSETS_MENU_AUDIO], ['ASSETS_MUSIC', M.ASSETS_MUSIC]]) if (!isUrl(v)) unset.push(k);
  const need = (x) => { const f = x.opt.exts.map((e) => path.join(adir(x.opt.dir), e ? `${x.opt.base}.${e}` : x.opt.base)).find((p2) => fs.existsSync(p2)); if (!f) return true; const o = botOwned(f); return !!o && o.url !== x.url; };
  const fresh = plan.filter(need).length;
  if (fresh) sys(`menyiapkan ${fresh} aset ke folder assets/ (sekali saja)...`);
  const res = await Promise.all(plan.map(async (x) => [x, await ensureLocal(x.url, x.opt).catch((e) => { console.log(`[ASSET] ${x.label}:`, e?.message || e); return null; })]));
  const bad = res.filter(([, f]) => !f).map(([x]) => x.label);
  return { total: plan.length, ok: plan.length - bad.length, bad, unset };
}

/** Daftar stiker bawaan dari ASSETS_STICKER: { items: [{ id, file, tags }], complete } (file = hasil unduhan). */
export function stickerSeeds() {
  const items = []; let complete = true;
  for (const s of M.ASSETS_STICKER || []) {
    const id = stickerId(s), local = path.join(adir('sticker'), `${id}.webp`);
    if (fs.existsSync(local)) { items.push({ id, file: local, tags: Array.isArray(s.tags) ? s.tags : [] }); continue; }   // file di Mora/Assets/React/<id>.webp diutamakan
    if (!isUrl(s?.url)) continue;   // link belum diisi = dilewati
    complete = false;   // link terisi tapi belum ada di Mora/Assets/React/<id>.webp: preloadAssets mengunduhnya, dicoba lagi lain kali
  }
  return { items, complete };
}

const REACT_SLOTS = { proses: 'REACT_PROSES', berhasil: 'REACT_BERHASIL', gagal: 'REACT_GAGAL' };
/** Foto stiker status: Mora/Assets/React/<proses|berhasil|gagal>.* (unggah manual / link REACT_*) -> path | null (null = pakai emoji) */
export const reactImageFile = (kind) => findAsset('react', kind, EXT, M[REACT_SLOTS[kind]]);

/** Link QRIS (gambar) -> path file | null */
export const donasiQrisFile = () => findAsset('donasi', 'qris', EXT, M.ASSETS_DONASI_QRIS);
/** Foto kartu proses: Mora/Assets/Proses/proses.* (hasil .setprosesimg / unggahan / link ASSETS_PROSES_FOTO) -> path | null (null = pakai foto menu) */
export const prosesImageFile = () => findAsset('proses', 'proses', EXT, M.ASSETS_PROSES_FOTO);
export const PROSES_SLOT = { dir: 'proses', base: 'proses', exts: IMG_EXT, kind: 'img' };
/** Seperti prosesImageFile, tapi bila file belum ada dan link terisi, TUNGGU unduhan (maks 6 dtk) — kartu proses pertama tetap membawa fotonya. */
export async function prosesImageFileAsync() {
  const f = prosesImageFile(); if (f) return f;
  const u = clean(M.ASSETS_PROSES_FOTO);
  return isUrl(u) ? withTimeout(ensureLocal(u, PROSES_SLOT).catch(() => null), 6000) : null;
}
/** .setprosesimg reset: buang foto buatan pengguna lalu unduh lagi foto bawaan (ASSETS_PROSES_FOTO). return path | null */
export async function restoreDefaultProses() {
  removeAsset(PROSES_SLOT);
  const u = clean(M.ASSETS_PROSES_FOTO); if (!isUrl(u)) return null;
  failedAt.delete(`${PROSES_SLOT.dir}/${PROSES_SLOT.base}|${u}`);
  return ensureLocal(u, PROSES_SLOT).catch(() => null);
}

/* ---------- ganti / kembalikan media menu (.setmenuimg / .setmenugif) ---------- */
const DEFAULT_LINK = { img: { menu: () => M.ASSETS_MENU_FOTO, allmenu: () => M.ASSETS_ALLMENU_FOTO }, vid: { menu: () => M.ASSETS_MENU_GIF, allmenu: () => M.ASSETS_ALLMENU_GIF } };
const menuExts = (type) => (type === 'img' ? IMG_EXT : VID_EXT);
/** type 'img' | 'vid', kind 'menu' | 'allmenu': buang file pengguna lalu unduh lagi link bawaan Setting/ (aset). allmenu yang linknya sama dengan menu cukup mengikuti menu. return path | null */
export async function restoreDefaultMenu(type, kind) {
  const exts = menuExts(type);
  removeAsset({ dir: 'menu', base: kind, exts });
  const url = clean(DEFAULT_LINK[type][kind]()), menuUrl = clean(DEFAULT_LINK[type].menu());
  if (!isUrl(url) || (kind === 'allmenu' && url === menuUrl)) return null;
  failedAt.delete(`menu/${kind}|${url}`);
  return ensureLocal(url, { dir: 'menu', base: kind, exts, kind: type }).catch(() => null);
}
/**
 * Setelah .setmenuimg / .setmenugif TANPA "allmenu": file allmenu bikinan bot (unduhan / sisa lama) dibuang bila linknya sama dengan menu,
 * supaya .allmenu ikut memakai media baru (dulu allmenu.* lama tetap menang, jadi terlihat "tidak berubah"). File allmenu buatan pengguna tidak disentuh.
 */
export function dropAllmenuIfBotOwned(type) {
  const a = clean(DEFAULT_LINK[type].allmenu()), b = clean(DEFAULT_LINK[type].menu());
  if (isUrl(a) && a !== b) return 0;
  let n = 0;
  for (const e of menuExts(type)) { const f = path.join(adir('menu'), `allmenu.${e}`); if (fs.existsSync(f) && botOwned(f)) { fs.rmSync(f, { force: true }); fs.rmSync(srcFile(f), { force: true }); n++; } }
  return n;
}
export const fontPath = (name) => path.join(FONTS_DIR, name);   // Mora/Assets/Fonts/<name>

// gambar / video menu: file lokal (override) dulu, lalu link
const URL_OF = {
  'menu/menu/image': () => M.ASSETS_MENU_FOTO, 'menu/allmenu/image': () => M.ASSETS_ALLMENU_FOTO,
  'menu/menu/video': () => M.ASSETS_MENU_GIF, 'menu/allmenu/video': () => M.ASSETS_ALLMENU_GIF,
};
export function findAsset(dir, base, exts = EXT, urlOverride) {
  for (const e of exts) { const f = path.join(adir(dir), `${base}.${e}`); if (fs.existsSync(f)) return f; }
  const kind = exts.includes('mp4') ? 'vid' : 'img';
  const url = urlOverride ?? URL_OF[`${dir}/${base}/${kind}`]?.();
  if (!isUrl(url)) return null;
  ensureLocal(url, { dir, base, exts, kind }).catch(() => {});   // belum ada: unduh ke assets/ di latar belakang, pemakaian berikutnya langsung ada
  return null;
}

/** Gambar dengan ruang kosong kiri-kanan (padding) + sudut membulat, supaya tampil rapi di dalam kartu. */
async function padded(file) {
  const cfg = config.menu.imagePad || {};
  const W = 1280;
  const base = await sharp(file, { failOn: 'none' }).rotate().resize({ width: W, withoutEnlargement: true }).toBuffer();
  if (!cfg.enabled) return sharp(base).jpeg({ quality: 86 }).toBuffer();
  const sidePx = Math.round(W * (cfg.side ?? 0.07));
  const vertPx = Math.round(W * (cfg.vertical ?? 0.02));
  const innerW = W - sidePx * 2;
  const r = cfg.radius ?? 40;
  const inner = await sharp(base).resize({ width: innerW }).toBuffer();
  const { height: innerH } = await sharp(inner).metadata();
  const mask = Buffer.from(`<svg width="${innerW}" height="${innerH}"><rect width="${innerW}" height="${innerH}" rx="${r}" ry="${r}" fill="#fff"/></svg>`);
  const rounded = await sharp(inner).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  return sharp({ create: { width: W, height: innerH + vertPx * 2, channels: 3, background: cfg.color || '#1f2c33' } })
    .composite([{ input: rounded, left: sidePx, top: vertPx }]).jpeg({ quality: 88 }).toBuffer();
}

/** { image: Buffer, thumb: Buffer } untuk menu | allmenu. allmenu jatuh ke menu bila tidak ada. */
export async function menuImage(kind = 'menu') {
  const file = findAsset('menu', kind) || findAsset('menu', 'menu');
  if (!file) return null;
  const st = fs.statSync(file);
  const key = `${file}:${st.mtimeMs}:${st.size}`;
  if (cache.has(key)) return cache.get(key);
  let image = fs.readFileSync(file), thumb, wide;
  if (sharp) {
    try {
      image = await padded(file);
      thumb = await sharp(file, { failOn: 'none' }).rotate().resize({ width: 240, height: 240, fit: 'cover' }).jpeg({ quality: 70 }).toBuffer();
      wide = await sharp(file, { failOn: 'none' }).rotate().resize({ width: 600, height: 340, fit: 'cover' }).jpeg({ quality: 80 }).toBuffer();   // header lokasi
    } catch (e) { console.log('[ASSET] sharp gagal:', e.message); }
  }
  const out = { image, thumb, wide };
  cache.clear(); cache.set(key, out);
  return out;
}

/** audio menu: Mora/Assets/Audio/<nama> (override lokal) atau link ASSETS_MENU_AUDIO -> path file | null */
export function audioFile(name) {
  const base = path.basename(name, path.extname(name));
  for (const n of [name, `${base}.ogg`, `${base}.opus`, `${base}.m4a`, `${base}.wav`, `${base}.mp3`]) { const f = path.join(adir('audio'), n); if (fs.existsSync(f)) return f; }
  const url = M.ASSETS_MENU_AUDIO;
  if (!isUrl(url)) return null;
  ensureLocal(url, { dir: 'audio', base, exts: [path.extname(name).slice(1) || 'mp3', ...AUD_EXT], kind: 'aud' }).catch(() => {});
  return null;
}

const CMD_AUDIO = () => ({ eror_cmd: M.ASSETS_EROR_CMD, missing_cmd: M.ASSETS_MISSING_CMD });
/** Audio 'eror_cmd' / 'missing_cmd': file di Mora/Assets/Audio atau link (diunduh bila belum ada, tunggu maks 10 dtk) -> path | null */
export const cmdAudioFile = (base) => withTimeout(ensureLocal(CMD_AUDIO()[base], { dir: 'audio', base, exts: AUD_EXT, kind: 'aud' }).catch(() => null), 10_000);

/** Gambar menu rich: 'banner' | 'bg' (Mora/Assets/Menu/ atau link) -> path | null */
export const richImageFile = (base) => withTimeout(ensureLocal(base === 'banner' ? M.ASSETS_BANNER_RICH : M.ASSETS_BG_RICH, { dir: 'rich', base: `rich-${base}`, exts: IMG_EXT, kind: 'img' }).catch(() => null), 8000);

/** Musik menu rich (BUKAN audio menu biasa): Mora/Assets/Audio/music.* (hasil .setmusic / unggahan) atau link ASSETS_MUSIC -> path | null. */
export const MUSIC_SLOT = { dir: 'audio', base: 'music', exts: AUD_EXT, kind: 'aud' };
export function musicFile() {
  for (const e of AUD_EXT) { const f = path.join(adir('audio'), `music.${e}`); if (fs.existsSync(f)) return f; }
  return null;
}
/** Seperti musicFile, tapi bila file belum ada dan link terisi, TUNGGU unduhan (maks 25 dtk). */
export async function musicFileAsync() {
  const f = musicFile(); if (f) return f;
  const u = clean(M.ASSETS_MUSIC);
  return isUrl(u) ? withTimeout(ensureLocal(u, MUSIC_SLOT).catch(() => null), 25_000) : null;
}
/** .setmusic reset: buang musik buatan pengguna lalu unduh lagi link bawaan (ASSETS_MUSIC). return path | null */
export async function restoreDefaultMusic() {
  removeAsset(MUSIC_SLOT);
  const u = clean(M.ASSETS_MUSIC); if (!isUrl(u)) return null;
  failedAt.delete(`${MUSIC_SLOT.dir}/${MUSIC_SLOT.base}|${u}`);
  return ensureLocal(u, MUSIC_SLOT).catch(() => null);
}

/* ---------- video menu (.menu gif) ---------- */
const VEXT = ['mp4', 'mov', 'webm', 'mkv', 'gif'];
const vcache = new Map();
const vjobs = new Map();

/** Video mentah menu (Mora/Assets/Menu/<kind>.mp4 ...). allmenu jatuh ke menu bila tidak ada. */
export const findMenuVideo = (kind = 'menu') => findAsset('menu', kind, VEXT) || findAsset('menu', 'menu', VEXT);

/** Ukuran akhir video menu (deterministik, dipakai juga untuk width/height pesan supaya WhatsApp menampilkannya selebar foto, bukan kotak besar). */
export function videoDims(cfgPad = {}, cfgGif = {}, lines = 0, W = 1280) {
  const enabled = cfgPad.enabled !== false;
  const side = enabled ? Math.round(W * (cfgPad.side ?? 0.07)) : 0, vert = enabled ? Math.round(W * (cfgPad.vertical ?? 0.02)) : 0;
  const iw = Math.max(2, Math.floor((W - side * 2) / 2) * 2);
  const aspect = Number(cfgGif.aspect) > 0 ? Number(cfgGif.aspect) : 2;
  const ih = Math.max(2, Math.floor(iw / aspect / 2) * 2);
  const textH = lines > 0 ? 24 + 56 + (lines > 1 ? 46 : 0) : 0;
  const H = Math.ceil((vert * 2 + ih + textH) / 2) * 2;
  return { W, H, side, vert, iw, ih, textH };
}

/**
 * Filter ffmpeg (v2.0.53, CEPAT): buang pinggir buram (trim), isi lebar lalu dipotong ke rasio aspect (bawaan 2:1), ditaruh di kanvas berwarna.
 * Sudut membulat + teks lokasi TIDAK lagi dihitung per piksel oleh ffmpeg (filter geq lama butuh ~70 dtk untuk klip 15 dtk dan membuat render kena timeout di panel),
 * melainkan digambar SEKALI sebagai gambar bingkai PNG (kanvas berwarna + jendela transparan membulat + teks) yang ditempel di atas video: ~7 dtk.
 * withFrame=false -> tanpa bingkai (tanpa sudut membulat / teks), hanya padding.
 */
function videoFilter(cfgPad, cfgGif, d, withFrame) {
  const trim = Math.min(0.2, Math.max(0, Number(cfgGif.trim ?? 0.04)));
  const first = `[0:v]crop=iw:ih*${(1 - 2 * trim).toFixed(4)}:0:ih*${trim.toFixed(4)},scale=${d.iw}:${d.ih}:force_original_aspect_ratio=increase,crop=${d.iw}:${d.ih}`;
  const color = String(cfgPad.color || '#1f2c33').replace('#', '0x');
  if (cfgPad.enabled === false) return `${first},pad=${d.W}:${d.H}:(ow-iw)/2:0:color=${color},format=yuv420p[o]`;
  const padded = `${first},pad=${d.W}:${d.H}:${d.side}:${d.vert}:color=${color}`;
  return withFrame ? `${padded}[bg];[bg][1:v]overlay=0:0:shortest=1,format=yuv420p[o]` : `${padded},format=yuv420p[o]`;
}

const fontOf = (n) => { const f = fontPath(n); return fs.existsSync(f) ? f : null; };
const hasJp = (t) => /[\u3000-\u9fff\uff00-\uffef]/.test(t);   // huruf Jepang -> font Noto Sans JP (Poppins tidak punya, jadi kotak)

/** Bingkai PNG (W x H): warna latar, jendela transparan membulat untuk video, teks lokasi di bawahnya. null bila kanvas tidak tersedia. */
async function buildFrame(d, cfgPad, lines) {
  let cvm = null;
  try { cvm = await (await import('../Stiker/stk-render.js')).getCanvas(); } catch { /* tanpa kanvas */ }
  if (!cvm) return null;
  const { createCanvas, GlobalFonts } = cvm;
  const c = createCanvas(d.W, d.H), g = c.getContext('2d');
  const r = Math.max(0, cfgPad.radius ?? 40);
  g.fillStyle = String(cfgPad.color || '#1f2c33'); g.fillRect(0, 0, d.W, d.H);
  g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
  const x = d.side, y = d.vert, w = d.iw, h = d.ih;
  g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r); g.lineTo(x + w, y + h - r); g.arcTo(x + w, y + h, x + w - r, y + h, r);
  g.lineTo(x + r, y + h); g.arcTo(x, y + h, x, y + h - r, r); g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r); g.closePath(); g.fill();
  g.restore();
  if (lines.length) {
    for (const [file, name] of [['NotoSansJP-Bold.otf', 'MoraJPBold'], ['NotoSansJP-Regular.otf', 'MoraJPReg']]) { const f = fontOf(file); if (f) { try { GlobalFonts.registerFromPath(f, name); } catch { /* font tidak terbaca */ } } }
    g.textBaseline = 'top';
    const y0 = d.vert + d.ih + 22;
    lines.forEach((t, i) => {
      const jp = hasJp(t);
      g.font = i === 0 ? `40px ${jp ? '"MoraJPBold", ' : ''}"MoraBold", sans-serif` : `30px ${jp ? '"MoraJPReg", ' : ''}"MoraMedium", "MoraBold", sans-serif`;
      g.fillStyle = i === 0 ? '#ffffff' : '#8696a0';
      g.fillText(t, d.side + 6, i === 0 ? y0 : y0 + 58);
    });
  }
  return c.toBuffer('image/png');
}

/** caption = [judul, alamat] -> ditulis di bawah video (seperti teks lokasi). Bingkai gagal dibuat / ffmpeg menolak -> otomatis dirender ulang tanpa bingkai. */
async function renderMenuVideo(file, cfgGif, cfgPad, caption = []) {
  const { ff } = await import('../Stiker/stk-core.js');
  const id = crypto.randomBytes(4).toString('hex');
  const tmp = path.join(os.tmpdir(), `mora-menuvid-${id}.mp4`), jpg = `${tmp}.jpg`, png = path.join(os.tmpdir(), `mora-menuframe-${id}.png`);
  const enc = ['-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(cfgGif.crf ?? 26), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-t', String(cfgGif.maxSeconds ?? 15), tmp];
  const lines = (caption || []).map((x) => String(x || '').trim()).filter(Boolean).slice(0, 2);
  const wantText = lines.length > 0 && !!fontOf('Poppins-Bold.ttf') && cfgPad.enabled !== false;
  try {
    let d = videoDims(cfgPad, cfgGif, wantText ? lines.length : 0), done = false, err1 = null;
    if (cfgPad.enabled !== false) {
      try {
        const frame = await buildFrame(d, cfgPad, wantText ? lines : []);
        if (frame) {
          fs.writeFileSync(png, frame);
          await ff(['-i', file, '-loop', '1', '-i', png, '-filter_complex', videoFilter(cfgPad, cfgGif, d, true), '-map', '[o]', ...enc], { timeout: 300_000 });
          done = true;
        } else err1 = new Error('kanvas (@napi-rs/canvas) tidak tersedia');
      } catch (e) { err1 = e; }
      if (err1) console.log('[ASSET] bingkai video menu gagal, dirender tanpa sudut membulat / teks lokasi:', String(err1?.message || err1).slice(0, 200));
    }
    if (!done) { d = videoDims(cfgPad, cfgGif, 0); await ff(['-i', file, '-filter_complex', videoFilter(cfgPad, cfgGif, d, false), '-map', '[o]', ...enc], { timeout: 300_000 }); }
    const video = fs.readFileSync(tmp);
    let thumb;
    try { await ff(['-i', tmp, '-frames:v', '1', '-vf', 'scale=320:-2', '-q:v', '5', jpg]); thumb = fs.readFileSync(jpg); } catch { /* tanpa thumbnail */ }   // thumbnail selebar video (bukan kotak) supaya WhatsApp tidak menampilkannya besar
    return { video, thumb, width: d.W, height: d.H };
  } finally { fs.rmSync(tmp, { force: true }); fs.rmSync(jpg, { force: true }); fs.rmSync(png, { force: true }); }
}

/** Cache di disk (Mora/Assets/Menu/.cache): hasil konversi dipakai ulang setelah restart. Kunci = isi file video + pengaturan + teks, jadi ikut berubah bila video / padding / teks diganti. */
const CACHE_DIR = path.join(ROOT_CACHE, 'menu-video');
const KEEP_VIDEOS = 6;   // menu + allmenu, masing-masing beberapa varian teks lokasi
function readDisk(key) {
  try {
    const video = fs.readFileSync(path.join(CACHE_DIR, `${key}.mp4`)); let thumb, meta = {};
    try { thumb = fs.readFileSync(path.join(CACHE_DIR, `${key}.jpg`)); } catch {}
    try { meta = JSON.parse(fs.readFileSync(path.join(CACHE_DIR, `${key}.json`), 'utf8')); } catch { return null; }   // tanpa ukuran -> render ulang
    return video.length && meta.width && meta.height ? { video, thumb, width: meta.width, height: meta.height } : null;
  } catch { return null; }
}
function writeDisk(key, out) {
  try {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    // JANGAN hapus cache lain begitu saja (menu & allmenu punya kunci berbeda): simpan sampai KEEP_VIDEOS hasil terbaru, buang yang lebih lama.
    const groups = new Map();
    for (const f of fs.readdirSync(CACHE_DIR)) { const k = f.split('.')[0]; const t = fs.statSync(path.join(CACHE_DIR, f)).mtimeMs; groups.set(k, Math.max(groups.get(k) || 0, t)); }
    const old = [...groups.entries()].filter(([k]) => k !== key).sort((a, b) => b[1] - a[1]).slice(KEEP_VIDEOS - 1).map(([k]) => k);
    for (const f of fs.readdirSync(CACHE_DIR)) if (old.includes(f.split('.')[0])) fs.rmSync(path.join(CACHE_DIR, f), { force: true });
    fs.writeFileSync(path.join(CACHE_DIR, `${key}.mp4`), out.video); if (out.thumb) fs.writeFileSync(path.join(CACHE_DIR, `${key}.jpg`), out.thumb);
    fs.writeFileSync(path.join(CACHE_DIR, `${key}.json`), JSON.stringify({ width: out.width, height: out.height }));
  } catch (e) { console.log('[ASSET] cache video menu tidak bisa ditulis:', e.message); }
}
/** Padding video: hanya bila config.menu.gif.pad === true. Bawaan: video polos memenuhi kartu (tanpa ruang kosong, bingkai, teks). */
const videoPad = () => (config.menu.gif?.pad === true ? (config.menu.imagePad || {}) : { ...(config.menu.imagePad || {}), enabled: false });
export const videoKey = (file, caption = []) => crypto.createHash('md5').update(fs.readFileSync(file)).update(JSON.stringify([config.menu.gif || {}, videoPad(), caption, 'v4'])).digest('hex').slice(0, 16);

const vfailed = new Map();   // kunci -> waktu gagal terakhir: render yang gagal tidak diulang tiap .menu (coba lagi setelah 5 menit, atau langsung lewat .setmenugif / .cekmedia)
const RETRY_AFTER = 5 * 60_000;

/**
 * { video: Buffer(mp4), thumb, width, height } untuk menu | allmenu, atau null (tidak ada file / render gagal / belum selesai).
 * caption = [judul, alamat] teks di bawah video. Hasil di-cache di memori & disk.
 * wait: true = tunggu sampai selesai | angka = tunggu maksimal sekian ms (render tetap jalan di latar belakang) | false = hanya ambil yang sudah siap.
 * force: abaikan jeda setelah gagal.
 */
export async function menuVideo(kind = 'menu', { caption = [], wait = true, force = false } = {}) {
  const file = findMenuVideo(kind); if (!file) return null;
  const key = videoKey(file, caption);
  if (vcache.has(key)) return vcache.get(key);
  if (!vjobs.has(key)) {
    const disk = readDisk(key); if (disk) { vcache.set(key, disk); return disk; }
    if (!force && Date.now() - (vfailed.get(key) || 0) < RETRY_AFTER) return null;
    vjobs.set(key, (async () => renderMenuVideo(file, config.menu.gif || {}, videoPad(), caption).then((out) => { writeDisk(key, out); return out; }))()
      .then((out) => { while (vcache.size >= 4) vcache.delete(vcache.keys().next().value); vcache.set(key, out); vfailed.delete(key); note(`video/${kind}`, null); return out; })
      .catch((e) => { vfailed.set(key, Date.now()); note(`video/${kind}`, e); console.log('[ASSET] video menu gagal diproses:', e?.message || e); return null; })
      .finally(() => vjobs.delete(key)));
  }
  if (wait === false) return null;
  const job = vjobs.get(key);
  return wait === true ? job : withTimeout(job, Number(wait) || 0);
}

/** Video menu asli (belum diedit) untuk cadangan bila render belum siap / gagal: tetap GIF, bukan menu lokasi. Hanya mp4 / mov dan <= 15 MB. null bila tidak ada. */
export function rawMenuVideo(kind = 'menu') {
  const f = findMenuVideo(kind); if (!f || !/\.(mp4|mov)$/i.test(f)) return null;
  try {
    if (fs.statSync(f).size > 15 * 1024 * 1024) return null;
    const video = fs.readFileSync(f);
    return video.subarray(4, 8).toString() === 'ftyp' ? { video, raw: true } : null;   // bukan mp4 sungguhan (rusak / halaman web) -> jangan dikirim
  } catch { return null; }
}

/** File video menu; belum ada tapi link ASSETS_MENU_GIF terisi -> tunggu unduhan (maks ms). */
export async function ensureMenuVideoFile(kind = 'menu', ms = 20_000) {
  const f = findMenuVideo(kind); if (f) return f;
  for (const k of kind === 'allmenu' ? ['allmenu', 'menu'] : ['menu']) {
    const u = clean(URL_OF[`menu/${k}/video`]());
    if (isUrl(u)) { const got = await withTimeout(ensureLocal(u, { dir: 'menu', base: k, exts: VEXT, kind: 'vid' }).catch(() => null), ms); if (got) return got; }
  }
  return findMenuVideo(kind);
}


/** Tes HIDUP-MATI semua link aset (tanpa mengunduh isinya): HEAD, lalu GET 1 KB (Range) bila host menolak HEAD. Dipakai `.cekmedia link`.
 *  return [{ label, url, ok, status, note }]. File yang sudah ada di assets/ tetap dipakai walau link-nya mati; yang mati baru berdampak saat file hilang / panel baru. */
export async function probeLinks() {
  const one = async (x) => {
    const row = { label: x.label, url: x.url, ok: false, status: 0, note: '' };
    const hit = async (method, headers = {}) => safeFetch(x.url, { method, timeout: 15_000, maxBytes: 4096, headers: { ...UA, ...headers } });
    try {
      let r = await hit('HEAD').catch((e) => ({ error: e }));
      if (r.error || [400, 403, 405, 501].includes(r.status)) r = await hit('GET', { range: 'bytes=0-1023' }).catch((e) => ({ error: e }));
      if (r.error) { row.note = brief(r.error); return row; }
      row.status = r.status;
      row.ok = r.status === 200 || r.status === 206;
      if (row.ok && /html/.test(r.mime || '') && x.opt.kind !== 'raw') { row.ok = false; row.note = 'isinya halaman web, bukan file'; }
      else if (!row.ok) row.note = r.status === 404 || r.status === 410 ? 'link mati / file dihapus' : `HTTP ${r.status}`;
    } catch (e) { row.note = brief(e); }
    return row;
  };
  await muatAssetML();
  const plan = assetPlan(), out = [];
  for (let i = 0; i < plan.length; i += 5) out.push(...await Promise.all(plan.slice(i, i + 5).map(one)));   // 5 sekaligus, supaya tidak membebani panel
  return out;
}

/** Ringkasan kondisi media untuk .cekmedia: tiap aset (link, file, ukuran, pemilik, alasan gagal terakhir) + status render video + ffmpeg / kanvas. */
export async function mediaStatus() {
  const rows = [];
  await muatAssetML();
  for (const x of assetPlan()) {
    if (['fonts', 'sticker'].includes(x.opt.dir)) continue;
    const f = x.opt.exts.map((e) => path.join(adir(x.opt.dir), e ? `${x.opt.base}.${e}` : x.opt.base)).find((p2) => fs.existsSync(p2));
    const own = f ? (botOwned(f) ? 'unduhan bot' : 'file pengguna') : '-';
    rows.push({ label: x.label, link: x.url, file: f ? path.relative(ROOT, f) : null, size: f ? fs.statSync(f).size : 0, own, error: lastError.get(`${x.opt.dir}/${x.opt.base}`) || null });
  }
  const unset = [['foto menu', M.ASSETS_MENU_FOTO], ['gif menu', M.ASSETS_MENU_GIF], ['audio menu', M.ASSETS_MENU_AUDIO], ['musik rich', M.ASSETS_MUSIC], ['foto proses', M.ASSETS_PROSES_FOTO]].filter(([, v]) => !isUrl(v)).map(([k]) => k);
  let canvas = 'tidak tersedia'; try { canvas = (await (await import('../Stiker/stk-render.js')).getCanvas()) ? 'siap' : 'tidak tersedia (video tetap jalan, tanpa sudut membulat / teks lokasi)'; } catch { /* abaikan */ }
  let ffm = 'tidak ditemukan'; try { const { ffmpegPath } = await import('../Stiker/stk-core.js'); ffm = ffmpegPath(); } catch { /* abaikan */ }
  return { rows, unset, video: { menu: lastError.get('video/menu') || null, rendering: vjobs.size > 0, cached: vcache.size }, canvas, ffmpeg: ffm };
}
