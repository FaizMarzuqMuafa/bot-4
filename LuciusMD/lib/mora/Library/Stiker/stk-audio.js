/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// AUDIO STICKER: stiker (diam / animasi) yang membawa suara. Batas audio/video 60 detik, dikompres dulu lalu dikirim.
import crypto from 'crypto';
import { prepareWAMessageMedia, proto, generateMessageID } from '../Core/wa.js';
import { MAX_AUDIO_SEC, addExif, audioToOgg, compressVideo, fmtMB, imageToWebp, packDefault, authorDefault, videoToWebp } from './stk-core.js';
import { getMedia } from './stk-media.js';
import { markSent } from '../Log/sent.js';
import { storeMessage } from '../Log/msgstore.js';
import { err, info, q } from '../Menu/ui.js';
import { mainPrefix } from '../Core/settings.js';

const SESSION_SECONDS = 60;
const MAX_SOURCE_SEC = 3600;   // .saaudio: audio sumber boleh panjang (lagu utuh), yang dipakai cuma potongannya
const MAX_FILE = 64 * 1048576;
const sessions = globalThis.__moraAudioStickerSessions ||= new Map();
const skey = (c) => `${c.jid}:${c.sender.number || c.sender.ids[0]}`;
const clearSession = (k) => { const s = sessions.get(k); if (s?.timer) clearTimeout(s.timer); sessions.delete(k); };

/* ---------- protobuf: stiker + audioMessage (field 26) dibungkus audioStickerMessage (field 134) ---------- */
/* ---------- baca balik: decoder bawaan membuang field 26 (suara) di StickerMessage ---------- */
/** Ambil isi field (length-delimited) bernomor `field` dari byte protobuf -> Uint8Array | null */
export function protoField(buf, start, end, field) {
  let p = start;
  const varint = () => { let v = 0, m = 1, b; do { b = buf[p++]; v += (b & 127) * m; m *= 128; } while (b & 128 && p < end); return v; };
  while (p < end) {
    const tag = varint(), wire = tag % 8;
    if (wire === 0) varint();
    else if (wire === 1) p += 8;
    else if (wire === 5) p += 4;
    else if (wire === 2) { const len = varint(); if (Math.floor(tag / 8) === field) return buf.subarray(p, p + len); p += len; }
    else return null;
  }
  return null;
}

let patched = false;
function patchProto() {
  if (patched) return;
  const M = proto?.Message;
  if (!M?.StickerMessage || !M?.AudioMessage || !M?.FutureProofMessage) throw new Error('Fork Baileys yang terpasang belum mendukung Audio Sticker.');
  const sticker = M.StickerMessage;
  if (!sticker.__moraAudioPatched) {
    const prevEncode = sticker.encode;
    sticker.encode = function (message, writer) {
      const audio = message?.audioMessage;
      if (audio && Object.hasOwn(message, 'audioMessage')) delete message.audioMessage;
      const w = prevEncode.call(this, message, writer);
      if (audio) { message.audioMessage = audio; M.AudioMessage.encode(audio, w.uint32(210).fork()).ldelim(); }
      return w;
    };
    if (typeof sticker.fromObject === 'function') {
      const prev = sticker.fromObject;
      sticker.fromObject = function (object) {
        const msg = prev.call(this, object);
        if (object?.audioMessage) msg.audioMessage = M.AudioMessage.fromObject ? M.AudioMessage.fromObject(object.audioMessage) : object.audioMessage;
        return msg;
      };
    }
    const prevDecode = sticker.decode;
    if (typeof prevDecode === 'function') {
      sticker.decode = function (reader, length, ...rest) {
        const raw = reader instanceof Uint8Array;
        const buf = raw ? reader : reader?.buf, start = raw ? 0 : reader?.pos;
        const msg = prevDecode.call(this, reader, length, ...rest);
        if (buf && !msg.audioMessage) {
          const bytes = protoField(buf, start, length === undefined ? buf.length : start + length, 26);
          if (bytes) msg.audioMessage = M.AudioMessage.decode(bytes);
        }
        return msg;
      };
    }
    sticker.__moraAudioPatched = true;
  }
  if (!M.__moraAudioPatched) {
    const prevEncode = M.encode;
    M.encode = function (message, writer) {
      const as = message?.audioStickerMessage;
      if (as) {
        if (Object.hasOwn(message, 'stickerMessage')) delete message.stickerMessage;
        if (Object.hasOwn(message, 'audioStickerMessage')) delete message.audioStickerMessage;
      }
      const w = prevEncode.call(this, message, writer);
      if (as) { message.audioStickerMessage = as; M.FutureProofMessage.encode(as, w.uint32(1074).fork()).ldelim(); }
      return w;
    };
    if (typeof M.fromObject === 'function') {
      const prev = M.fromObject;
      M.fromObject = function (object) {
        const message = prev.call(this, object);
        if (object?.audioStickerMessage) {
          const inner = object.audioStickerMessage.message || object.audioStickerMessage;
          if (inner?.stickerMessage && object.audioStickerMessage.message?.stickerMessage?.audioMessage) inner.stickerMessage.audioMessage = object.audioStickerMessage.message.stickerMessage.audioMessage;
          message.audioStickerMessage = { message: inner };
          delete message.stickerMessage;
          if (inner) Object.setPrototypeOf(message, inner);
        }
        return message;
      };
    }
    M.__moraAudioPatched = true;
  }
  patched = true;
}
export const _patchProto = patchProto;
// dipasang sejak bot menyala: stiker bersuara yang MASUK harus sudah terbaca sebelum bot pernah mengirim apa pun
try { patchProto(); } catch (e) { console.log('[STIKER] audio sticker:', e?.message || e); }

