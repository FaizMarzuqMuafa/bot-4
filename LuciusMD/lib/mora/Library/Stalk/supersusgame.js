/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
//
// Library/Stalk/supersusgame.js — klien PROTOKOL GAME Super Sus (TCP, bukan HTTP).
// Hasil bongkar pcap manual (login tamu + search Space ID + buka profil/skin/peran/riwayat game),
// dicocokkan langsung ke angka yang tampil di layar saat capture. Dipakai Plugins/Stalk/stalksus.js
// sebagai sumber data utama; Library/Stalk/supersus.js (endpoint web lama) jadi cadangan.
//
// ======================= APA YANG SUDAH DIKONFIRMASI =======================
// - Host game: sg-login.supersus.io:8087, TCP polos (tanpa TLS).
// - Login TAMU = kirim ID perangkat 32 hex ACAK, server tidak menolak selama formatnya cocok.
//   Tidak perlu akun/password sama sekali, sama seperti ML.
// - Format 1 frame (arah manapun):
//     [3 byte panjang total][1 byte flag][payload]
//   payload PERMINTAAN (client->server) = [2 byte modul][2 byte command][4 byte seq][body protobuf]
//   payload BALASAN   (server->client, flag normal) = [4 byte seq][body protobuf]
//   (flag 0x30 = pesan dorongan server, punya modul+command sendiri, jarang dipakai di sini)
// - body protobuf dibaca varint standar (field/wiretype), lihat decodeProto().
// - Command yang sudah dicocokkan ke tampilan game (akun pengetes sendiri):
//     ea62/0001  Login            body: field1 string = device id (32 hex)
//     ea62/0002  Heartbeat        body kosong, kirim tiap ±10 detik selama sesi
//     001e/0009  SearchSpaceId    body: field1 string = Space ID (teks angka)
//                                 balasan memuat ID internal pemain (varint besar) dipakai di bawah
//     0002/0010  GetProfile       body: field1 varint = ID internal target, field3 varint 1 = minta versi lengkap
//     0002/0048  GetSkinByRole    body: field1 varint = ID internal target
//     0002/004a  GetRoleUnlocked  body: field1 varint = ID internal target
//     000d/0006  GetRecentMatch   body: field1 varint = ID internal target
// - Field yang SUDAH dicocokkan di dalam GetProfile (dicek manual ke screenshot akun pengetes):
//     msg.1.1.1  = ID internal (angka besar, dipakai sebagai target command lain)
//     msg.1.1.2  = nama tampilan (bisa mengandung emoji/kanji)
//     msg.1.1.6  = Space ID (yang ditulis di pojok layar)
//     msg.1.1.38 = Popularitas
//     msg.1.6    = Fans
//     msg.1.10   = bio / status profil
//     msg.1.33   = (opsional) data Pasangan: field4 = ikon/title, field10 = nama pasangan — HANYA ada
//                  kalau pemain sudah berpasangan; kalau tidak ada berarti slot Pasangan kosong.
//     root.12 (berulang) = riwayat rank per musim: {1: kode_rank, 2: skor/persentil, 3: nomor_musim}
//                          nomor musim terbesar = musim berjalan; kode_rank terbesar = rank tertinggi
//                          sepanjang sejarah akun. Tabel kode->nama rank di RANK_TABLE di bawah masih
//                          PERKIRAAN (belum ada daftar resmi), sesuaikan kalau ternyata meleset.
//
// ======================= APA YANG BELUM / TIDAK BISA =======================
// - Super Pass, Club, dan Gender: BELUM ketemu field-nya di capture yang ada. Fungsi di bawah
//   mengembalikan null untuk ketiganya — isi di poster jadi "Belum ada data" sampai ada capture baru
//   yang pas membuka halaman itu.
// - Rarity skin (Mitos/Legendaris/Epic/Langka/Biasa): GetSkinByRole cuma kasih jumlah skin PER ROLE,
//   bukan per rarity. Memetakan ke rarity butuh kamus "skin id -> rarity" yang sampai sekarang tidak
//   ada sumbernya (tidak ada di APK, tidak ada wiki publik yang valid). Jadi total skin itu NYATA,
//   tapi breakdown rarity di poster contoh sebelumnya cuma ilustrasi, BUKAN dari server.
// - Affinitas Partner / Saudara / Sahabat: belum ketemu field-nya (cuma Pasangan yang kebukti ada).
// - Menang/Gagal per match: field hasil (21) ADA tapi kodenya belum terbukti konsisten jadi
//   menang/kalah di semua mode. Daripada nebak dan salah nampilin, fungsi di bawah mengirim kode
//   mentahnya saja (resultCode) — Plugins/Stalk boleh menandainya "kode X" dulu sampai ada kalibrasi
//   dari beberapa match yang hasilnya diketahui pasti.
//
// Semua di atas BUKAN kekurangan kode, tapi kekurangan data capture. Tambahkan lebih banyak pcap
// (terutama pas buka Super Pass / Club / halaman ganti gender, dan beberapa match dengan hasil
// yang dicatat manual) untuk melengkapi peta field di atas.

