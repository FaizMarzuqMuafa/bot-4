/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Label "Diteruskan dari saluran" untuk SEMUA media yang dikirim bot (foto, video, audio, dokumen, stiker, album, kartu bermedia).
// Diatur lewat .setsaluran (owner). Teks biasa tidak diberi label.
import { settings } from './settings.js';
import config from './config.js';
import { AsyncLocalStorage } from 'node:async_hooks';

// Jalankan fn tanpa label saluran (dipakai audio menu & allmenu): semua kiriman di dalam fn dikirim biasa.
const bare = new AsyncLocalStorage();
export const withoutSaluran = (fn) => bare.run(true, fn);

// AUDIO sengaja tidak ada di sini: audio/MP3 dikirim langsung (tanpa label "Diteruskan dari saluran").
const MEDIA = ['image', 'video', 'document', 'sticker'];
const NODES = ['imageMessage', 'videoMessage', 'documentMessage', 'stickerMessage', 'albumMessage'];
const WRAPPERS = ['viewOnceMessage', 'viewOnceMessageV2', 'ephemeralMessage', 'documentWithCaptionMessage', 'associatedChildMessage'];

export function saluranInfo() {
  if (bare.getStore()) return null;
  const ch = settings.aduSaluran?.jid ? settings.aduSaluran : config.saluran?.channel;
  if (!ch?.jid?.endsWith('@newsletter')) return null;
  return { isForwarded: true, forwardingScore: 1, forwardedNewsletterMessageInfo: { newsletterJid: ch.jid, newsletterName: ch.name || config.botName || 'Lucius MD', serverMessageId: 100 } };
}
/** Link tombol "Saluran Resmi": .setsaluran2 menimpa config.saluran.link; 'off' = tombol disembunyikan. */
export const linkSaluran = () => (settings.saluranLink === 'off' ? '' : settings.saluranLink || config.saluran?.link || '');

const skip = (jid) => String(jid) === 'status@broadcast' || String(jid).endsWith('@newsletter');

/** Isi untuk sock.sendMessage. */
export function tagContent(content, info) {
  if (!info || !content || typeof content !== 'object') return content;
  const add = (c) => ({ ...c, contextInfo: { ...c.contextInfo, ...info, ...(c.mentions?.length ? { mentionedJid: c.mentions } : {}) } });
  if (Array.isArray(content.album)) return { ...content, album: content.album.map(add) };
  return MEDIA.some((k) => content[k]) ? add(content) : content;
}

/** Pesan mentah untuk sock.relayMessage (diubah di tempat). */
export function tagMessage(message, info) {
  if (!info || !message) return message;
  for (const w of WRAPPERS) if (message[w]?.message) tagMessage(message[w].message, info);
  const nodes = NODES.map((k) => message[k]);
  if (message.interactiveMessage?.header?.hasMediaAttachment) nodes.push(message.interactiveMessage);
  for (const n of nodes) if (n) n.contextInfo = { ...n.contextInfo, ...info };
  return message;
}

export function installSaluran(sock) {
  const send = sock.sendMessage.bind(sock), relay = sock.relayMessage.bind(sock);
  sock.sendMessage = (jid, content, ...rest) => send(jid, skip(jid) ? content : tagContent(content, saluranInfo()), ...rest);
  sock.relayMessage = (jid, message, ...rest) => relay(jid, skip(jid) ? message : tagMessage(message, saluranInfo()), ...rest);
  return sock;
}