const waveform = (buf, n = 64) => { const o = Buffer.alloc(n); for (let i = 0; i < n; i++) o[i] = 18 + ((buf[i % buf.length] || i * 11) % 76); return o; };

/** OGG Opus -> pesan audio WhatsApp siap dilampirkan ke stiker */
export async function makeAudioMessage(sock, ogg, seconds, jid) {
  const prepared = await prepareWAMessageMedia({ audio: ogg, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { upload: sock.waUploadToServer, jid });   // jid saluran -> media diunggah ke penyimpanan saluran
  const a = prepared.audioMessage;
  a.seconds = Math.max(1, Math.min(MAX_AUDIO_SEC, Math.round(seconds || 5)));
  a.ptt = true; a.mimetype = 'audio/ogg; codecs=opus';
  if (!a.waveform?.length) a.waveform = waveform(ogg);
  return a;
}

export async function sendAudioSticker(sock, jid, webp, animated, audioMessage) {
  patchProto();
  if (typeof sock.waUploadToServer !== 'function') throw new Error('Uploader media tidak tersedia pada koneksi ini.');
  const prepared = await prepareWAMessageMedia({ sticker: webp, isAnimated: !!animated }, { upload: sock.waUploadToServer, jid });
  if (!prepared?.stickerMessage) throw new Error('Gagal menyiapkan media stiker.');
  prepared.stickerMessage.isAnimated = !!animated;
  prepared.stickerMessage.audioMessage = audioMessage;
  const payload = { __proto__: prepared, audioStickerMessage: { message: prepared }, messageContextInfo: { messageSecret: crypto.randomBytes(32) } };
  const messageId = generateMessageID?.() || `MORA${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
  markSent(messageId);
  await sock.relayMessage(jid, payload, { messageId });
  storeMessage({ key: { remoteJid: jid, fromMe: true, id: messageId }, message: payload });   // supaya stiker buatan bot bisa di-reply .tovideo / .wm tanpa hilang suara
}

/** Audio mentah (mp3 / voice note / video) -> pesan audio, batas 60 detik */
async function audioFrom(sock, buffer, seconds) {
  const { ogg, seconds: real } = await audioToOgg(buffer, MAX_AUDIO_SEC);
  return makeAudioMessage(sock, ogg, real || seconds);
}

const parsePack = (text) => { const [p, a] = String(text || '').split('|').map((x) => x.trim()); return { pack: p || packDefault(), author: a || authorDefault() }; };
const usage = () => q([
  '「 🔊 AUDIO STICKER 」', '',
  `◇ Video + caption ${mainPrefix()}sa (atau reply video) = stiker bergerak + suara asli`,
  `◇ Foto/stiker + caption ${mainPrefix()}sa, lalu kirim audio dalam ${SESSION_SECONDS} detik`,
  `◇ Reply audio/voice note dengan ${mainPrefix()}sa, lalu kirim foto/stiker/video`,
  `◇ Foto + caption ${mainPrefix()}sa sambil reply audio = langsung jadi`,
  `◇ Maksimal ${MAX_AUDIO_SEC} detik, dikompres dulu lalu dikirim`,
  `◇ Pack kustom : ${mainPrefix()}sa Pack|Author`,
  `◇ Batal : ${mainPrefix()}sa batal`,
  `◇ Pakai lagu sendiri + potong detik : ${mainPrefix()}saaudio`,
]);

async function startSession(ctx, session, hint) {
  const k = skey(ctx); clearSession(k);
  session.expires = Date.now() + SESSION_SECONDS * 1000;
  session.timer = setTimeout(() => { if (sessions.get(k) === session) { sessions.delete(k); ctx.send({ text: info('Sesi audio sticker berakhir. Ulangi dengan perintah lagi.') }).catch(() => {}); } }, SESSION_SECONDS * 1000);
  sessions.set(k, session);
  return ctx.reply(q(['「 🔊 SESI AUDIO STICKER 」', '', `◇ ${hint}`, `◇ Waktu tunggu : ${SESSION_SECONDS} detik`, `◇ Batal : ${mainPrefix()}sa batal`]));
}

const tooLong = (ctx, s, what) => ctx.reply(err(`${what} maksimal ${MAX_AUDIO_SEC} detik (punyamu ${Math.round(s)} detik).`));

/** Perintah .sa */
export async function runAudioSticker(ctx) {
  const text = String(ctx.text || '').trim();
  const k = skey(ctx);
  if (/^(batal|cancel|stop)$/i.test(text)) { if (!sessions.has(k)) return ctx.reply(err('Tidak ada sesi audio sticker yang aktif.')); clearSession(k); return ctx.reply(info('Sesi audio sticker dibatalkan.')); }
  const { pack, author } = parsePack(text);
  const media = await getMedia(ctx, ['video', 'image', 'sticker', 'audio']);
  if (!media) return ctx.reply(usage());
  const sock = ctx.sock;

  if (media.kind === 'sticker' && media.audio) return ctx.reply(info(`Stiker ini sudah audio sticker. Ganti pack/author-nya pakai ${mainPrefix()}swm Pack|Author.`));
  if (media.buffer.length > MAX_FILE) return ctx.reply(err(`File terlalu besar (${fmtMB(media.buffer.length)} MB, maks ${MAX_FILE / 1048576} MB).`));
  if (media.seconds > MAX_AUDIO_SEC) return tooLong(ctx, media.seconds, media.kind === 'audio' ? 'Audio' : 'Video');

  // 1) video: stiker bergerak + suara video
  if (media.kind === 'video') {
    const c = await compressVideo(media.buffer, { maxSec: MAX_AUDIO_SEC, force: false });
    if (c.compressed) await ctx.reply(info(`Video ${fmtMB(c.from)} MB dikompres jadi ${fmtMB(c.to)} MB.`)).catch(() => {});
    const quotedAudio = media.from === 'own' ? await getMedia(ctx, ['audio'], { src: 'quoted' }) : null;
    if (quotedAudio?.seconds > MAX_AUDIO_SEC) return tooLong(ctx, quotedAudio.seconds, 'Audio');
    const [{ webp }, audio] = await Promise.all([videoToWebp(c.buffer, { maxSec: MAX_AUDIO_SEC }), audioFrom(sock, quotedAudio?.buffer || c.buffer, media.seconds)]);
    await sendAudioSticker(sock, ctx.jid, await addExif(webp, pack, author), true, audio);
    return;
  }
  // 2) audio dulu -> tunggu gambar / stiker / video
  if (media.kind === 'audio') {
    const { ogg, seconds } = await audioToOgg(media.buffer, MAX_AUDIO_SEC);
    return startSession(ctx, { type: 'needVisual', ogg, seconds, pack, author }, 'Audio tersimpan. Kirim foto, stiker, atau video sebagai gambarnya.');
  }
  // 3) foto / stiker
  const webp = media.kind === 'sticker' ? media.buffer : await imageToWebp(media.buffer, { animated: media.mimetype.includes('gif') });
  const animated = media.kind === 'sticker' ? media.animated : media.mimetype.includes('gif');
  const quotedAudio = media.from === 'own' ? await getMedia(ctx, ['audio'], { src: 'quoted' }) : null;
  if (quotedAudio) {
    if (quotedAudio.seconds > MAX_AUDIO_SEC) return tooLong(ctx, quotedAudio.seconds, 'Audio');
    await sendAudioSticker(sock, ctx.jid, await addExif(webp, pack, author), animated, await audioFrom(sock, quotedAudio.buffer, quotedAudio.seconds));
    return;
  }
  return startSession(ctx, { type: 'needAudio', webp: await addExif(webp, pack, author), animated, pack, author }, 'Gambar tersimpan. Kirim MP3 / voice note / video sebagai suaranya.');
}

/* ---------- .saaudio: video + audio sendiri, boleh dipotong (detik atau m:dd). Sesi hanya di memori, tanpa database ---------- */
const TIME = String.raw`\d+(?::\d{1,2}){0,2}`;
const toSec = (t) => String(t).split(':').reduce((n, x) => n * 60 + Number(x), 0);
export const fmtTime = (n) => { n = Math.round(n); const m = Math.floor(n / 60), s = n % 60; return m ? `${m}:${String(s).padStart(2, '0')}` : `${s} dtk`; };
/**
 * "30" | "30-50" | "1:20-2:00" | "45-" | "-50" | "" , sisanya (Pack|Author) dikembalikan di `rest`.
 * Return { start, dur, cut, rest } atau { error }. Angka tanpa ":" = detik. dur maksimal MAX_AUDIO_SEC.
 */
export function parseRange(text) {
  const t = String(text || '').trim();
  const m = new RegExp(`^(${TIME})?\\s*(-|–|—|sampai|s/d)?\\s*(${TIME})?(?=\\s|$)`, 'i').exec(t);
  if (!m || (m[1] === undefined && m[3] === undefined)) return { start: 0, dur: MAX_AUDIO_SEC, cut: false, rest: t };
  const start = m[1] ? toSec(m[1]) : 0;
  const end = m[3] && m[2] ? toSec(m[3]) : null;
  if (m[3] && !m[2]) return { error: 'Format: .saaudio 30-50 (detik) atau .saaudio 1:20-2:00 (menit:detik).' };
  if (end !== null && end <= start) return { error: 'Detik akhir harus lebih besar dari detik awal.' };
  const want = end === null ? MAX_AUDIO_SEC : end - start;
  return { start, dur: Math.min(MAX_AUDIO_SEC, want), cut: want > MAX_AUDIO_SEC, rest: t.slice(m[0].length).trim() };
}

/** Perintah .saaudio: video (kirim+caption / reply) lalu audio sendiri dari user, dipotong sesuai rentang */
export async function runSaAudio(ctx) {
  const text = String(ctx.text || '').trim();
  const k = skey(ctx);
  if (/^(batal|cancel|stop)$/i.test(text)) { if (!sessions.has(k)) return ctx.reply(err('Tidak ada sesi .saaudio yang aktif.')); clearSession(k); return ctx.reply(info('Sesi .saaudio dibatalkan.')); }
  const P = mainPrefix();
  const howto = () => ctx.reply(q([
    '「 🎵 SA AUDIO 」', '',
    `◇ Reply video dengan ${P}saaudio, lalu kirim audionya`,
    `◇ ${P}saaudio : audio detik 0-${MAX_AUDIO_SEC}`,
    `◇ ${P}saaudio 30 : mulai detik 30 (maks ${MAX_AUDIO_SEC} detik)`,
    `◇ ${P}saaudio 30-50 : detik 30 sampai 50`,
    `◇ ${P}saaudio 1:20-2:00 : menit:detik`,
    `◇ ${P}saaudio 45- : dari detik 45`,
    `◇ Pack kustom : ${P}saaudio 30-50 Pack|Author`,
    `◇ Batal : ${P}saaudio batal`,
  ]));
  const r = parseRange(text);
  if (r.error) return ctx.reply(err(r.error));
  const media = await getMedia(ctx, ['video']);
  if (!media) return howto();
  if (media.buffer.length > MAX_FILE) return ctx.reply(err(`File terlalu besar (${fmtMB(media.buffer.length)} MB, maks ${MAX_FILE / 1048576} MB).`));
  if (media.seconds > MAX_AUDIO_SEC) return tooLong(ctx, media.seconds, 'Video');
  const { pack, author } = parsePack(r.rest);
  const c = await compressVideo(media.buffer, { maxSec: MAX_AUDIO_SEC, force: false });
  const { webp } = await videoToWebp(c.buffer, { maxSec: MAX_AUDIO_SEC });
  const range = { start: r.start, dur: r.dur };
  const label = r.start || r.dur < MAX_AUDIO_SEC ? `detik ${fmtTime(r.start)} - ${fmtTime(r.start + r.dur)}` : `${MAX_AUDIO_SEC} detik pertama`;
  return startSession(ctx, { type: 'needAudio', webp: await addExif(webp, pack, author), animated: true, pack, author, range }, `Video tersimpan. Kirim MP3 / voice note / video sebagai suaranya (dipakai: ${label}${r.cut ? `, dipotong maks ${MAX_AUDIO_SEC} detik` : ''}).`);
}

/** Dipanggil handler untuk pesan non-perintah: melengkapi sesi audio sticker yang menunggu. return true bila pesan terpakai. */
export async function consumeAudioSession(ctx) {
  if (ctx.cmd) return false;
  const k = skey(ctx); const s = sessions.get(k);
  if (!s || s.busy) return false;
  if (Date.now() > s.expires) { clearSession(k); return false; }
  const media = await getMedia(ctx, s.type === 'needAudio' ? ['audio', 'video'] : ['image', 'sticker', 'video'], { src: 'own' });
  if (!media) return false;
  if (s.range && media.seconds && s.range.start >= media.seconds) { await ctx.reply(err(`Audio kamu cuma ${fmtTime(media.seconds)}, tapi mulainya detik ${fmtTime(s.range.start)}. Kirim audio lain atau ${mainPrefix()}saaudio batal.`)); return true; }
  if (!s.range && media.seconds > MAX_AUDIO_SEC) { await tooLong(ctx, media.seconds, 'Media'); return true; }
  s.busy = true; ctx.react('⏳');
  try {
    if (s.type === 'needAudio') {
      let buf = media.buffer;
      if (s.range) {   // .saaudio: potong sesuai rentang langsung dari sumber (tanpa kompres video)
        const { ogg, seconds } = await audioToOgg(buf, s.range.dur, s.range.start);
        await sendAudioSticker(ctx.sock, ctx.jid, s.webp, s.animated, await makeAudioMessage(ctx.sock, ogg, seconds || s.range.dur));
      } else {
        if (media.kind === 'video') { const c = await compressVideo(buf, { maxSec: MAX_AUDIO_SEC, force: false }); buf = c.buffer; }
        await sendAudioSticker(ctx.sock, ctx.jid, s.webp, s.animated, await audioFrom(ctx.sock, buf, media.seconds));
      }
    } else {
      let webp, animated = false;
      if (media.kind === 'video') { const c = await compressVideo(media.buffer, { maxSec: MAX_AUDIO_SEC, force: false }); webp = (await videoToWebp(c.buffer, { maxSec: MAX_AUDIO_SEC })).webp; animated = true; }
      else if (media.kind === 'sticker') { webp = media.buffer; animated = media.animated; }
      else { webp = await imageToWebp(media.buffer, { animated: media.mimetype.includes('gif') }); animated = media.mimetype.includes('gif'); }
      await sendAudioSticker(ctx.sock, ctx.jid, await addExif(webp, s.pack, s.author), animated, await makeAudioMessage(ctx.sock, s.ogg, s.seconds));
    }
    clearSession(k); ctx.react('✅');
  } catch (e) {
    s.busy = false; ctx.react('❌');
    await ctx.reply(err(`Gagal membuat audio sticker: ${e?.message || e}`));
  }
  return true;
}