import net from 'node:net';
import crypto from 'node:crypto';

const HOST = 'sg-login.supersus.io';
const PORT = 8087;
const CONNECT_TIMEOUT_MS = 10000;
const CALL_TIMEOUT_MS = 12000;
const HEARTBEAT_MS = 10000;

export class SupersusGameError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = 'SupersusGameError';
    this.code = options.code ?? null;
    // Simpan field tambahan apa pun (mis. status) supaya tidak hilang seperti sebelumnya —
    // dulu cuma `code` yang disimpan, jadi e.status selalu undefined ("kode ?" di pesan user).
    for (const [k, v] of Object.entries(options)) { if (k !== 'code') this[k] = v; }
  }
}

// ----------------------------- varint & protobuf -----------------------------

function readVarint(buf, offset) {
  let result = 0n;
  let shift = 0n;
  let i = offset;
  for (;;) {
    if (i >= buf.length) throw new SupersusGameError('Varint terpotong', { code: 'TRUNCATED' });
    const byte = buf[i];
    result |= BigInt(byte & 0x7f) << shift;
    i += 1;
    if (!(byte & 0x80)) break;
    shift += 7n;
  }
  return [result, i];
}

function writeVarint(value) {
  let v = typeof value === 'bigint' ? value : BigInt(value);
  const bytes = [];
  for (;;) {
    let byte = Number(v & 0x7fn);
    v >>= 7n;
    if (v !== 0n) byte |= 0x80;
    bytes.push(byte);
    if (v === 0n) break;
  }
  return Buffer.from(bytes);
}

function encodeField(fieldNum, wireType, payload) {
  const tag = writeVarint((BigInt(fieldNum) << 3n) | BigInt(wireType));
  return Buffer.concat([tag, payload]);
}

/** Field varint sederhana (field_number, number|bigint) -> Buffer siap pakai sebagai body. */
export function pbVarint(fieldNum, value) {
  return encodeField(fieldNum, 0, writeVarint(value));
}

/** Field string/bytes (field_number, string|Buffer). */
export function pbBytes(fieldNum, value) {
  const buf = Buffer.isBuffer(value) ? value : Buffer.from(String(value), 'utf8');
  return encodeField(fieldNum, 2, Buffer.concat([writeVarint(buf.length), buf]));
}

/**
 * Decoder protobuf generik tanpa skema (sama persis logikanya dengan yang dipakai waktu
 * bongkar pcap). Mengembalikan array {field, wire, value}. wire: 'varint' | 'bytes' | 'message' |
 * 'string' | 'fixed32' | 'fixed64'. 'message' kalau isinya berhasil didekode ulang sebagai
 * protobuf valid (rekursif), 'string' kalau isinya teks UTF-8 yang masuk akal, selain itu 'bytes'.
 */
