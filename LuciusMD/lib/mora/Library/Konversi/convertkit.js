/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Perkakas bersama untuk semua command di Plugins/Konversi/ (.menu convert).
// Isi: deteksi format file dari isinya (bukan cuma nama), cek program pendukung (LibreOffice / poppler),
// pembaca file kiriman / reply, pembangun DOCX, dan pembungkus error supaya pesan gagal selalu jelas.
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { mediaOf } from '../Media/media.js';
import { card, err } from '../Menu/ui.js';
import { mainPrefix } from '../Core/settings.js';
import { MAX_FILE, safeName, sendDocument, withTemp, runBinary } from '../Tools/filedoc.js';
import S from '../Core/setting.js';

export { MAX_FILE, safeName, sendDocument, withTemp, runBinary };

/** Lingkungan untuk program luar (LibreOffice / poppler). Bot mengatur FONTCONFIG_FILE untuk render stiker (Library/Media/stk-render-svg.js);
 *  kalau diwariskan, LibreOffice hanya melihat font itu dan gagal ("No fonts could be found"). Jadi variabel itu dibuang di sini. */
export const cleanEnv = () => { const e = { ...process.env }; delete e.FONTCONFIG_FILE; delete e.FONTCONFIG_PATH; return e; };

export const MIME = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  txt: 'text/plain', html: 'text/html', zip: 'application/zip',
  jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
};

/** Error yang pesannya aman & jelas ditampilkan ke pengguna. */
export class ConvErr extends Error {}

/* ───────────── deteksi format dari isi file ───────────── */
const NAMES = { pdf: 'PDF', docx: 'DOCX', pptx: 'PPTX', xlsx: 'XLSX', zip: 'ZIP', ole: 'dokumen Office lama (.doc/.ppt/.xls)', png: 'PNG', jpg: 'JPG', gif: 'GIF', webp: 'WEBP', bmp: 'BMP', tiff: 'TIFF', heic: 'HEIC', avif: 'AVIF', html: 'HTML', text: 'teks', unknown: 'format tidak dikenal' };
export const nameOfType = (t) => NAMES[t] || String(t).toUpperCase();
export const IMAGE_TYPES = new Set(['png', 'jpg', 'gif', 'webp', 'bmp', 'tiff', 'heic', 'avif']);

const looksText = (b) => {
  const s = b.subarray(0, 4096);
  if (!s.length) return false;
  if (s.includes(0)) return false;
  try { new TextDecoder('utf-8', { fatal: true }).decode(s.length === b.length ? s : s.subarray(0, s.length - 3)); return true; } catch { return false; }
};

/** Kenali jenis file dari byte awalnya. return 'pdf' | 'docx' | 'pptx' | 'xlsx' | 'zip' | 'ole' | gambar | 'html' | 'text' | 'unknown' */
export async function sniff(buf) {
  if (!buf || !buf.length) return 'unknown';
  const h = buf.subarray(0, 16), a = (s, o = 0) => h.subarray(o, o + s.length).toString('latin1') === s;
  if (a('%PDF') || buf.subarray(0, 1024).toString('latin1').includes('%PDF-')) return 'pdf';
  if (a('\x89PNG')) return 'png';
  if (h[0] === 0xff && h[1] === 0xd8) return 'jpg';
  if (a('GIF8')) return 'gif';
  if (a('RIFF') && a('WEBP', 8)) return 'webp';
  if (a('BM') && buf.length > 26) return 'bmp';
  if ((a('II') && h[2] === 42 && h[3] === 0) || (a('MM') && h[2] === 0 && h[3] === 42)) return 'tiff';
  if (a('ftyp', 4)) { const brand = h.subarray(8, 12).toString('latin1'); if (/^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)/.test(brand)) return 'heic'; if (/^avi[fs]/.test(brand)) return 'avif'; }
  if (h[0] === 0xd0 && h[1] === 0xcf && h[2] === 0x11 && h[3] === 0xe0) return 'ole';
  if (a('PK')) {
    try {
      const z = await JSZip.loadAsync(buf);
      if (z.file('word/document.xml')) return 'docx';
      if (z.file('ppt/presentation.xml')) return 'pptx';
      if (z.file('xl/workbook.xml')) return 'xlsx';
    } catch { return 'unknown'; }
    return 'zip';
  }
  if (looksText(buf)) return /^\s*(<!doctype html|<html|<head|<body)/i.test(buf.subarray(0, 512).toString('utf8')) ? 'html' : 'text';
  return 'unknown';
}

