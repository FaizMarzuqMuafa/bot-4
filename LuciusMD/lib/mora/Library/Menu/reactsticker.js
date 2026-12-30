/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Status perintah (⏳ / ✅ / ❌) berupa STIKER yang menempel di pesan, caranya sama dengan Sticker React (Library/Media/stk-react.js).
// Fotonya dari REACT_PROSES / REACT_BERHASIL / REACT_GAGAL (Setting/ (aset)) atau file Mora/Assets/React/*.
// Foto belum ada atau stiker gagal dikirim -> TIDAK ada react emoji (kecuali tampilan.react.emojiCadangan = true).
import fs from 'fs';
import crypto from 'crypto';
import config from '../Core/config.js';
import { reactImageFile } from '../Core/assets.js';
import { markSent } from '../Log/sent.js';
import { imageToWebp, isWebp, isAnimatedWebp } from '../Stiker/stk-core.js';

const KIND = { '⏳': 'proses', '🕐': 'proses', '✅': 'berhasil', '❌': 'gagal' };
const ANNOTATION = 11;   // associationType: sticker annotation
export const _deps = {};   // untuk tes: { prepare }
export const reactReady = (kind) => !!reactImageFile(kind);

const cache = new Map();   // file+mtime -> { msg, anim, at }  (unggah sekali, dipakai ulang 1 jam)
const state = new Map();   // id pesan perintah -> { kind, sent, chain }

async function defaultPrepare(sock, buffer) {
  const B = await import('../Core/wa.js');
  if (typeof B.prepareWAMessageMedia !== 'function' || !sock.waUploadToServer) throw new Error('upload media tidak didukung');
  const m = await B.prepareWAMessageMedia({ sticker: buffer }, { upload: sock.waUploadToServer });
  if (!m?.stickerMessage) throw new Error('upload stiker gagal');
  return m.stickerMessage;
}

async function stickerOf(sock, file) {
  const k = `${file}:${fs.statSync(file).mtimeMs}`;
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < 3600_000) return hit;
  const raw = fs.readFileSync(file);
  const buf = isWebp(raw) && isAnimatedWebp(raw) ? raw : await imageToWebp(raw, { mode: 'contain' });
  const out = { msg: await (_deps.prepare || defaultPrepare)(sock, buf), anim: isAnimatedWebp(buf), at: Date.now() };
  cache.set(k, out);
  return out;
}

async function attach(sock, chat, key, file) {
  const s = await stickerOf(sock, file);
  const participant = chat.endsWith('@g.us') ? (key.participant || (key.fromMe ? sock.user?.id : undefined)) : undefined;
  const messageId = `3EB0${crypto.randomBytes(9).toString('hex').toUpperCase()}`;
  markSent(messageId);
  await sock.relayMessage(chat, {
    messageContextInfo: { messageAssociation: { associationType: ANNOTATION, parentMessageKey: { ...key, ...(participant ? { participant } : {}) } } },
    stickerMessage: { ...s.msg, height: 512, width: 512, isAnimated: s.anim, contextInfo: { stanzaId: key.id, participant }, stickerSentTs: Date.now(), isAvatar: false, isAiSticker: false, isLottie: false, premium: 0 },
  }, { messageId });
  return messageId;
}

/** Pengganti react emoji status. Urutan per pesan dijaga: stiker proses selalu terkirim dulu, baru diganti hasilnya. */
export function reactStatus(sock, chat, key, emoji) {
  const kind = KIND[emoji];
  // status (⏳ 🕐 ✅ ❌) = stiker saja; react emoji hanya bila tampilan.react.emojiCadangan = true. Emoji lain (mis. 👋) tetap react biasa.
  const emojiReact = () => (kind && config.react?.emojiCadangan !== true ? Promise.resolve() : sock.sendMessage(chat, { react: { text: emoji, key } }).catch(() => {}));
  const file = kind && key?.id && sock.relayMessage ? reactImageFile(kind) : null;
  const id = `${chat}:${key?.id}`;
  const prev = state.get(id);
  if (!file && !prev) return emojiReact();
  const st = prev || { kind: '', sent: '', chain: Promise.resolve() };
  if (st.kind === kind) return st.chain;   // status sama (mis. command dan handler sama-sama ✅): cukup sekali
  st.kind = kind;
  state.set(id, st);
  if (state.size > 500) state.delete(state.keys().next().value);
  st.chain = st.chain.then(async () => {
    const old = st.sent;
    st.sent = '';
    if (file) {
      try { st.sent = await attach(sock, chat, key, file); } catch (e) { console.log(`[REACT] stiker ${kind} gagal:`, e?.message || e); await emojiReact(); }
    } else await emojiReact();
    if (old && config.react?.hapusProses !== false) await sock.sendMessage(chat, { delete: { remoteJid: chat, fromMe: true, id: old } }).catch(() => {});
  }).catch(() => {});
  return st.chain;
}