export function decodeProto(buf, depth = 0, maxDepth = 6) {
  const out = [];
  let i = 0;
  try {
    while (i < buf.length) {
      const [key, next1] = readVarint(buf, i);
      i = next1;
      const field = Number(key >> 3n);
      const wire = Number(key & 7n);
      if (field === 0) throw new SupersusGameError('Field 0 tidak valid', { code: 'BAD_FIELD' });
      if (wire === 0) {
        const [v, next2] = readVarint(buf, i);
        i = next2;
        out.push({ field, wire: 'varint', value: v });
      } else if (wire === 2) {
        const [len, next2] = readVarint(buf, i);
        i = next2;
        const l = Number(len);
        if (i + l > buf.length) throw new SupersusGameError('Panjang bytes melebihi buffer', { code: 'BAD_LEN' });
        const slice = buf.subarray(i, i + l);
        i += l;
        let sub = null;
        if (depth < maxDepth && l > 1) {
          try { sub = decodeProto(slice, depth + 1, maxDepth); } catch { sub = null; }
        }
        const text = slice.toString('utf8');
        const looksText = text.length > 0 && !/[\u0000-\u0008\u000e-\u001f]/.test(text);
        if (sub && sub.length > 0) out.push({ field, wire: 'message', value: sub });
        else if (looksText) out.push({ field, wire: 'string', value: text });
        else out.push({ field, wire: 'bytes', value: slice });
      } else if (wire === 1) {
        out.push({ field, wire: 'fixed64', value: buf.subarray(i, i + 8) });
        i += 8;
      } else if (wire === 5) {
        out.push({ field, wire: 'fixed32', value: buf.subarray(i, i + 4) });
        i += 4;
      } else {
        throw new SupersusGameError(`Wire type ${wire} tidak didukung`, { code: 'BAD_WIRE' });
      }
    }
  } catch {
    return null;
  }
  return out;
}

/** Ambil nilai PERTAMA dari field tertentu di hasil decodeProto(). Varint dikembalikan sbg Number (aman sampai 2^53). */
function pick(fields, fieldNum) {
  if (!fields) return undefined;
  const hit = fields.find((f) => f.field === fieldNum);
  if (!hit) return undefined;
  if (hit.wire === 'varint') return Number(hit.value);
  if (hit.wire === 'varint_big') return hit.value;
  return hit.value;
}
function pickAll(fields, fieldNum) {
  if (!fields) return [];
  return fields.filter((f) => f.field === fieldNum);
}
/** Varint field yang nilainya bisa > Number.MAX_SAFE_INTEGER (ID internal pemain). */
function pickBig(fields, fieldNum) {
  if (!fields) return undefined;
  const hit = fields.find((f) => f.field === fieldNum);
  if (!hit || hit.wire !== 'varint') return undefined;
  return hit.value; // BigInt
}

// ----------------------------- framing TCP -----------------------------

function buildFrame(moduleId, cmdId, seq, bodyBuf) {
  const header = Buffer.alloc(8);
  header.writeUInt16BE(moduleId, 0);
  header.writeUInt16BE(cmdId, 2);
  header.writeUInt32BE(seq, 4);
  const payload = Buffer.concat([header, bodyBuf]);
  const total = 4 + payload.length; // 3 byte panjang + 1 byte flag dihitung di luar fungsi length
  const out = Buffer.alloc(4 + payload.length);
  out.writeUIntBE(total, 0, 3);
  out.writeUInt8(0, 3); // flag normal
  payload.copy(out, 4);
  return out;
}

/**
 * Satu sesi TCP ke server game: login tamu, lalu bisa kirim beberapa command berurutan,
 * lalu ditutup. Dipakai lewat withSession() di bawah, jarang dipakai langsung.
 */
