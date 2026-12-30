/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Inti .gantiaudiovid: tempel audio ke video (durasi ikut video), plus sesi dua langkah (video dulu / audio dulu).
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { downloadMediaMessage, normalizeMessageContent } from '../Core/wa.js';
import { getStored } from '../Log/msgstore.js';
import { ff } from '../Stiker/stk-core.js';
import { heavy } from './audio.js';
import { FriendlyError } from '../Core/Jaringan/netutil.js';
import { mainPrefix } from '../Core/settings.js';

export const MAX_VIDEO_BYTES = 64 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const TTL = 5 * 60_000;
const sessions = new Map();   // `${jid}|${sender}` -> { video?, audio?, at, busy }
const skey = (ctx) => `${ctx.jid}|${ctx.sender}`;
const sweep = () => { const now = Date.now(); for (const [k, v] of sessions) if (!v.busy && now - v.at > TTL) sessions.delete(k); };

/** Tempel audio ke video. Durasi hasil = durasi video: audio lebih pendek diulang (loop), audio lebih panjang dipotong. */
export async function replaceAudio(videoBuf, audioBuf) {
  const base = path.join(os.tmpdir(), `mora-gav-${crypto.randomBytes(6).toString('hex')}`);
  const v = `${base}.vid`, a = `${base}.aud`, o = `${base}.mp4`;
  try {
    fs.writeFileSync(v, videoBuf); fs.writeFileSync(a, audioBuf);
    const head = ['-i', v, '-stream_loop', '-1', '-i', a, '-map', '0:v:0', '-map', '1:a:0'];
    const tail = ['-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-shortest', '-movflags', '+faststart', o];
    try { await ff([...head, '-c:v', 'copy', ...tail], { timeout: 180_000 }); }
    catch { await ff([...head, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', ...tail], { timeout: 300_000 }); }
    const out = fs.readFileSync(o);
    if (!out.length) throw new Error('hasil kosong');
    return out;
  } finally { for (const f of [v, a, o]) fs.rmSync(f, { force: true }); }
}

const KINDS = { video: 'videoMessage', audio: 'audioMessage', document: 'documentMessage' };
const kindOfNode = (kind, node) => {
  const mt = String(node?.mimetype || '');
  if (kind === 'video' || /^video\//i.test(mt)) return 'video';
  if (kind === 'audio' || /^audio\//i.test(mt)) return 'audio';
  return null;
};
async function dl(message, key) {
  for (const kind of Object.keys(KINDS)) {
    const node = message?.[KINDS[kind]];
    if (!node) continue;
    const t = kindOfNode(kind, node);
    if (!t) continue;
    try {
      const buffer = await downloadMediaMessage({ key, message }, 'buffer', {});
      if (buffer?.length) return { type: t, buffer };
    } catch { /* coba kandidat lain */ }
  }
  return null;
}
/** Media di pesan ini sendiri (own) dan di pesan yang di-reply (quoted). Masing-masing { type: 'video'|'audio', buffer } | null */
export async function mediaPair(ctx, { quoted = true } = {}) {
  const own = await dl(normalizeMessageContent(ctx.m.message) || {}, ctx.key);
  let q = null;
  if (quoted && ctx.quoted?.id) {
    const orig = getStored(ctx.quoted.id);
    const cands = [];
    if (ctx.quoted.message) cands.push({ message: ctx.quoted.message, key: { remoteJid: ctx.jid, id: ctx.quoted.id, participant: ctx.quoted.sender } });
    if (orig?.message) cands.push({ message: normalizeMessageContent(orig.message) || orig.message, key: orig.key });
    for (const c of cands) { q = await dl(c.message, c.key); if (q) break; }
  }
  return { own, quoted: q };
}

async function finish(ctx, st, k) {
  st.busy = true; ctx.react('🕐');
  try {
    const out = await heavy(() => replaceAudio(st.video, st.audio), 2);
    await ctx.send({ video: out, mimetype: 'video/mp4', caption: '🎬 Audio video sudah diganti.' }, { quoted: ctx.m });
    ctx.react('✅');
  } catch (e) {
    console.log('[GANTIAUDIOVID]', String(e?.message || e).slice(-300));
    ctx.react('❌');
    await ctx.reply(`⚠️ Gagal menempel audio ke video. Coba video / audio lain.`);
  } finally { sessions.delete(k); }
}
const check = (m) => {
  if (m.type === 'video' && m.buffer.length > MAX_VIDEO_BYTES) throw new FriendlyError(`Video terlalu besar (maks ${Math.round(MAX_VIDEO_BYTES / 1048576)} MB).`);
  if (m.type === 'audio' && m.buffer.length > MAX_AUDIO_BYTES) throw new FriendlyError(`Audio terlalu besar (maks ${Math.round(MAX_AUDIO_BYTES / 1048576)} MB).`);
};
const waitMsg = (st) => (st.video
  ? `🎬 Video tersimpan. Sekarang kirim audionya (MP3 / VN), atau balas audionya dengan ${mainPrefix()}gantiaudiovid. Berlaku 5 menit.`
  : `🎵 Audio tersimpan. Sekarang kirim videonya, atau balas videonya dengan ${mainPrefix()}gantiaudiovid. Berlaku 5 menit.`);

/** Dipanggil command .gantiaudiovid. return false bila tidak ada media sama sekali (pemanggil tampilkan bantuan). */
export async function runGantiAudio(ctx) {
  sweep();
  const pair = await mediaPair(ctx);
  const items = [pair.own, pair.quoted].filter(Boolean);
  if (!items.length) return false;
  for (const m of items) check(m);
  const k = skey(ctx), st = sessions.get(k) || { at: Date.now() };
  if (st.busy) return true;
  for (const m of items) st[m.type] = m.buffer;
  st.at = Date.now(); sessions.set(k, st);
  if (st.video && st.audio) { await finish(ctx, st, k); return true; }
  ctx.react('📥');
  await ctx.reply(waitMsg(st));
  return true;
}

/** Dipanggil handler untuk pesan non-perintah: melengkapi sesi .gantiaudiovid. return true bila pesan terpakai. */
export async function consumeGantiAudio(ctx) {
  if (ctx.cmd || !sessions.size) return false;
  const k = skey(ctx), st = sessions.get(k);
  if (!st || st.busy) return false;
  if (Date.now() - st.at > TTL) { sessions.delete(k); return false; }
  const need = st.video ? 'audio' : 'video';
  const { own } = await mediaPair(ctx, { quoted: false });
  if (!own || own.type !== need) return false;
  try { check(own); } catch (e) { await ctx.reply(`⚠️ ${e.message}`); return true; }
  st[need] = own.buffer; st.at = Date.now();
  await finish(ctx, st, k);
  return true;
}
