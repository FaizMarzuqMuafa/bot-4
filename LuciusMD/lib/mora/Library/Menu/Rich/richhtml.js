/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Rich HTML: mini-app HTML (kalkulator, kuis, papan skor, ...) di dalam gelembung chat — dipelajari dari Mora lama, SIAP DIPAKAI nanti.
// Catatan dari Mora: halaman statis (tanpa fetch/localStorage), JS lama (var/function), tinggi tetap ±720px, data bot
// disematkan ke HTML lewat json() di bawah, teks user lewat esc(). Selalu siapkan cadangan teks kalau gagal.
//   import { sendRichHtml, esc, json } from './richhtml.js';
//   await sendRichHtml(ctx.sock, ctx.jid, '<div>...</div>', { title: 'Judul' });
import crypto from 'crypto';
import { markSent } from '../../Log/sent.js';
import * as baileys from '../../Core/wa.js';

export const PRIMITIVES = { foa: 'FOAHtmlPrimitiveDemoDONOTUSE', genai: 'GenAIaeacdsnwHtmlPrimitive' };
export const MENU_H = 600;
/** Kemampuan klien yang diumumkan bersama pesan rich (urutan sama dengan Rimuru yang tampil di semua device). */
export const CAPABILITIES = [34, 58, 29, 1, 67, 60, 55, 8];
export const BOT_JID = '867051314767696@bot';
/** Pesan \"edit diri sendiri\": setelah terkirim, klien menganggap kartu sudah terunduh penuh. */
export const buildSelfEdit = (jid, id, message) => ({ botForwardedMessage: { message: { protocolMessage: { key: { remoteJid: jid, fromMe: true, id }, type: 14, editedMessage: message } } } });
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** JSON aman disisipkan ke dalam <script> */
export const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

/** JSON dengan SEMUA karakter non-ASCII di-escape (\\uXXXX). Wajib untuk data rich: parser klien WhatsApp di sebagian device gagal membaca emoji / simbol mentah. */
export const stringifyEscaped = (o) => JSON.stringify(o).replace(/[\u007f-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const hex = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
export const respId = () => `${hex(8)}-${hex(4)}-4${hex(3)}-a${hex(3)}-${hex(12)}`;
/** ID pesan gaya WhatsApp (3EB0...). */
export const newId = (sock) => {
  try {
    if (typeof baileys.generateMessageIDV2 === 'function') return baileys.generateMessageIDV2(sock?.user?.id);
    if (typeof baileys.generateMessageID === 'function') return baileys.generateMessageID();
  } catch { /* pakai cadangan */ }
  return `3EB0${crypto.randomBytes(14).toString('hex').toUpperCase()}`;
};

/** Watermark di paling bawah SEMUA kartu rich. */
export const WATERMARK = '<div style="text-align:center;padding:5px 0 2px;font:700 11px system-ui,sans-serif;letter-spacing:1px;color:#9a86c9">ZammsDev</div>';

export function buildRichContent(html, { type = 'foa', title = '', fallback = '' } = {}) {
  const t = PRIMITIVES[type] ? type : 'foa';
  const unified = { response_id: respId(), sections: [
    { view_model: { primitive: { __typename: PRIMITIVES[t], payload: `${html}${WATERMARK}`, trusted_sources: [] }, __typename: 'GenAISingleLayoutViewModel' } },
  ] };
  return {
    messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2, botMetadata: { capabilityMetadata: { capabilities: CAPABILITIES } } },
    botForwardedMessage: { message: { richResponseMessage: {
      messageType: 1,
      submessages: fallback ? [{ messageType: 2, messageText: String(fallback).slice(0, 3000) }] : title ? [{ messageType: 2, messageText: String(title).slice(0, 120) }] : [],
      unifiedResponse: { data: Buffer.from(stringifyEscaped(unified)).toString('base64') },
      contextInfo: { forwardingScore: 1, isForwarded: true, forwardedAiBotMessageInfo: { botJid: BOT_JID }, forwardOrigin: 4 },
    } } },
  };
}

/** Kirim kartu rich dengan submessage teks sebagai cadangan untuk klien yang tidak merender HTML. */
export async function sendRichHtml(sock, jid, html, opts = {}) {
  const payload = buildRichContent(html, opts);
  const id = newId(sock);
  await sock.relayMessage(jid, payload, { messageId: id });
  markSent(id);
  const t = setTimeout(() => {
    sock.relayMessage(jid, buildSelfEdit(jid, id, payload), { messageId: newId(sock) }).catch(() => {});
  }, 250);
  t.unref?.();
  return { key: { remoteJid: jid, fromMe: true, id }, message: payload };
}
