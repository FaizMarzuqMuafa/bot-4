/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Pesan sekali-lihat (view once). Media-nya cepat hilang dari server WhatsApp, jadi byte-nya LANGSUNG diunduh begitu pesan masuk
// dan disimpan sementara di memori. .rvo (reply) dan buka-otomatis (.antiviewonce on / .rvo on) memakai byte itu, bukan mengunduh ulang.
import pino from 'pino';
import { gd, gsave } from '../Grup/gdata.js';
import { db, save } from '../Core/database.js';
import { hooks } from './dl.js';
import { markSent } from '../Log/sent.js';
import { userPart } from '../Core/identity.js';
import { q } from '../Menu/ui.js';
import { normalizeMessageContent } from '../Core/wa.js';
import config from '../Core/config.js';
import { getStored } from '../Log/msgstore.js';
import { getMeta } from '../Grup/group.js';
import { digitsOf } from '../Core/identity.js';

const logger = pino({ level: 'silent' });
const MEDIA = /^(image|video|audio)Message$/;
const WRAP = ['viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension', 'ephemeralMessage', 'documentWithCaptionMessage', 'deviceSentMessage', 'editedMessage'];

/** Cari media sekali-lihat di pesan mentah: pembungkus viewOnce* (juga di dalam ephemeral/deviceSent) atau media bertanda viewOnce:true. */
export function findViewOnce(raw, depth = 0, wrapped = false) {
  if (!raw || typeof raw !== 'object' || depth > 6) return null;
  for (const k of Object.keys(raw)) if (MEDIA.test(k) && raw[k] && (raw[k].viewOnce === true || wrapped)) return { inner: raw, type: k, node: raw[k] };
  for (const w of WRAP) {
    const child = raw[w]?.message;
    if (child) { const hit = findViewOnce(child, depth + 1, wrapped || /^viewOnce/.test(w)); if (hit) return hit; }
  }
  return null;
}

const cache = new Map();   // `${jid}:${id}` -> { key, msg, inner, type, node, who, at, buffer, ready, error }
const MAX_CACHE = 400, MAX_BYTES = 40 * 1024 * 1024, MAX_TOTAL = 200 * 1024 * 1024;
let totalBytes = 0;
const stats = { seen: 0, ok: 0, fail: 0, last: 0, lastError: '', chats: new Map() };

function dropOldest() {
  const k = cache.keys().next().value; const r = cache.get(k);
  if (r?.buffer) totalBytes -= r.buffer.length; cache.delete(k);
}

/** Unduh dengan dua metode: (1) downloadContentFromMessage (stream), (2) downloadMediaMessage + reuploadRequest. Melempar error gabungan bila keduanya gagal. */
export async function downloadMediaBuffer(node, type, sock) {
  const kind = String(type).replace(/Message$/, '');       // imageMessage -> image
  const errs = [];
  try {
    const stream = await hooks.stream(node, kind, {});
    const chunks = []; for await (const c of stream) chunks.push(c);
    const buf = Buffer.concat(chunks); if (buf.length) return buf;
    errs.push('stream: media kosong');
  } catch (e) { errs.push(`stream: ${e?.message || e}`); }
  try {
    const buf = await hooks.download({ message: { [`${kind}Message`]: node } }, 'buffer', {}, { logger, reuploadRequest: sock?.updateMediaMessage });
    if (Buffer.isBuffer(buf) && buf.length) return buf;
    errs.push('downloadMediaMessage: media kosong');
  } catch (e) { errs.push(`downloadMediaMessage: ${e?.message || e}`); }
  throw new Error(errs.join(' | '));
}

async function fetchBytes(sock, rec) {
  const { inner, type, key } = rec;
  const fake = { key: { remoteJid: key.remoteJid, id: key.id, participant: key.participant, fromMe: !!key.fromMe }, message: { [type]: inner[type] } };
  const opts = { logger, reuploadRequest: sock?.updateMediaMessage };
  const errs = [];
  try { return await downloadMediaBuffer(inner[type], type, sock); } catch (e) { errs.push(e?.message || String(e)); }      // dua metode di atas dulu
  for (const [name, target] of [['pesan asli', rec.msg], ['rekonstruksi', fake]]) {   // lalu pesan asli (dengan pembungkus), terakhir bentuk rekonstruksi
    if (!target) continue;
    try { const buf = await hooks.download(target, 'buffer', {}, opts); if (buf?.length) return buf; errs.push(`${name}: media kosong`); } catch (e) { errs.push(`${name}: ${e?.message || e}`); }
  }
  throw new Error(errs.join(' | '));
}

/**
 * Bongkar pembungkus protobuf secara rekursif (ephemeral -> documentWithCaption -> viewOnce / V2 / V2Extension -> media)
 * sampai image/video/audio ditemukan. return { content, type: 'image'|'video'|'audio'|null, node, isViewOnce }
 */
