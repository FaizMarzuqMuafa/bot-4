/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// AI Rich NATIVE (satu-satunya mode: legacy). Hanya `submessages` (teks = 2, tabel = 4, kode = 5) tanpa unifiedResponse:
// tabel tampil sebagai kartu "Tabel N baris" yang bisa diketuk & digeser, kode jadi kartu "Lihat kode". Terbukti tampil di WhatsApp.
import { tokenizeCode, markdownToBlocks } from '../../Core/wa.js';
import { markSent } from '../../Log/sent.js';
import { CAPABILITIES, BOT_JID, newId, buildSelfEdit } from './richhtml.js';

const cell = (c) => String(c ?? '').replace(/\n/g, ' ');
// sel tabel = teks polos (tanpa **tebal** / `kode` / tautan markdown)
const plainCell = (c) => cell(c).replace(/\*\*|__|`/g, '').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1 ($2)').trim() || '–';
const blank = (c) => { const t = String(c ?? '').trim(); return !t || /^[-–—]+$/.test(t); };

/** Baris tabel; kolom yang seluruhnya kosong / "-" (sisa jawaban AI yang rusak) dibuang, jumlah kolom disamakan. */
function tableRows(b) {
  const all = [b.headers || [], ...(b.rows || [])].filter((r) => r.length);
  const n = Math.max(0, ...all.map((r) => r.length));
  let keep = Array.from({ length: n }, (_, i) => i).filter((i) => all.some((r) => !blank(r[i])));
  if (!keep.length) keep = Array.from({ length: n }, (_, i) => i);
  const fix = (r) => keep.map((i) => plainCell(r[i]));
  const rows = [];
  if (b.headers?.length) rows.push({ items: fix(b.headers), is_header: true });
  for (const r of b.rows || []) rows.push({ items: fix(r), is_header: false });
  return rows;
}
function toSub(b) {
  if (b.type === 'table') return { messageType: 4, tableMetadata: { title: b.title || '', rows: tableRows(b).map((r) => ({ items: r.items, isHeading: r.is_header })) } };
  if (b.type === 'code') return { messageType: 5, codeMetadata: { codeLanguage: b.language || '', codeBlocks: tokenizeCode(b.code) } };
  return { messageType: 2, messageText: b.text };
}

/** Amplop AI Rich (bot-forwarded). */
export function wrapAiRich(rich) {
  return {
    messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2, botMetadata: { capabilityMetadata: { capabilities: CAPABILITIES } } },
    botForwardedMessage: { message: { richResponseMessage: {
      messageType: 1,
      ...rich,
      contextInfo: { forwardingScore: 1, isForwarded: true, forwardedAiBotMessageInfo: { botJid: BOT_JID }, forwardOrigin: 4 },
    } } },
  };
}

export function buildAiRich(md) {
  const blocks = (Array.isArray(md) ? md : markdownToBlocks(String(md))).filter((b) => b && (b.type !== 'text' || String(b.text || '').trim()));
  if (!blocks.length) throw new Error('isi rich kosong');
  return wrapAiRich({ submessages: blocks.map(toSub) });
}

/** Relay payload AI Rich + tanda terkirim + edit-diri-sendiri (agar klien menampilkannya). */
export async function relayAiRich(sock, jid, payload) {
  const id = newId(sock);
  await sock.relayMessage(jid, payload, { messageId: id });
  markSent(id);
  const t = setTimeout(() => { sock.relayMessage(jid, buildSelfEdit(jid, id, payload), { messageId: newId(sock) }).catch(() => {}); }, 250);
  t.unref?.();
  return { key: { remoteJid: jid, fromMe: true, id }, message: payload };
}

/** Kirim AI Rich native. Throw bila relay gagal (pemanggil jatuh ke teks biasa). */
export const sendAiRich = (sock, jid, md) => relayAiRich(sock, jid, buildAiRich(md));

export const CONTOH_TES = [
  '**Harga Kripto**', '',
  '| Aset Koin | Harga (IDR) | Trend (30m) |', '| --- | --- | --- |',
  '| BTC (Bitcoin) | Rp 948.775.951 | +73.39% |', '| ETH (Ethereum) | Rp 37.968.003 | -6.19% |',
  '| BNB (Binance Coin) | Rp 7.571.999 | +5.68% |', '| SOL (Solana) | Rp 2.048.539 | -8.62% |',
  '| XRP (Ripple) | Rp 19.699 | +10.39% |', '', 
  '```js', "const halo = (nama) => console.log('Halo ' + nama); // contoh kode", 'halo("Mora");', '```',
].join('\n');