class GameSession {
  constructor() {
    this.socket = null;
    this.seq = 1;
    this.pending = new Map(); // seq -> {resolve, reject, timer}
    this.buffer = Buffer.alloc(0);
    this.heartbeatTimer = null;
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.socket = net.createConnection({ host: HOST, port: PORT });
      const onError = (err) => { cleanup(); reject(new SupersusGameError(`Gagal konek ke server game: ${err.message}`, { code: 'CONNECT_FAILED' })); };
      const onTimeout = () => { cleanup(); this.socket.destroy(); reject(new SupersusGameError('Timeout konek ke server game', { code: 'CONNECT_TIMEOUT' })); };
      const onConnect = () => { cleanup(); resolve(); };
      const cleanup = () => { this.socket.off('error', onError); this.socket.off('timeout', onTimeout); this.socket.off('connect', onConnect); };
      this.socket.setTimeout(CONNECT_TIMEOUT_MS);
      this.socket.once('error', onError);
      this.socket.once('timeout', onTimeout);
      this.socket.once('connect', onConnect);
    });
    this.socket.setTimeout(0);
    this.socket.on('data', (chunk) => this._onData(chunk));
    this.socket.on('error', () => { /* ditangani lewat penolakan pending call */ });
    this.socket.on('close', () => this._rejectAllPending(new SupersusGameError('Koneksi ke server game terputus', { code: 'CONNECTION_CLOSED' })));
  }

  _onData(chunk) {
    this.buffer = this.buffer.length ? Buffer.concat([this.buffer, chunk]) : chunk;
    for (;;) {
      if (this.buffer.length < 4) return;
      const total = this.buffer.readUIntBE(0, 3);
      if (this.buffer.length < total) return;
      const flag = this.buffer.readUInt8(3);
      const payload = this.buffer.subarray(4, total);
      this.buffer = this.buffer.subarray(total);
      if (flag === 0x30) continue; // pesan dorongan server, diabaikan (bukan balasan command kita)
      if (payload.length < 4) continue;
      const seq = payload.readUInt32BE(0);
      const body = payload.subarray(4);
      const waiting = this.pending.get(seq);
      if (waiting) {
        clearTimeout(waiting.timer);
        this.pending.delete(seq);
        waiting.resolve(body);
      }
    }
  }

  _rejectAllPending(err) {
    for (const { reject, timer } of this.pending.values()) { clearTimeout(timer); reject(err); }
    this.pending.clear();
  }

  /** Kirim satu command, tunggu balasannya (dikenali lewat nomor seq). */
  async call(moduleId, cmdId, bodyBuf) {
    const seq = this.seq;
    this.seq = (this.seq + 1) >>> 0 || 1;
    const frame = buildFrame(moduleId, cmdId, seq, bodyBuf);
    const result = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(seq);
        reject(new SupersusGameError('Timeout menunggu balasan server game', { code: 'CALL_TIMEOUT' }));
      }, CALL_TIMEOUT_MS);
      this.pending.set(seq, { resolve, reject, timer });
    });
    this.socket.write(frame);
    return result;
  }

  /** Login tamu dengan device id 32 hex acak (dibuat baru tiap sesi, tidak menumpang akun siapa pun). */
  async loginGuest() {
    const deviceId = crypto.randomBytes(16).toString('hex'); // 32 karakter hex
    const balasanLogin = await this.call(0xea62, 0x0001, pbBytes(1, deviceId));
    this.balasanLogin = balasanLogin;
    // Balasan login yang cuma 1-2 byte = kode status dari server (bukan protobuf), kemungkinan login ditolak.
    if (balasanLogin.length > 0 && balasanLogin.length <= 2 && !decodeProto(balasanLogin)) {
      console.log(`[SUPERSUSGAME] login tamu dibalas kode status: ${balasanLogin.toString('hex')}`);
    }
    this.heartbeatTimer = setInterval(() => {
      this.call(0xea62, 0x0002, Buffer.alloc(0)).catch(() => {});
    }, HEARTBEAT_MS);
    return deviceId;
  }

  close() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this._rejectAllPending(new SupersusGameError('Sesi ditutup', { code: 'SESSION_CLOSED' }));
    try { this.socket?.destroy(); } catch { /* sudah tertutup */ }
  }
}