export function unwrapViewOnce(raw) {
  let cur = raw; let isViewOnce = false;
  for (let i = 0; i < 8 && cur; i++) {
    let next = null;
    for (const w of ['viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension']) if (cur[w]?.message) { isViewOnce = true; next = cur[w].message; break; }
    if (!next) for (const w of ['ephemeralMessage', 'documentWithCaptionMessage', 'deviceSentMessage', 'editedMessage']) if (cur[w]?.message) { next = cur[w].message; break; }
    if (!next) { const n = normalizeMessageContent(cur); if (n && n !== cur) next = n; }
    if (!next) break;
    cur = next;
  }
  const type = ['image', 'video', 'audio'].find((t) => cur?.[`${t}Message`]) || null;
  const node = type ? cur[`${type}Message`] : null;
  if (node?.viewOnce === true) isViewOnce = true;
  return { content: cur, type, node, isViewOnce };
}

/** Simpan + langsung unduh bila pesan ini sekali-lihat. return rekaman | null */
export function cacheViewOnce(m, sock) {
  const hit = findViewOnce(m.message); if (!hit) return null;
  const jid = m.key.remoteJid; const id = `${jid}:${m.key.id}`;
  if (cache.has(id)) return cache.get(id);
  stats.seen++; stats.last = Date.now(); stats.chats.set(jid, (stats.chats.get(jid) || 0) + 1);
  const rec = { key: m.key, msg: m, inner: hit.inner, type: hit.type, node: hit.node, who: m.key.participant || m.key.participantAlt || m.key.remoteJid, at: Date.now(), buffer: null, error: null };
  const size = Number(hit.node?.fileLength?.low ?? hit.node?.fileLength ?? 0);
  rec.ready = size > MAX_BYTES ? Promise.resolve(null) : fetchBytes(sock, rec).then((buf) => {
    if (buf.length <= MAX_BYTES) { rec.buffer = buf; totalBytes += buf.length; stats.ok++; while (totalBytes > MAX_TOTAL && cache.size > 1) dropOldest(); }
    return rec.buffer;
  }).catch((e) => { rec.error = e; stats.fail++; stats.lastError = String(e?.message || e).slice(0, 120); console.log(`[VIEWONCE] gagal mengunduh saat masuk (${jid}, ${hit.type}):`, e?.message || e); return null; });
  cache.set(id, rec);
  while (cache.size > MAX_CACHE) dropOldest();
  return rec;
}

/** id persis di chat itu, lalu id yang sama di chat mana pun (jid bisa beda format LID/nomor) */
export function cachedViewOnce(jid, id) {
  if (!id) return null;
  const hit = cache.get(`${jid}:${id}`); if (hit) return hit;
  for (const [k, v] of cache) if (k.endsWith(`:${id}`)) return v;
  return null;
}
export function lastViewOnce(jid, maxAge = 10 * 60_000) {
  let best = null;
  for (const [k, v] of cache) if (k.startsWith(`${jid}:`) && Date.now() - v.at <= maxAge && (!best || v.at > best.at)) best = v;
  return best;
}
export const viewOnceStats = (jid) => ({ ...stats, here: stats.chats.get(jid) || 0, cached: cache.size });

/* ---------- buka otomatis: grup = .antiviewonce on, chat pribadi = .rvo on ---------- */
const store = () => db('proteksi/rvo', { chats: {} });
export const rvoEnabled = (jid) => (jid.endsWith('@g.us') ? !!gd(jid).prot?.antiviewonce?.on : !!store().chats[jid]);
export function setRvo(jid, on) {
  if (jid.endsWith('@g.us')) { const g = gd(jid); g.prot ||= {}; g.prot.antiviewonce = { ...(g.prot.antiviewonce || { mode: 'hapus' }), on: !!on }; gsave(jid); return; }
  store().chats[jid] = !!on; save('proteksi/rvo');
}

/* ---------- kirim hasil ke DM owner (.rvo dm on|off) ---------- */
export const rvoDm = () => !!store().dm;
export function setRvoDm(on) { store().dm = !!on; save('proteksi/rvo'); }
export function ownerDmJid(sock) {
  const num = (config.ownerUtama || config.owner || []).map(digitsOf).find((x) => x.length >= 8);
  return num ? `${num}@s.whatsapp.net` : (sock.user?.id ? `${String(sock.user.id).split(':')[0].split('@')[0]}@s.whatsapp.net` : '');
}

/** Kartu keterangan hasil. Gaya Mora: tiap baris diawali "> " (jadi kutipan WhatsApp). Grup tampil "Nama | id", pengirim ditag. */
export function revealCaption({ type, who = '', jid = '', caption = '', note = '', groupName = '' }) {
  const kind = ({ imageMessage: 'IMAGE', videoMessage: 'VIDEO', audioMessage: 'AUDIO' })[type] || String(type || '').replace(/Message$/, '').toUpperCase();
  const isG = String(jid).endsWith('@g.us');
  const lines = ['🔓 *VIEW-ONCE MEDIA TERSIMPAN*', '', `- Tipe : ${kind}`, ...(who ? [`- Pengirim : @${userPart(who)}`] : []),
    ...(isG ? [`- Grup : ${groupName ? `${groupName} | ${userPart(jid)}` : userPart(jid)}`] : []), ...(caption ? [`- Caption : ${caption}`] : []), ...(note ? [`- Catatan : ${note}`] : [])];
  return q(lines);
}