/* ───────────── program pendukung ───────────── */
const realExists = (p) => { try { fs.accessSync(p, fs.constants.X_OK); return fs.statSync(p).isFile(); } catch { return false; } };
/** hooks.exists bisa diganti tes untuk meniru server tanpa LibreOffice / poppler. */
export const hooks = { exists: realExists };
const exists = (p) => hooks.exists(p);
export function findBin(names, extra = []) {
  const dirs = String(process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const n of names) for (const d of dirs) { const p = path.join(d, n); if (exists(p)) return p; }
  for (const p of extra) if (p && exists(p)) return p;
  return null;
}
/** Lokasi LibreOffice (soffice/libreoffice) atau null. Tidak di-cache bila tidak ada, jadi begitu admin memasangnya langsung terbaca. */
let _lo = null;
export function findLibreOffice() {
  if (_lo && exists(_lo)) return _lo;
  _lo = findBin(['libreoffice', 'soffice'], [S.str('sistem.libreOffice'), '/usr/lib/libreoffice/program/soffice', '/opt/libreoffice/program/soffice', '/usr/local/bin/soffice', '/snap/bin/libreoffice']);
  return _lo;
}
export const findPoppler = (bin) => findBin([bin]);

export function needLibreOffice(cmd) {
  if (findLibreOffice()) return null;
  return `.${cmd} butuh LibreOffice, dan LibreOffice TIDAK terpasang di server bot ini, jadi konversi tidak bisa dijalankan. Minta admin server memasangnya (paket libreoffice-writer / libreoffice-impress, atau set LIBREOFFICE_PATH), lalu coba lagi.`;
}
export function needPoppler(cmd, bin) {
  if (findPoppler(bin)) return null;
  return `.${cmd} butuh ${bin} (paket poppler-utils), dan itu TIDAK terpasang di server bot ini. Minta admin server memasang poppler-utils, lalu coba lagi.`;
}

/** Office (docx/pptx) -> PDF lewat LibreOffice. Mengembalikan Buffer PDF. */
export async function officeToPdf(buffer, ext) {
  const lo = findLibreOffice();
  if (!lo) throw new ConvErr('LibreOffice tidak terpasang di server bot ini.');
  return withTemp('mora-lo-', async (d) => {
    const input = path.join(d, `input.${ext}`);
    fs.writeFileSync(input, buffer);
    try {
      await runBinary(lo, [`-env:UserInstallation=file://${path.join(d, 'profile')}`, '--headless', '--norestore', '--convert-to', 'pdf', '--outdir', d, input], { timeout: 150000, env: cleanEnv() });
    } catch (e) {
      if (/batas waktu/.test(e.message)) throw new ConvErr('Konversi terlalu lama (lebih dari 2,5 menit). Coba file yang lebih kecil.');
      throw new ConvErr(`LibreOffice gagal membuka file ini. Pastikan file tidak rusak atau terkunci password. (${String(e.message).split('\n')[0].slice(0, 160)})`);
    }
    const out = path.join(d, 'input.pdf');
    if (!fs.existsSync(out)) throw new ConvErr('LibreOffice tidak menghasilkan PDF. File kemungkinan rusak atau terkunci password.');
    return fs.readFileSync(out);
  });
}

