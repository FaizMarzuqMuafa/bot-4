/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .temagc : ganti tema warna / wallpaper chat grup. Alias: tema settema theme
// Sumber: Elysia plugins/group/tema.js (nama asli "tema"), ditulis ulang ke Mora (lib/grouptheme.js).
// Boleh dipakai: admin grup, owner, dan partner. Hanya di grup.

// Fitur ini SATU FILE: kode pendukung (dulu lib/grouptheme.js) sudah digabung di bawah.

import { card, ok, err, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { mediaOf } from '../../Library/Media/media.js';
import { safeFetch } from '../../Library/Core/Jaringan/safefetch.js';
import { FriendlyError, safe } from '../../Library/Core/Jaringan/netutil.js';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import * as baileys from '../../Library/Core/wa.js';

// ─── digabung dari lib/grouptheme.js ───
export const COLOR_PRESETS = {
  pink: 'ff69b4', biru: '1e90ff', ungu: '9b59b6', hitam: '121212', hijau: '2ecc71',
  merah: 'e74c3c', kuning: 'f1c40f', oren: 'e67e22', putih: 'f5f6fa',
  // tambahan (tidak mengubah yang asli Elysia)
  abu: '7f8c8d', coklat: '8d6e63', tosca: '1abc9c', navy: '1b2a49', lavender: 'b497d6',
};
const RESET_WORDS = new Set(['reset', 'hapus', 'clear', 'limpar', 'default', 'bawaan']);

/** Teks pengguna -> { type: 'reset' | 'color' | 'url' | 'none' | 'bad', hex?, label?, url? } */
export function parseThemeInput(text) {
  const q = String(text || '').trim();
  if (!q) return { type: 'none' };
  const low = q.toLowerCase();
  if (RESET_WORDS.has(low)) return { type: 'reset', label: 'Reset ke tema bawaan' };
  if (COLOR_PRESETS[low]) return { type: 'color', hex: COLOR_PRESETS[low], label: `Warna ${low} (#${COLOR_PRESETS[low].toUpperCase()})` };
  const h = q.match(/^#?([0-9a-f]{6})$/i) || q.match(/^#?([0-9a-f]{3})$/i);
  if (h) {
    const hex = h[1].length === 3 ? h[1].split('').map((c) => c + c).join('') : h[1];
    return { type: 'color', hex: hex.toLowerCase(), label: `Warna #${hex.toUpperCase()}` };
  }
  const u = q.match(/^(https?:\/\/\S+)$/i);
  if (u) return { type: 'url', url: u[1], label: 'Wallpaper dari URL' };
  return { type: 'bad' };
}

/** Enkripsi wallpaper (AES-256-CBC + HMAC, kunci diturunkan HKDF "WhatsApp Chat Wallpaper Keys") */
export function encryptChatWallpaper(img) {
  const mediaKey = crypto.randomBytes(32);
  const ex = Buffer.from(crypto.hkdfSync('sha256', mediaKey, Buffer.alloc(32), Buffer.from('WhatsApp Chat Wallpaper Keys'), 112));
  const iv = ex.subarray(0, 16), cipherKey = ex.subarray(16, 48), macKey = ex.subarray(48, 80);
  const c = crypto.createCipheriv('aes-256-cbc', cipherKey, iv);
  const enc = Buffer.concat([c.update(img), c.final()]);
  const mac = crypto.createHmac('sha256', macKey).update(Buffer.concat([iv, enc])).digest().subarray(0, 10);
  const encFile = Buffer.concat([enc, mac]);
  return { encFile, mediaKey, fileSha256: crypto.createHash('sha256').update(img).digest(), fileEncSha256: crypto.createHash('sha256').update(encFile).digest() };
}

async function uploadDirect(sock, encFile, fileEncSha256) {
  const conn = (await sock.refreshMediaConn?.(false).catch(() => null)) || (await sock.refreshMediaConn?.(true).catch(() => null));
  const auth = conn?.auth; if (!auth) return null;
  const hosts = conn.hosts?.length ? conn.hosts : [{ hostname: 'mmg.whatsapp.net' }];
  const token = fileEncSha256.toString('base64url');
  for (const h of hosts) {
    const host = h.hostname || h;
    const url = `https://${host}/mms/chat-wallpaper-image/${encodeURIComponent(token)}?auth=${encodeURIComponent(auth)}&token=${encodeURIComponent(token)}`;
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', Origin: 'https://web.whatsapp.com' }, body: encFile, signal: AbortSignal.timeout(30_000) });
      if (!res.ok) continue;
      const j = await res.json().catch(() => null);
      const directPath = j?.direct_path || j?.directPath;
      if (directPath) return directPath;
    } catch { /* coba host berikutnya */ }
  }
  return null;
}

/** Unggah wallpaper terenkripsi. Cara 1: endpoint khusus chat-wallpaper. Cara 2 (cadangan): waUploadToServer. */
export async function uploadWallpaper(sock, img) {
  const e = encryptChatWallpaper(img);
  const direct = await uploadDirect(sock, e.encFile, e.fileEncSha256);
  if (direct) return { directPath: direct, mediaKey: e.mediaKey, fileEncSha256: e.fileEncSha256, fileSha256: e.fileSha256 };
  if (typeof sock.waUploadToServer !== 'function') throw new Error('Unggah ke server WhatsApp tidak tersedia di versi baileys ini.');
  const tmp = path.join(os.tmpdir(), `wp_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.enc`);
  try {
    fs.writeFileSync(tmp, e.encFile);
    const up = await sock.waUploadToServer(tmp, { fileEncSha256B64: e.fileEncSha256.toString('base64'), mediaType: 'image' });
    if (!up?.directPath) throw new Error('Server CDN tidak mengembalikan directPath');
    return { directPath: up.directPath, mediaKey: e.mediaKey, fileEncSha256: e.fileEncSha256, fileSha256: e.fileSha256 };
  } finally { try { fs.unlinkSync(tmp); } catch { /* sudah hilang */ } }
}

/** Siapkan gambar: ubah ke JPEG, maks 1600 px sisi panjang (ukuran kecil = cepat & lolos batas). Tanpa sharp -> asli (maks 5 MB). */
export async function prepareWallpaper(buf) {
  if (!Buffer.isBuffer(buf) || !buf.length) throw new Error('Gambar kosong / gagal diunduh.');
  let sharp = null; try { sharp = (await import('sharp')).default; } catch { /* tanpa sharp */ }
  if (!sharp) { if (buf.length > 5 * 1024 * 1024) throw new Error('Gambar terlalu besar (maks 5 MB tanpa sharp).'); return buf; }
  try { return await sharp(buf, { failOn: 'none' }).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer(); }
  catch { throw new Error('File itu bukan gambar yang bisa dibaca (pakai JPG, PNG, atau WEBP).'); }
}

const varint = (n) => { const o = []; while (n > 127) { o.push((n & 127) | 128); n = Math.floor(n / 128); } o.push(n); return Buffer.from(o); };

/** ChatThemeSetting -> bytes (pakai proto bawaan fork) */
export function encodeTheme(obj) {
  const T = baileys.proto?.Message?.ChatThemeSetting;
  if (!T?.encode) throw new Error('Fork baileys ini tidak punya proto ChatThemeSetting.');
  return Buffer.from(T.encode(T.create(obj)).finish());
}

/** Bungkus jadi Message{ protocolMessage{ type: CHAT_THEME_SETTING(34), chatThemeSetting(field 30) } } */
export function wrapProtocol(themeBytes) {
  const inner = Buffer.concat([Buffer.from([0x10, 34, 0xf2, 0x01]), varint(themeBytes.length), themeBytes]);
  return Buffer.concat([Buffer.from([0x62]), varint(inner.length), inner]);
}

/** Bentuk objek tema dari hasil parse + (opsional) unggahan */
export function themeObject(parsed, upload) {
  const base = { settingTimestampMs: Date.now() };
  if (parsed.type === 'reset') return { ...base, clearTheme: true };
  if (parsed.type === 'color') {
    const c = (0xff000000 | parseInt(parsed.hex, 16)) >>> 0;
    return { ...base, solidColor: { backgroundLightArgb: c, backgroundDarkArgb: c, isDoodleEnabled: true } };
  }
  return { ...base, customImage: { directPath: upload.directPath, mediaKey: upload.mediaKey, fileEncSha256: upload.fileEncSha256, fileSha256: upload.fileSha256, dimLevel: 0 } };
}

/** Kirim tema ke grup lewat node sender-key (skmsg, mediatype chat_theme) */
export async function sendGroupTheme(sock, meta, obj) {
  const me = sock.authState?.creds?.me || sock.user || {};
  const mode = meta?.addressingMode || 'lid';
  const meId = mode === 'lid' && me.lid ? me.lid : me.id;
  if (!meId) throw new Error('Identitas bot tidak terbaca.');
  if (!sock.signalRepository?.encryptGroupMessage || typeof sock.sendNode !== 'function') throw new Error('Fork baileys ini tidak punya encryptGroupMessage/sendNode.');
  const data = baileys.writeRandomPadMax16(wrapProtocol(encodeTheme(obj)));
  const { ciphertext } = await sock.signalRepository.encryptGroupMessage({ group: meta.id, data, meId });
  await sock.sendNode({
    tag: 'message',
    attrs: { id: baileys.generateMessageIDV2(me.id), to: meta.id, type: 'media', addressing_mode: mode },
    content: [{ tag: 'enc', attrs: { v: '2', type: 'skmsg', mediatype: 'chat_theme' }, content: ciphertext }],
  });
}

// ─── command ───
const MAX_IN = 15 * 1024 * 1024;

export default {
  sec: 'Tampilan', slow: true, cooldown: 5, group: true,
  name: 'temagc', alias: ['tema', 'settema', 'theme'],
  desc: 'Ganti tema warna / wallpaper chat grup (admin, owner, partner)',
  usage: '<#hex | warna | reset> atau reply foto / link foto',
  run: safe(async (ctx) => {
    const p = mainPrefix();
    if (!(ctx.isAdmin || ctx.isOwner || ctx.isPartner)) return ctx.reply(err('Khusus admin grup, owner, atau partner bot yang bisa mengganti tema grup.'));

    const parsed = parseThemeInput(ctx.text);
    const media = await mediaOf(ctx, ['image', 'document']).catch(() => null);
    const hasImg = !!(media?.buffer && (media.kind !== 'document' || /^image\//i.test(media.mimetype)));

    if (parsed.type === 'bad') {
      return ctx.reply(err(`Format tidak dikenali.\n> Pakai kode hex (#ff69b4), nama warna (pink), reply foto / dokumen gambar, link foto, atau ${p}temagc reset.`));
    }
    if (parsed.type === 'none' && !hasImg) {
      return ctx.reply(card('TEMA GRUP', [
        'Ganti warna atau wallpaper chat grup ini.', '',
        '◈ Warna', `◇ ${p}temagc #ff69b4`, `◇ ${p}temagc pink`, `◇ Pilihan : ${Object.keys(COLOR_PRESETS).join(', ')}`, '',
        '◈ Wallpaper', `◇ Kirim / reply foto atau dokumen gambar + ${p}temagc`, `◇ ${p}temagc https://situs.com/foto.jpg`, '',
        '◈ Kembali ke bawaan', `◇ ${p}temagc reset`, '',
        '> Boleh dipakai admin grup, owner, dan partner.',
      ]));
    }

    if (ctx.meta?.restrict && !ctx.isBotAdmin) return ctx.reply(err('Jadikan bot admin grup dulu supaya bisa mengubah tema grup.'));

    // 1) siapkan objek tema
    let label = parsed.label || '', upload = null;
    if (parsed.type === 'color' || parsed.type === 'reset') {
      // warna / reset: tidak butuh gambar, abaikan foto yang menempel
    } else {
      let buf = null;
      if (hasImg) { buf = media.buffer; label = `Wallpaper (${media.kind === 'document' ? 'dokumen' : 'foto'})`; }
      else if (parsed.type === 'url') {
        const r = await safeFetch(parsed.url, { timeout: 25_000, maxBytes: MAX_IN });
        if (r.status < 200 || r.status >= 300) throw new FriendlyError(`Gagal mengambil gambar (HTTP ${r.status}).`);
        if (!/^image\//.test(r.mime)) throw new FriendlyError(`Alamat itu bukan gambar (${r.mime || 'tipe tidak diketahui'}).`);
        buf = r.buffer;
      }
      if (!buf) throw new FriendlyError('Gambar tidak ditemukan.');
      let img;
      try { img = await prepareWallpaper(buf); } catch (e) { throw new FriendlyError(e.message); }
      try { upload = await uploadWallpaper(ctx.sock, img); } catch (e) { throw new FriendlyError(`Gagal mengunggah wallpaper ke server WhatsApp: ${String(e.message).slice(0, 120)}`); }
    }

    // 2) kirim ke grup
    const meta = ctx.meta || await ctx.sock.groupMetadata(ctx.jid).catch(() => null);
    if (!meta) throw new FriendlyError('Gagal mengambil data grup.');
    try { await sendGroupTheme(ctx.sock, { ...meta, id: meta.id || ctx.jid }, themeObject(parsed.type === 'color' || parsed.type === 'reset' ? parsed : { type: 'img' }, upload)); }
    catch (e) { throw new FriendlyError(`Gagal mengirim tema ke grup: ${String(e.message).slice(0, 140)}`); }

    return ctx.reply(card('TEMA GRUP', [
      row('Status', 'Terkirim ✅'), row('Tema', label),
      '', '> Perubahan muncul di chat grup. Kalau belum berubah, tutup-buka WhatsApp atau tunggu beberapa detik.',
    ]));
  }),
};
