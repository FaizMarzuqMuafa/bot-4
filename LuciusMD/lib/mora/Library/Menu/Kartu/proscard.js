/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Media/proscard.js — KARTU PROSES: 1 pesan kartu (foto + judul Mora MD) untuk command lambat. Foto di KIRI (pratinjau link), satu-satunya tata letak.
// (Tata letak foto-KANAN dan perintah .prosespos sudah DIHAPUS di v2.0.53: kutipan pesanan tidak tampil di banyak WhatsApp.)
// foto = Mora/Assets/Proses/proses.* (.setprosesimg / ASSETS_PROSES_FOTO, bawaan i.ibb.co/7Jw5CPWX), kosong/gagal = foto menu.
// v2.0.41: cara kirim disamakan dengan bot Kaguya yang terbukti tampil: extendedTextMessage lewat relayMessage dengan teks diawali link +
// data pratinjau (matchedText / title / description / jpegThumbnail). WhatsApp sendiri menyembunyikan link di bubble pendek dan menaruh foto di kiri.
// Alur: kartu "Memproses..." dikirim -> setelah selesai pesan YANG SAMA di-EDIT jadi hasil / "Berhasil" / "Gagal".
// Tidak ada pesan kedua dan tidak ada react jam pasir. Command diberi react ✅ (berhasil) / ❌ (gagal) oleh handler.js.
import { polos } from '../ui.js';
import * as baileys from '../../Core/wa.js';
import config from '../../Core/config.js';
import fs from 'fs';
import { menuImage, prosesImageFileAsync } from '../../Core/assets.js';
import { settings } from '../../Core/settings.js';
import { statusQuote } from '../fakequote.js';
import { q } from '../ui.js';
import { moraStyle } from '../style.js';
import S from '../../Core/setting.js';

export const CARD_URL = () => `https://${S.str('tampilan.menu.rich.web').replace(/^https?:\/\//, '')}`;
const CARD_TITLE = () => config.botName || 'Mora MD';
const CARD_DESC = () => String(config.brand || 'Mora').split(' · ').pop() || 'Mora';
const BLANK = () => config.menu?.blankLine || '> ⠀';

let thumbCache = null;   // { key, buf } foto kartu (jpeg kecil) — dipakai ulang selama file-nya tidak berubah
let sharp = null;
try { sharp = (await import('sharp')).default; } catch { /* tanpa sharp: foto dipakai apa adanya */ }

/** Lupakan foto kartu yang tersimpan (dipanggil setelah .setprosesimg supaya foto baru langsung dipakai). */
export const resetProsesThumb = () => { thumbCache = null; };

/** Thumbnail pratinjau HARUS kecil (WhatsApp membuang jpegThumbnail yang kebesaran -> kartu tampil tanpa foto). Dikompres bertahap sampai <= ~14 KB. */
async function smallCardThumb(raw) {
  if (!sharp) return raw;
  let out = raw;
  for (const [size, qual] of [[300, 70], [300, 55], [256, 50], [200, 45], [160, 40]]) {
    out = await sharp(raw, { failOn: 'none' }).rotate().resize({ width: size, height: size, fit: 'cover' }).jpeg({ quality: qual, mozjpeg: true }).toBuffer();
    if (out.length <= 14_000) break;
  }
  return out;
}

/** Foto kartu: Mora/Assets/Proses/proses.* (kalau ada) -> cadangan foto menu. Dibuat kotak kecil supaya pas di kartu. */
async function cardThumb() {
  try {
    const f = await prosesImageFileAsync();
    if (f) {
      const st = fs.statSync(f), key = `${f}:${st.mtimeMs}:${st.size}`;
      if (thumbCache?.key === key) return thumbCache.buf;
      const buf = await smallCardThumb(fs.readFileSync(f));
      thumbCache = { key, buf };
      return buf;
    }
    if (thumbCache?.key === 'menu') return thumbCache.buf;
    const img = await menuImage('menu');
    if (img?.thumb) { const buf = await smallCardThumb(img.thumb); thumbCache = { key: 'menu', buf }; return buf; }
    console.log('[PROSCARD] foto kartu proses tidak ada (cek ASSETS_PROSES_FOTO / .cekmedia), kartu tampil tanpa foto');
  } catch (e) { console.log('[PROSCARD] foto kartu gagal disiapkan:', e?.message || e); }
  return null;
}