/* ───────────── membaca file dari pesan ───────────── */
const fmtMB = (n) => `${(n / 1048576).toFixed(1)} MB`;
/** Ambil file (kiriman dengan caption command, atau file yang di-reply). null bila tidak ada file. */
export async function pickFile(ctx, kinds = ['document']) {
  let m;
  try { m = await mediaOf(ctx, kinds); } catch (e) { throw new ConvErr(`File tidak bisa diunduh dari WhatsApp (mungkin sudah kedaluwarsa). Kirim ulang filenya. (${String(e.message).slice(0, 100)})`); }
  if (!m) return null;
  if (!m.buffer?.length) throw new ConvErr('File kosong atau gagal diunduh. Kirim ulang filenya.');
  if (m.buffer.length > MAX_FILE) throw new ConvErr(`File terlalu besar (${fmtMB(m.buffer.length)}). Batas ${fmtMB(MAX_FILE)}.`);
  m.fileName = m.node?.fileName || '';
  m.base = safeName(m.fileName.replace(/\.[^./\\]+$/, ''), '') || '';
  return m;
}
export const baseOr = (m, fallback) => (m?.base || fallback);

/** Pastikan isi file bertipe salah satu `types`; kalau tidak, lempar pesan yang menyebut tipe aslinya. */
export async function expectType(m, types, { cmd, want }) {
  const t = await sniff(m.buffer);
  if (types.includes(t)) return t;
  const have = nameOfType(t);
  const hint = t === 'ole' ? ' Format lama (.doc/.ppt) tidak didukung; simpan ulang sebagai .docx / .pptx dulu.' : '';
  throw new ConvErr(`File yang kamu kirim bukan ${want}${t === 'unknown' ? ' (formatnya tidak dikenal atau file rusak)' : ` (terdeteksi: ${have})`}. .${cmd} hanya menerima ${want}.${hint}`);
}

/** Teks sumber: dari argumen / pesan yang di-reply, atau dari file teks yang dikirim. */
export async function textSource(ctx, cmd, { accept = ['text', 'html'], want = 'file teks (.txt / .md)' } = {}) {
  let m = null;
  try { m = await pickFile(ctx, ['document']); } catch (e) { if (!(ctx.text || ctx.quoted?.text)) throw e; }
  if (m) {
    const t = await sniff(m.buffer);
    if (!accept.includes(t)) throw new ConvErr(`File yang kamu kirim bukan ${want}${t === 'unknown' ? '' : ` (terdeteksi: ${nameOfType(t)})`}. .${cmd} menerima teks biasa atau ${want}.`);
    return { text: m.buffer.toString('utf8').replace(/^\uFEFF/, ''), base: m.base, fromFile: true };
  }
  const text = String(ctx.text || ctx.quoted?.text || '').trim();
  return text ? { text, base: '', fromFile: false } : null;
}