async function withSession(fn) {
  const session = new GameSession();
  try {
    await session.connect();
    await session.loginGuest();
    return await fn(session);
  } finally {
    session.close();
  }
}

// ----------------------------- fungsi tingkat tinggi -----------------------------

export function normalizeSpaceId(input) {
  const text = String(input ?? '').trim();
  const m = text.match(/(\d{6,12})/);
  if (!m) throw new SupersusGameError('Space ID tidak valid, harus 6 sampai 12 digit', { code: 'INVALID_INPUT' });
  return m[1];
}

/**
 * Cari ID internal pemain dari Space ID (teks angka yang tertulis di profil). ID internal inilah
 * yang dipakai semua command lain (GetProfile dkk), BUKAN Space ID itu sendiri.
 * Heuristik pengambilan ID: ambil varint terbesar di hasil decode (ID internal game ini semuanya
 * di atas 1 juta, jauh lebih besar dari field lain yang biasanya flag/enum kecil).
 */
export async function searchBySpaceId(session, spaceId) {
  const id = normalizeSpaceId(spaceId);
  const body = await session.call(0x001e, 0x0009, pbBytes(1, id));
  if (body.length <= 2) {
    // Contoh nyata: balasan "0008" (2 byte) bukan protobuf, melainkan kode status server (8).
    const status = body.length === 2 ? body.readUInt16BE(0) : (body[0] ?? 0);
    console.log(`[SUPERSUSGAME] SearchSpaceId(${id}) dibalas kode status ${status} (hex ${body.toString('hex')}), login: ${session.balasanLogin ? session.balasanLogin.toString('hex') || '(kosong)' : '-'}`);
    throw new SupersusGameError(`Server game membalas kode status ${status} untuk Space ID ${id}`, { code: 'SERVER_STATUS', status });
  }
  const fields = decodeProto(body);
  if (!fields) {
    // DIAGNOSTIK SEMENTARA: supaya ketahuan persis bentuk balasannya kalau gagal lagi.
    // Boleh dihapus setelah masalah ini ketemu akar masalahnya.
    console.log(`[SUPERSUSGAME] SearchSpaceId(${id}) balasan tidak terbaca sebagai protobuf. Panjang: ${body.length} byte. Hex: ${body.toString('hex')}`);
    throw new SupersusGameError('Balasan pencarian Space ID tidak bisa dibaca', { code: 'BAD_RESPONSE' });
  }
  let best = null;
  const scan = (list) => {
    for (const f of list) {
      if (f.wire === 'varint' && f.value > 1000000n && (best === null || f.value > best)) best = f.value;
      if (f.wire === 'message') scan(f.value);
    }
  };
  scan(fields);
  if (best === null) throw new SupersusGameError(`Space ID ${id} tidak ditemukan`, { code: 'PLAYER_NOT_FOUND' });
  return { internalId: best, spaceId: id, raw: fields };
}

