/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */

// Library/Core/album.js — kirim banyak foto / video sebagai SATU album WhatsApp asli (tidak bergantung pada fitur khusus library).
// Cara kerja (sama seperti WhatsApp resmi):
//   1. semua media diunggah dulu (yang gagal dibuang, jadi jumlah album selalu pas),
//   2. satu pesan induk `albumMessage` (expectedImageCount / expectedVideoCount),
//   3. tiap media dikirim berurutan dengan messageAssociation -> pesan induk, sehingga WhatsApp menggabungkannya jadi 1 album.
// Batas WhatsApp 30 item per album; lebihnya otomatis jadi album berikutnya.
import crypto from 'crypto';
import { markSent } from '../Log/sent.js';

export const MAX_ALBUM = 30;
const GAP_MS = 350;      // jeda antar item supaya urutannya tidak tertukar
const UPLOAD_PAR = 3;    // unggah paralel
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const isVideo = (it) => !!(it && typeof it === 'object' && !Buffer.isBuffer(it) && (it.video || it.type === 'video'));
/** item boleh berupa Buffer (foto), atau { image|video: Buffer|{url}, caption } */
function toContent(it, caption) {
  if (Buffer.isBuffer(it)) return { image: it, ...(caption ? { caption } : {}) };
  if (isVideo(it)) return { video: it.video, ...(caption || it.caption ? { caption: caption || it.caption } : {}), ...(it.mimetype ? { mimetype: it.mimetype } : {}) };
  return { image: it.image, ...(caption || it.caption ? { caption: caption || it.caption } : {}) };
}

async function pmap(list, par, fn) {
  const out = new Array(list.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(par, list.length) }, async () => {
    while (next < list.length) { const i = next++; try { out[i] = await fn(list[i], i); } catch (e) { console.log('[ALBUM] item', i + 1, 'gagal:', e?.message || e); out[i] = null; } }
  }));
  return out;
}

/**
 * @param sock    soket Baileys
 * @param jid     tujuan
 * @param items   array Buffer / { image|video, caption }
 * @param opts    { caption, quoted } caption hanya dipasang di item pertama
 * @returns jumlah item yang terkirim
 */
export async function sendAlbum(sock, jid, items, { caption = '', quoted } = {}) {
  const list = (items || []).filter(Boolean);
  if (!list.length) return 0;
  const B = await import('./wa.js');
  const userJid = sock.user?.id;
  let sent = 0;
  for (let at = 0; at < list.length; at += MAX_ALBUM) {
    const part = list.slice(at, at + MAX_ALBUM);
    const first = at === 0;
    // 1) unggah semua dulu
    const built = (await pmap(part, UPLOAD_PAR, (it, i) =>
      B.generateWAMessage(jid, toContent(it, first && i === 0 ? caption : ''), { userJid, upload: sock.waUploadToServer }))).filter(Boolean);
    if (!built.length) continue;
    // 2) cuma 1 item: kirim biasa (album minimal 2)
    if (built.length === 1) {
      await sock.relayMessage(jid, built[0].message, { messageId: built[0].key.id }); markSent(built[0].key.id);
      sent += 1; continue;
    }
    // 3) pesan induk album + hitungan yang PAS
    const videos = built.filter((m) => m.message?.videoMessage).length;
    const parent = B.generateWAMessageFromContent(jid, { albumMessage: { expectedImageCount: built.length - videos, expectedVideoCount: videos } }, { userJid, ...(first && quoted ? { quoted } : {}) });
    await sock.relayMessage(jid, parent.message, { messageId: parent.key.id }); markSent(parent.key.id);
    // 4) anak-anaknya, berurutan, menempel ke induk
    for (const msg of built) {
      msg.message.messageContextInfo = {
        messageSecret: crypto.randomBytes(32),
        messageAssociation: { associationType: 1, parentMessageKey: parent.key },   // 1 = MEDIA_ALBUM
      };
      try { await sock.relayMessage(jid, msg.message, { messageId: msg.key.id }); markSent(msg.key.id); sent += 1; } catch (e) { console.log('[ALBUM] kirim item gagal:', e?.message || e); }
      await sleep(GAP_MS);
    }
  }
  return sent;
}
