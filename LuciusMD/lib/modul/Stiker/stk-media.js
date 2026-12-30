/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Ambil media untuk fitur stiker dari pesan perintah / pesan yang di-reply: foto, video, gif, stiker, audio, dan AUDIO STICKER (stiker + suara).
import { downloadContentFromMessage, downloadMediaMessage, normalizeMessageContent } from '../Core/wa.js';
import { isAnimatedWebp } from './stk-core.js';
import { getStored } from '../Log/msgstore.js';

const toBuf = async (stream) => { const out = []; for await (const c of stream) out.push(c); return Buffer.concat(out); };
const KIND = { image: 'imageMessage', video: 'videoMessage', audio: 'audioMessage' };
const num = (x) => (x && typeof x === 'object' ? (x.toNumber?.() ?? x.low ?? 0) : Number(x || 0));

/** Stiker (biasa / audio sticker) di dalam isi pesan -> { node, audio } | null */
export function stickerNodeOf(msg) {
  if (!msg) return null;
  if (msg.stickerMessage) return { node: msg.stickerMessage, audio: msg.stickerMessage.audioMessage || null };
  const inner = msg.audioStickerMessage?.message;
  const n = inner?.stickerMessage || normalizeMessageContent(inner)?.stickerMessage;
  return n ? { node: n, audio: n.audioMessage || null } : null;
}

/**
 * Cari media. kinds: ['image','video','sticker','audio']. src: 'any' (pesan sendiri dulu, lalu reply) | 'own' | 'quoted'.
 * return { kind, buffer, mimetype, seconds, animated, audio:{buffer,seconds}|null, from } | null
 */
export async function getMedia(ctx, kinds = ['image', 'video', 'sticker'], { src = 'any' } = {}) {
  const cands = [];
  if (src !== 'quoted') cands.push({ from: 'own', message: normalizeMessageContent(ctx.m.message) || {}, key: ctx.key });
  if (src !== 'own' && ctx.quoted?.message) cands.push({ from: 'quoted', message: ctx.quoted.message, key: { remoteJid: ctx.jid, id: ctx.quoted.id, participant: ctx.quoted.sender } });
  for (const c of cands) {
    if (kinds.includes('sticker')) {
      const st = stickerNodeOf(c.message);
      if (st) {
        const buffer = await toBuf(await downloadContentFromMessage(st.node, 'sticker'));
        // suara audio sticker: pratinjau reply sering kehilangan mediaKey audio -> cadangan: salinan asli di msgstore
        const getAudio = async (a) => (a?.mediaKey ? { buffer: await toBuf(await downloadContentFromMessage(a, 'audio')), seconds: num(a.seconds) } : null);
        let audio = null, audioErr = '';
        try { audio = await getAudio(st.audio); } catch (e) { audioErr = e?.message || String(e); }
        if (!audio && c.from === 'quoted') {
          const full = getStored(c.key?.id)?.message;
          const st2 = full ? stickerNodeOf(normalizeMessageContent(full) || full) : null;
          if (st2?.audio) { try { audio = await getAudio(st2.audio); audioErr = ''; } catch (e) { audioErr = e?.message || String(e); } }
        }
        const audioLost = !audio && !!st.audio;   // stiker ini punya suara tapi gagal diambil -> jangan diam-diam jadi bisu
        if (audioLost) console.log('[STIKER] audio sticker: suara gagal diambil:', audioErr || 'mediaKey audio kosong');
        return { kind: 'sticker', buffer, mimetype: 'image/webp', seconds: 0, animated: !!st.node.isAnimated || isAnimatedWebp(buffer), audio, audioLost, from: c.from };
      }
    }
    for (const k of kinds) {
      const node = c.message[KIND[k]]; if (!node) continue;
      const buffer = await downloadMediaMessage({ key: c.key, message: c.message }, 'buffer', {});
      return { kind: k, buffer, mimetype: node.mimetype || '', seconds: num(node.seconds), animated: k === 'video', audio: null, from: c.from, gif: !!node.gifPlayback };
    }
  }
  return null;
}