// Tabel kode rank -> nama. PERKIRAAN berdasarkan susunan umum game sejenis (Bronze/Silver/Gold/
// Platinum/Diamond/Mythic/Mythical Glory, tiap tier 3-5 sub-level). BELUM ada daftar resmi dari
// server, jadi kalau ketemu kejanggalan (nama tidak masuk akal dibanding tampilan di game),
// sesuaikan tabel ini — strukturnya sudah benar (rank naik seiring kode naik), cuma label pastinya
// yang perlu dicocokkan lebih lanjut.
const RANK_TABLE = (() => {
  const tiers = ['Unranked', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Mythic', 'Mythical Glory'];
  const subs = ['V', 'IV', 'III', 'II', 'I'];
  const table = {};
  let code = 0;
  for (const tier of tiers) {
    if (tier === 'Mythical Glory' || tier === 'Unranked') { table[code] = tier; code += 1; continue; }
    for (const sub of subs) { table[code] = `${tier} ${sub}`; code += 1; }
  }
  return table;
})();
export function rankName(code) {
  if (code === undefined || code === null) return null;
  return RANK_TABLE[code] ?? `Rank #${code}`;
}

/** Ambil profil lengkap + riwayat rank musiman dari ID internal pemain. */
export async function getProfile(session, internalId) {
  const body = await session.call(0x0002, 0x0010, Buffer.concat([pbVarint(1, internalId), pbVarint(3, 1)]));
  const fields = decodeProto(body);
  if (!fields) {
    console.log(`[SUPERSUSGAME] GetProfile balasan tidak terbaca sebagai protobuf. Panjang: ${body.length} byte. Hex: ${body.toString('hex')}`);
    throw new SupersusGameError('Balasan profil tidak bisa dibaca', { code: 'BAD_RESPONSE' });
  }
  const f1 = pick(fields, 1); // message besar berisi data profil
  const inner = f1?.wire === undefined ? null : null;
  const profileMsg = fields.find((f) => f.field === 1 && f.wire === 'message')?.value ?? null;
  const basic = profileMsg ? profileMsg.find((f) => f.field === 1 && f.wire === 'message')?.value ?? null : null;

  const name = basic ? pick(basic, 2) ?? null : null;
  const spaceId = basic ? pick(basic, 6) ?? null : null;
  const popularity = basic ? pick(basic, 38) ?? null : null;
  const fans = profileMsg ? pick(profileMsg, 6) ?? null : null;
  const bio = profileMsg ? pick(profileMsg, 10) ?? null : null;

  const partnerMsg = basic ? fields_find(basic, 33) : null;
  const partnerName = partnerMsg ? pick(partnerMsg, 10) ?? null : null;

  // riwayat rank per musim: root field 12 berulang, {1: kode_rank, 2: skor, 3: nomor_musim}
  const seasons = pickAll(fields, 12)
    .map((f) => (f.wire === 'message' ? f.value : null))
    .filter(Boolean)
    .map((m) => ({ rankCode: pick(m, 1) ?? 0, score: pick(m, 2) ?? null, season: pick(m, 3) ?? 0 }))
    .sort((a, b) => a.season - b.season);
  const currentSeason = seasons.length ? seasons[seasons.length - 1] : null;
  const topSeason = seasons.length ? seasons.reduce((a, b) => (b.rankCode > a.rankCode ? b : a)) : null;

  return {
    internalId,
    name,
    spaceId,
    popularity,
    fans,
    bio,
    partnerName, // null kalau belum berpasangan (atau field tidak terbaca)
    rankNow: currentSeason ? { code: currentSeason.rankCode, name: rankName(currentSeason.rankCode), season: currentSeason.season } : null,
    rankTop: topSeason ? { code: topSeason.rankCode, name: rankName(topSeason.rankCode), season: topSeason.season } : null,
    seasons,
    // Belum ketemu field-nya di capture manapun — lihat catatan di atas file ini.
    superPass: null,
    club: null,
    gender: null,
    raw: fields,
  };
}
function fields_find(list, fieldNum) {
  const hit = list.find((f) => f.field === fieldNum && f.wire === 'message');
  return hit ? hit.value : null;
}

/** Skin dimiliki per role (BUKAN per rarity — lihat catatan di atas file ini) + total keseluruhan. */
export async function getSkinSummary(session, internalId) {
  const body = await session.call(0x0002, 0x0048, pbVarint(1, internalId));
  const fields = decodeProto(body);
  if (!fields) {
    console.log(`[SUPERSUSGAME] GetSkinByRole balasan tidak terbaca sebagai protobuf. Panjang: ${body.length} byte. Hex: ${body.toString('hex')}`);
    throw new SupersusGameError('Balasan skin tidak bisa dibaca', { code: 'BAD_RESPONSE' });
  }
  const rows = pickAll(fields, 1)
    .map((f) => (f.wire === 'message' ? f.value : null))
    .filter(Boolean)
    .map((m) => ({ roleId: pick(m, 1) ?? null, totalVariant: pick(m, 3) ?? null, owned: pick(m, 13) ?? 0 }));
  const total = rows.reduce((sum, r) => sum + (r.owned || 0), 0);
  return { total, byRole: rows.sort((a, b) => b.owned - a.owned) };
}

/** Daftar ID role yang sudah terbuka (nama role belum bisa dipetakan, server cuma kasih ID). */
export async function getUnlockedRoles(session, internalId) {
  const body = await session.call(0x0002, 0x004a, pbVarint(1, internalId));
  const fields = decodeProto(body);
  if (!fields) {
    console.log(`[SUPERSUSGAME] GetRoleUnlocked balasan tidak terbaca sebagai protobuf. Panjang: ${body.length} byte. Hex: ${body.toString('hex')}`);
    throw new SupersusGameError('Balasan daftar peran tidak bisa dibaca', { code: 'BAD_RESPONSE' });
  }
  const ids = pickAll(fields, 6)
    .map((f) => (f.wire === 'message' ? f.value : null))
    .filter(Boolean)
    .map((m) => pick(m, 1))
    .filter((v) => v !== undefined);
  return { count: ids.length, roleIds: ids };
}

/**
 * Riwayat pertandingan terakhir. resultCode dikirim MENTAH (lihat catatan di atas file ini soal
 * kenapa belum dilabeli Menang/Gagal otomatis).
 */
export async function getRecentMatches(session, internalId, limit = 5) {
  const body = await session.call(0x000d, 0x0006, pbVarint(1, internalId));
  const fields = decodeProto(body);
  if (!fields) {
    console.log(`[SUPERSUSGAME] GetRecentMatch balasan tidak terbaca sebagai protobuf. Panjang: ${body.length} byte. Hex: ${body.toString('hex')}`);
    throw new SupersusGameError('Balasan riwayat pertandingan tidak bisa dibaca', { code: 'BAD_RESPONSE' });
  }
  const rows = pickAll(fields, 1)
    .map((f) => (f.wire === 'message' ? f.value : null))
    .filter(Boolean)
    .map((m) => ({
      matchId: pick(m, 1) ?? null,
      roomName: pick(m, 2) ?? null,
      roleId: pick(m, 3) ?? null,
      timestamp: pick(m, 6) ?? null,
      scoreA: pick(m, 8) ?? null,
      modeId: pick(m, 9) ?? null,
      scoreB: pick(m, 10) ?? null,
      mapId: pick(m, 11) ?? null,
      resultCode: pick(m, 21) ?? null,
    }))
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  return rows.slice(0, limit);
}

/**
 * Stalk lengkap satu Space ID: buka sesi tamu baru, cari ID internal, lalu tarik semua data di
 * atas sekaligus. Satu-satunya fungsi yang perlu dipanggil dari plugin.
 */
export async function stalk(spaceId, { matchLimit = 5 } = {}) {
  return withSession(async (session) => {
    const found = await searchBySpaceId(session, spaceId);
    const [profile, skin, roles, matches] = await Promise.all([
      getProfile(session, found.internalId),
      getSkinSummary(session, found.internalId).catch(() => ({ total: null, byRole: [] })),
      getUnlockedRoles(session, found.internalId).catch(() => ({ count: null, roleIds: [] })),
      getRecentMatches(session, found.internalId, matchLimit).catch(() => []),
    ]);
    return { ...profile, spaceId: profile.spaceId ?? found.spaceId, skin, roles, matches, checkedAt: new Date().toISOString() };
  });
}

export default {
  SupersusGameError,
  decodeProto,
  normalizeSpaceId,
  rankName,
  searchBySpaceId,
  getProfile,
  getSkinSummary,
  getUnlockedRoles,
  getRecentMatches,
  stalk,
};