/** Kirim ulang media sekali-lihat sebagai pesan biasa. to = chat tujuan (bawaan: chat asal; DM owner bila .rvo dm on). */
export async function reveal(sock, jid, rec, { quoted, by = '', mentions = [], note = '', to = '' } = {}) {
  const { inner, type } = rec; const node = inner[type];
  let buffer = rec.buffer;
  if (!buffer && rec.ready) buffer = await rec.ready;   // unduhan saat masuk masih berjalan
  if (!buffer?.length) buffer = await fetchBytes(sock, { ...rec, key: { ...rec.key, remoteJid: rec.key?.remoteJid || jid } });
  if (!buffer?.length) throw new Error('media kosong');
  const target = to || jid;
  let groupName = ''; if (String(jid).endsWith('@g.us')) { try { groupName = (await getMeta(sock, jid))?.subject || ''; } catch { /* tanpa nama */ } }
  const cap = revealCaption({ type, who: rec.who || '', jid, caption: node.caption || '', note, groupName });
  const men = mentions.length ? mentions : (rec.who ? [rec.who] : []);
  const opt = quoted && target === jid ? { quoted } : {}; let sent;
  if (type === 'imageMessage') sent = await sock.sendMessage(target, { image: buffer, caption: cap, mentions: men }, opt);
  else if (type === 'videoMessage') sent = await sock.sendMessage(target, { video: buffer, mimetype: node.mimetype || 'video/mp4', caption: cap, mentions: men }, opt);
  else { await sock.sendMessage(target, { text: cap, mentions: men }, opt); sent = await sock.sendMessage(target, { audio: buffer, mimetype: node.mimetype || 'audio/ogg; codecs=opus', ptt: !!node.ptt }); }
  if (sent?.key?.id) markSent(sent.key.id);
  return true;
}

/**
 * Cari media untuk .rvo dari beberapa sumber berurutan dan unduh. Mengembalikan { rec, notes } atau melempar Error dengan .notes (debug).
 *  1) cache byte sekali-lihat (diunduh saat masuk)  2) salinan asli di msgstore (masih punya mediaKey)  3) pratinjau quotedMessage
 */
export async function resolveForRvo(sock, { jid, stanzaId, quoted }) {
  const notes = [];
  const mk = (src, label, message, who) => {
    const u = unwrapViewOnce(message);
    if (!u.type) { notes.push(`${label}: tidak ada foto/video/audio`); return null; }
    notes.push(`${label}: ketemu ${u.type} (viewOnce: ${u.isViewOnce})`);
    return { label, rec: { key: { remoteJid: jid, id: stanzaId, participant: who, fromMe: false }, inner: u.content, type: `${u.type}Message`, node: u.node, who: who || '', msg: src } };
  };
  const cands = [];
  const hit = stanzaId ? cachedViewOnce(jid, stanzaId) : null;
  if (hit) { notes.push(`Cache sekali-lihat: ketemu ${hit.type.replace('Message', '')}${hit.buffer ? ' (byte sudah diunduh)' : ''}`); cands.push({ label: 'Cache sekali-lihat', rec: hit }); }
  const stored = getStored(stanzaId);
  if (stored?.message) { const c = mk(stored, 'Store (salinan asli)', stored.message, stored.key?.participant || stored.key?.remoteJid); if (c) cands.push(c); }
  else notes.push('Store (salinan asli): tidak ada (pesan dikirim sebelum bot online?)');
  if (quoted?.message) { const c = mk(null, 'Konteks reply (pratinjau)', quoted.message, quoted.sender); if (c) cands.push(c); }
  else if (quoted) notes.push('Konteks reply (pratinjau): kosong');
  if (!cands.length) { const e = new Error('Media sekali-lihat tidak ditemukan di sumber mana pun.'); e.notes = notes; throw e; }
  for (const c of cands) {
    try {
      let buf = c.rec.buffer; if (!buf && c.rec.ready) buf = await c.rec.ready;
      if (!buf?.length) buf = await fetchBytes(sock, c.rec);
      if (buf?.length) { c.rec.buffer = buf; return { rec: c.rec, notes, source: c.label }; }
    } catch (e) { notes.push(`${c.label} gagal diunduh: ${String(e?.message || e).slice(0, 260)}`); }
  }
  const e = new Error('Gagal mengunduh media dari semua sumber yang tersedia.'); e.notes = notes; throw e;
}

/** Dipanggil handler untuk SETIAP pesan: simpan ke cache dan, bila diaktifkan, langsung buka. */
export async function autoReveal(sock, m) {
  const rec = cacheViewOnce(m, sock); if (!rec) return false;
  const jid = m.key.remoteJid;
  if (m.key.fromMe || !rvoEnabled(jid)) return false;
  try {
    const isGroup = jid.endsWith('@g.us'); const who = rec.who || '';
    const dm = rvoDm() ? ownerDmJid(sock) : '';
    await reveal(sock, jid, rec, { quoted: m, by: '', mentions: isGroup && who ? [who] : [], to: dm });
    return true;
  } catch (e) { console.log('[VIEWONCE] gagal membuka:', e?.message || e); return false; }
}