/**
 * Pesan kartu: tata letak pratinjau link (teks diawali link + matchedText/title/description/jpegThumbnail): foto di KIRI, mengutip command pengguna.
 * Cara kirim sama dengan bot Kaguya: extendedTextMessage lewat relayMessage.
 */
export function buildCard(text, { quoted, mentions, thumb, plain } = {}) {
  const ctx = {};
  if (mentions?.length) ctx.mentionedJid = mentions;
  if (quoted?.key && quoted.message) {
    ctx.stanzaId = quoted.key.id;
    ctx.participant = quoted.key.participant || quoted.key.remoteJid;
    ctx.quotedMessage = quoted.message;
  }
  return {
    extendedTextMessage: {
      text: `${CARD_URL()}\n\n${plain ? polos(moraStyle(text)) : moraStyle(text)}`,
      matchedText: CARD_URL(),
      description: CARD_DESC(),
      title: CARD_TITLE(),
      previewType: 0,
      ...(Buffer.isBuffer(thumb) ? { jpegThumbnail: thumb } : {}),
      inviteLinkGroupTypeV2: 0,
      ...(Object.keys(ctx).length ? { contextInfo: ctx } : {}),
    },
  };
}

/** Kalimat bawaan */
export const prosesText = (p, name) => q([`⏳ Memproses ${p}${name}, mohon tunggu...`]);
export const suksesText = (p, name) => q([`✦ ✅ Berhasil — ${p}${name} selesai.`]);
export const gagalText = (p, name) => q([`✧ ❌ Gagal — terjadi kesalahan di ${p}${name}.`]);
/** Balasan sukses (hasil command) diberi kalimat "Berhasil" di atasnya */
export const suksesHasil = (t) => `${q(['✦ ✅ Berhasil'])}\n${BLANK()}\n${t}`;
/** Balasan peringatan/gagal dari command: "✧ ⚠️ pesan" -> "✧ ❌ Gagal: pesan"; bentuk lain (kartu bantuan) diberi kalimat Gagal di atasnya */
export const gagalHasil = (t) => (/^> ✧ ⚠️/.test(t) ? String(t).replace(/^> ✧ ⚠️\s*/, '> ✧ ❌ Gagal: ') : `${q(['✧ ❌ Gagal'])}\n${BLANK()}\n${t}`);

/**
 * Kirim kartu "Memproses...". return handle { key, edit(text) } atau null bila tidak bisa (sock tanpa relayMessage / gagal kirim).
 * edit(text) mengubah kartu yang sama; return true bila berhasil.
 */
export async function startCard(ctx, text) {
  const { sock, jid, m } = ctx;
  if (typeof sock.relayMessage !== 'function') return null;
  if (String(jid).endsWith('@newsletter') || jid === 'status@broadcast') return null;
  try {
    const thumb = await cardThumb();
    // kartu proses mengutip "WhatsApp • Status" (bila .statusreply on) dan TIDAK men-tag siapa pun; tag hidden baru ada di hasilnya
    const quoted = settings.statusReply !== false && !ctx.polos ? statusQuote(sock, ctx.quoteThumb) : (m?.key && m.message ? { key: m.key, message: m.message } : undefined);
    const id = baileys.generateMessageIDV2?.(sock.user?.id) || baileys.generateMessageID();
    await sock.relayMessage(jid, buildCard(text, { quoted, thumb, plain: ctx.polos }), { messageId: id });
    const key = { remoteJid: jid, fromMe: true, id };
    return {
      key,
      async edit(newText, { mentions, thumb: foto } = {}) {
        try {
          const edited = buildCard(newText, { quoted, mentions, thumb: foto || thumb, plain: ctx.polos });
          await sock.relayMessage(jid, { protocolMessage: { key, type: 14, editedMessage: edited, timestampMs: Date.now() } }, { additionalAttributes: { edit: '1' } });
          return true;
        } catch (e) { console.log('[PROSCARD] edit gagal:', e?.message || e); return false; }
      },
    };
  } catch (e) { console.log('[PROSCARD] kartu gagal dikirim:', e?.message || e); return null; }
}
