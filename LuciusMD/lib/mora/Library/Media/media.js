/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Ambil media (gambar/audio/dokumen) dari pesan perintah atau dari pesan yang di-reply.
import { downloadMediaMessage, normalizeMessageContent } from '../Core/wa.js';
import { getStored } from '../Log/msgstore.js';

const KINDS = { image: 'imageMessage', audio: 'audioMessage', video: 'videoMessage', document: 'documentMessage', sticker: 'stickerMessage' };

/** return { buffer, mimetype, kind, node } | null  (node = data asli media dari WhatsApp: seconds, fileName, ptt, dst) */
export async function mediaOf(ctx, kinds = ['image']) {
  const own = normalizeMessageContent(ctx.m.message) || {};
  const cands = [];
  if (ctx.quoted?.message) cands.push({ message: ctx.quoted.message, key: { remoteJid: ctx.jid, id: ctx.quoted.id, participant: ctx.quoted.sender } });
  // salinan asli pesan yang di-reply (masih punya kunci media lengkap) sebagai cadangan bila pratinjau kutipan gagal diunduh
  const orig = ctx.quoted?.id ? getStored(ctx.quoted.id) : null;
  if (orig?.message) cands.push({ message: normalizeMessageContent(orig.message) || orig.message, key: orig.key });
  cands.push({ message: own, key: ctx.key });
  let lastErr = null;
  for (const c of cands) {
    for (const kind of kinds) {
      const node = c.message?.[KINDS[kind]];
      if (!node) continue;
      try {
        const buffer = await downloadMediaMessage({ key: c.key, message: c.message }, 'buffer', {});
        if (buffer?.length) return { buffer, mimetype: node.mimetype || '', kind, node };
      } catch (e) { lastErr = e; }
    }
  }
  if (lastErr) throw lastErr;
  return null;
}