/* ───────────── DOCX dari teks ───────────── */
const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
// karakter kontrol (mis. form-feed dari pdftotext) tidak boleh ada di XML, bila lolos Word menganggap file rusak
const xmlClean = (s) => String(s).replace(/[\u0000-\u0008\u000B\u000E-\u001F\uFFFE\uFFFF]/g, '');
/** Teks -> Buffer .docx. Pemisah halaman (\f) menjadi page break. */
export async function docxFromText(text) {
  const z = new JSZip();
  z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  z.folder('_rels').file('.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  const para = (line) => `<w:p><w:r><w:t xml:space="preserve">${xmlEsc(xmlClean(line))}</w:t></w:r></w:p>`;
  const pages = String(text).replace(/\r\n?/g, '\n').split('\f');
  const body = pages.map((pg) => pg.split('\n').map(para).join('')).join('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
  z.folder('word').file('document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
/** Teks polos dari XML Word / PowerPoint. */
export const xmlText = (s) => String(s).replace(/<(?:w|a):tab\b[^>]*\/>/g, '\t').replace(/<(?:w|a):br\b[^>]*\/>/g, '\n').replace(/<\/(?:w|a):p>/g, '\n').replace(/<[^>]+>/g, '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();

/* ───────────── pesan & pembungkus ───────────── */
export const usage = (ctx, cmd, title, lines) => (ctx.noCharge = true, ctx.reply(card(title, [...lines, '', `◈ Cara pakai: kirim filenya dengan caption ${mainPrefix()}${cmd}, atau reply file lalu ketik ${mainPrefix()}${cmd}.`])));

/** Jalankan isi command; ConvErr -> pesan apa adanya, error lain -> pesan umum yang tetap jelas. */
export async function guarded(ctx, cmd, fn) {
  try { return await fn(); } catch (e) {
    if (e instanceof ConvErr) return ctx.reply(err(e.message));
    console.log(`[convert:${cmd}]`, e?.message || e);
    return ctx.reply(err(`.${cmd} gagal: ${String(e?.message || e).split('\n')[0].slice(0, 200)}. Coba file lain atau kirim ulang.`));
  }
}

/* ───────────── gambar ───────────── */
let _sharp = null;
export async function getSharp() {
  if (!_sharp) { try { _sharp = (await import('sharp')).default; } catch { throw new ConvErr('Fitur ini butuh paket sharp. Admin server perlu menjalankan npm install.'); } }
  return _sharp;
}
/**
 * Ubah buffer gambar apa pun menjadi buffer yang bisa dibaca sharp.
 * sharp tidak bisa membaca BMP dan HEIC bawaan, jadi dua format itu didekode di sini
 * (BMP lewat @napi-rs/canvas, HEIC lewat heic-convert). Format lain dikembalikan apa adanya.
 */
export async function decodeImage(buf, type) {
  type = type || await sniff(buf);
  if (type === 'bmp') {
    try {
      const { createCanvas, loadImage } = await import('@napi-rs/canvas');
      const im = await loadImage(buf);
      const c = createCanvas(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0);
      return c.toBuffer('image/png');
    } catch (e) { throw new ConvErr(`File BMP tidak bisa dibaca (rusak atau variasi BMP yang tidak didukung). ${String(e.message).slice(0, 80)}`); }
  }
  if (type === 'heic') {
    // heic-convert dulu: sharp bawaan (tanpa decoder HEVC) bisa lolos membaca header HEIC tapi gagal saat mendekode
    let hc = null;
    try { hc = (await import('heic-convert')).default; } catch { /* belum terpasang */ }
    if (hc) {
      try { return Buffer.from(await hc({ buffer: buf, format: 'PNG' })); } catch (e) { throw new ConvErr(`File HEIC tidak bisa dibaca (rusak atau bukan HEIC/HEIF biasa). ${String(e.message).split('\n')[0].slice(0, 80)}`); }
    }
    const sharp = await getSharp();
    try { await sharp(buf, { failOn: 'none' }).raw().toBuffer(); return buf; } catch {
      throw new ConvErr('Paket heic-convert belum terpasang di server bot, jadi HEIC belum bisa diproses. Admin server perlu menjalankan npm install.');
    }
  }
  return buf;
}
/** Gambar (format apa pun yang didukung) -> Buffer format tujuan. JPEG: latar transparan diisi putih (bukan hitam). */
export async function convertImage(buf, to, { quality = 90 } = {}) {
  const sharp = await getSharp();
  const type = await sniff(buf);
  if (!IMAGE_TYPES.has(type)) throw new ConvErr(`File yang kamu kirim bukan gambar${type === 'unknown' ? ' (formatnya tidak dikenal atau file rusak)' : ` (terdeteksi: ${nameOfType(type)})`}. Kirim gambar PNG, JPG, WEBP, GIF, BMP, TIFF atau HEIC.`);
  const src = await decodeImage(buf, type);
  try {
    let p = sharp(src, { failOn: 'none', animated: false }).rotate();   // GIF / WEBP animasi: frame pertama
    if (to === 'jpg') p = p.flatten({ background: '#ffffff' }).jpeg({ quality, mozjpeg: true });
    else if (to === 'png') p = p.png();
    else if (to === 'webp') p = p.webp({ quality });
    else throw new Error(`format ${to} tidak dikenal`);
    return { buffer: await p.toBuffer(), from: type };
  } catch (e) {
    if (e instanceof ConvErr) throw e;
    throw new ConvErr(`Gambar tidak bisa dibaca atau rusak (${String(e.message).split('\n')[0].slice(0, 100)}).`);
  }
}
