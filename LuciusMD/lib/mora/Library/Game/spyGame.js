/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Game SPY Lucius MD — room per grup, KATA lewat DM (tanpa label role: tak ada yang tahu dirinya Spy atau Human), 2 ronde clue, voting lewat POLING di DM (hanya pemain yang dihitung), hadiah ke sistem Money.
// Semua pesan bergaya Mora: setiap baris berawalan "> " (garis kutipan di WhatsApp).
// Database kata: Database/soal.db (tabel spy) (tabel soal: kategori, human, spy) — hanya dibaca, tidak pernah ditimpa.
// State room hanya di memori (restart bot = room hilang, tidak ada yang tersangkut); role/kata TIDAK PERNAH ditulis ke log atau file.
import crypto from 'crypto';
import { findProfile, addGameReward } from '../Core/userSystem.js';
import { expandIds } from '../Core/stores.js';
import { saveNow } from '../Core/database.js';
import { sameUser, userPart, uniq, isPn, bestJid, findParticipant } from '../Core/identity.js';
import { uKey } from '../Grup/gdata.js';
import { readSoal } from './gamedb.js';
import { markSent } from '../Log/sent.js';
import { sendListButton } from '../Core/listbtn.js';
import { getMeta } from '../Grup/group.js';
import { getGameConfig } from './gameEngine.js';
import { decryptPollVote, normalizeMessageContent, jidNormalizedUser } from '../Core/wa.js';
import { card } from '../Menu/ui.js';
import { moraStyle } from '../Menu/style.js';


/** Pengaturan (boleh diubah tes / owner lewat kode). */
export const spyOpts = {
  minPlayers: 4,
  maxPlayers: 10,          // batas baris daftar pilihan WhatsApp (10) — voting lewat tombol tetap muat tanpa halaman
  rounds: 2,
  clueSeconds: 180,        // batas waktu per ronde; yang belum clue dilewati supaya room tidak macet
  voteSeconds: 90,         // waktu voting lewat poling DM
  lobbyIdleMinutes: 15,    // room yang diam di lobby ditutup otomatis
  dmDelayMs: 400,          // jeda antar DM role (hindari rate limit)
  dmTimeoutMs: 20_000,
  sendTimeoutMs: 20_000,
  rewardSpy: 10_000,       // Spy lolos
  rewardHuman: 4_000,      // per Human bila Spy tertangkap
  maxClueLength: 60,
};

const rooms = new Map();         // jid grup -> room
const pollIndex = new Map();     // id pesan poling (DM) -> { room, player, hashes }
const recentPairs = new Map();   // jid grup -> indeks pasangan kata yang baru dipakai
let pairsCache = null;

/* ------------------------------------------------------------------ util */
export const normalize = (s) => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const money = (n) => Number(n).toLocaleString('id-ID');
const sleep = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());
const rint = (n) => crypto.randomInt(n);
const box = (title, lines) => card(title, lines);   // kartu bergaya Mora: tiap baris berawalan "> "
const rep = (ctx, t, extra) => ctx.reply(moraStyle(t), extra);
const tagOf = (p) => `@${userPart(p.mention)}`;
const P = (room) => room.prefix || '.';

function withTimeout(promise, ms) {
  let t;
  const timeout = new Promise((_, rej) => { t = setTimeout(() => rej(new Error('timeout')), ms); t.unref?.(); });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(t));
}

/** Semua id milik pengirim (nomor + LID), supaya cocok di grup maupun di DM. */
function idsOf(ctx) {
  const base = ctx.sender?.ids || [];
  return uniq([...expandIds(base), ...(findProfile(base)?.ids || [])]);
}
const same = (a, b) => sameUser(a || [], b || []);
const playerOf = (room, ids) => room.players.find((p) => same(p.ids, ids)) || null;
function roomOfPlayer(ids) {
  for (const room of rooms.values()) if (room.phase !== 'ended' && playerOf(room, ids)) return room;
  return null;
}
const dmJid = (p) => p.ids.find(isPn) || bestJid(p.ids);

/* ------------------------------------------------------------------ database kata */
export function loadPairs(force = false) {
  if (pairsCache && !force) return pairsCache;
  const raw = readSoal('spy');   // Database/soal.db (tabel spy)
  const rows = raw.filter((x) => x && typeof x.human === 'string' && typeof x.spy === 'string' && normalize(x.human) && normalize(x.spy) && normalize(x.human) !== normalize(x.spy));
  if (!rows.length) throw new Error('Database spy.db tidak punya pasangan kata yang valid.');
  pairsCache = rows;
  return rows;
}
function pickPair(chat) {
  const rows = loadPairs();
  const recent = recentPairs.get(chat) || [];
  let i = -1;
  for (let t = 0; t < 30; t++) { i = rint(rows.length); if (!recent.includes(i)) break; }
  recent.push(i); if (recent.length > 40) recent.shift();
  recentPairs.set(chat, recent);
  const row = rows[i];
  return rint(2) ? { ...row } : { ...row, human: row.spy, spy: row.human };   // arah dibolak-balik supaya Spy tidak selalu kata yang sama
}

/* ------------------------------------------------------------------ kirim pesan (tidak pernah melempar error) */
async function say(sock, jid, content, opts) {
  try {
    const r = await withTimeout(sock.sendMessage(jid, typeof content?.text === 'string' ? { ...content, text: moraStyle(content.text) } : content, opts), spyOpts.sendTimeoutMs);
    markSent(r?.key?.id);
    return r;
  } catch (e) { console.log('[SPY] gagal kirim pesan:', e?.message || e); return null; }
}
const enqueue = (room, fn) => (room.chain = room.chain.then(fn).catch((e) => console.log('[SPY] error:', e?.message || e)));

function clearTimer(room) { if (room.timer) { clearTimeout(room.timer); room.timer = null; } }
function setTimer(room, ms, fn) {
  clearTimer(room);
  room.timer = setTimeout(() => { room.timer = null; enqueue(room, fn); }, ms);
  room.timer.unref?.();
}
function endRoom(room) {   // satu-satunya jalan menutup room: state & timer dibersihkan di sini
  room.phase = 'ended'; clearTimer(room);
  for (const [id, ref] of pollIndex) if (ref.room === room) pollIndex.delete(id);
  if (rooms.get(room.chat) === room) rooms.delete(room.chat);
}
function touchLobby(room) {
  setTimer(room, spyOpts.lobbyIdleMinutes * 60_000, async () => {
    if (room.phase !== 'lobby') return;
    endRoom(room);
    await say(room.sock, room.chat, { text: box('🕵️ SPY', [`Room ${room.id} ditutup otomatis (tidak ada aktivitas).`, `Buat lagi dengan ${P(room)}spycreate.`]) });
  });
}

const playersList = (room, { marks = false } = {}) => room.players.map((p, i) => `${i + 1}. ${p.name}${p.key === room.hostKey ? ' 👑' : ''}${marks && p.done ? ' ✅' : ''}`);
const mentionsOf = (list) => uniq(list.map((p) => p.mention).filter(Boolean));

/* ------------------------------------------------------------------ panduan */
export function guideText(prefix = '.') {
  const p = prefix;
  return box('🕵️ GAME SPY', [
    'Tebak siapa Spy di antara kalian!',
    '',
    '📖 Cara main',
    `• Minimal ${spyOpts.minPlayers}, maksimal ${spyOpts.maxPlayers} pemain, 1 Spy.`,
    '• Semua dapat KATA lewat DM bot — tanpa info role.',
    '• Tidak ada yang tahu dirinya Spy atau Human. Kata mayoritas sama, 1 pemain dapat kata mirip.',
    '• Dari clue pemain lain, cari siapa yang katanya beda!',
    `• ${spyOpts.rounds} ronde: tiap pemain beri 1 clue per ronde.`,
    '• Jangan sebut katamu langsung & clue tidak boleh sama.',
    `• Lalu voting ${spyOpts.voteSeconds} detik lewat POLING di DM bot (hanya pemain yang dihitung).`,
    `• Spy lolos (atau voting SERI): Spy +${money(spyOpts.rewardSpy)} Money.`,
    `• Spy tertangkap: tiap Human +${money(spyOpts.rewardHuman)} Money.`,
    '',
    '⌨️ Command',
    `${p}spycreate — buat room (kamu jadi host)`,
    `${p}spyjoin — gabung room grup ini`,
    `${p}spystart — host mulai game (min ${spyOpts.minPlayers} pemain)`,
    `${p}spyc <clue> — kirim clue (di grup atau DM bot)`,
    `${p}spyvote <nomor> — cadangan bila poling DM tidak muncul`,
    `${p}spyroom — lihat status room`,
    `${p}spybatal — host tutup room / peserta keluar (sebelum mulai)`,
    `${p}spystop — admin grup: paksa tutup room macet`,
    '',
    '⚖️ Voting seri = tidak ada yang tertuduh, Spy menang.',
    '💡 Kirim clue lewat DM bot supaya kata tidak terbaca orang lain.',
    '⚠️ Pastikan DM dari bot bisa masuk (chat bot sekali bila perlu).',
  ]);
}

/* ------------------------------------------------------------------ buat / gabung / batal */
export async function createRoom(ctx) {
  if (!ctx.isGroup) return rep(ctx, '⚠️ Game SPY hanya bisa dimainkan di grup.');
  if (getGameConfig().enabled === false) return rep(ctx, '⚠️ Fitur Game Center sedang dinonaktifkan.');
  try { loadPairs(); } catch (e) { return rep(ctx, `⚠️ Database game bermasalah: ${e.message}`); }
  const ids = idsOf(ctx);
  const existing = rooms.get(ctx.jid);
  if (existing) return rep(ctx, `⚠️ Grup ini sudah punya room aktif (${existing.id}). Gabung dengan ${P(existing)}spyjoin, atau minta host ${P(existing)}spybatal.`);
  const other = roomOfPlayer(ids);
  if (other) return rep(ctx, `⚠️ Kamu masih terdaftar di room SPY ${other.id}${other.chat === ctx.jid ? '' : ' di grup lain'}. Selesaikan atau keluar dulu.`);
  let id; do { id = `SPY-${[...crypto.randomBytes(4)].map((b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('')}`; } while ([...rooms.values()].some((r) => r.id === id));
  const host = { key: uKey(ids), ids, name: findProfile(ids)?.name || ctx.pushName || userPart(ids[0]), mention: ctx.senderMention || bestJid(ids), no: 0, role: null, word: null };
  const room = { id, chat: ctx.jid, sock: ctx.sock, prefix: ctx.prefix || '.', hostKey: host.key, players: [host], phase: 'lobby', round: 0, clues: {}, used: new Set(), votes: new Map(), pair: null, spyKey: null, createdAt: Date.now(), timer: null, chain: Promise.resolve(), rewarded: false, sessionId: '' };
  rooms.set(ctx.jid, room);
  touchLobby(room);
  return rep(ctx, box('🕵️ ROOM SPY DIBUAT', [
    `ID Room: ${id}`, `Host: ${host.name} 👑`, `Pemain: 1/${spyOpts.maxPlayers} (min ${spyOpts.minPlayers})`, '',
    `Gabung: ${P(room)}spyjoin`,
    `Mulai (host): ${P(room)}spystart`,
    `Batal: ${P(room)}spybatal`, '',
    `Panduan: ${P(room)}spy`,
  ]), { mentions: [host.mention] });
}

export async function joinRoom(ctx) {
  if (!ctx.isGroup) return rep(ctx, '⚠️ Gabung room SPY lewat grup tempat room dibuat.');
  const room = rooms.get(ctx.jid);
  const want = String(ctx.text || '').trim().toUpperCase();
  if (!room) {
    if (want.startsWith('SPY-')) return rep(ctx, '⚠️ Room itu tidak ada di grup ini. Room hanya bisa dimasuki dari grup tempat ia dibuat.');
    return rep(ctx, `⚠️ Belum ada room SPY di grup ini. Buat dengan ${ctx.prefix || '.'}spycreate.`);
  }
  if (want && want !== room.id) return rep(ctx, `⚠️ ID room tidak cocok. Room grup ini: ${room.id}. Room dari grup lain tidak bisa dimasuki.`);
  const ids = idsOf(ctx);
  if (playerOf(room, ids)) return rep(ctx, '⚠️ Kamu sudah bergabung di room ini.');
  if (room.phase === 'starting') return rep(ctx, '⚠️ Game sedang dimulai, tunggu sebentar.');
  if (room.phase !== 'lobby') return rep(ctx, '⚠️ Permainan sudah berjalan, tidak bisa bergabung.');
  const other = roomOfPlayer(ids);
  if (other) return rep(ctx, `⚠️ Kamu masih terdaftar di room SPY ${other.id} di grup lain. Keluar dulu dari sana.`);
  if (ctx.meta?.participants?.length && !findParticipant(ctx.meta, ids)) return rep(ctx, '⚠️ Kamu harus menjadi anggota grup ini untuk bergabung.');
  if (room.players.length >= spyOpts.maxPlayers) return rep(ctx, `⚠️ Room penuh (maksimal ${spyOpts.maxPlayers} pemain).`);
  const p = { key: uKey(ids), ids, name: findProfile(ids)?.name || ctx.pushName || userPart(ids[0]), mention: ctx.senderMention || bestJid(ids), no: 0, role: null, word: null };
  room.players.push(p);
  touchLobby(room);
  const n = room.players.length;
  return rep(ctx, box('🕵️ BERGABUNG', [
    `${p.name} masuk room ${room.id}`, '',
    ...playersList(room), '',
    `Pemain: ${n}/${spyOpts.maxPlayers}`,
    n >= spyOpts.minPlayers ? `✅ Cukup pemain — host bisa ${P(room)}spystart` : `Butuh ${spyOpts.minPlayers - n} pemain lagi untuk mulai.`,
  ]), { mentions: [p.mention] });
}

export async function cancelRoom(ctx) {   // .spybatal
  const ids = idsOf(ctx);
  const room = ctx.isGroup ? rooms.get(ctx.jid) : roomOfPlayer(ids);
  if (!room) return rep(ctx, `⚠️ Tidak ada room SPY${ctx.isGroup ? ' di grup ini' : ''}.`);
  const me = playerOf(room, ids);
  if (!me) return rep(ctx, '⚠️ Kamu bukan peserta room ini.');
  if (room.phase !== 'lobby') return rep(ctx, room.phase === 'starting'
    ? '⚠️ Kata sedang dibagikan, tunggu sebentar.'
    : `⚠️ Permainan sedang berjalan dan tidak bisa dibatalkan dengan ${P(room)}spybatal. Selesaikan sampai voting.${ctx.isGroup ? ` (Kalau macet, admin grup bisa ${P(room)}spystop.)` : ''}`);
  if (me.key === room.hostKey) {
    endRoom(room);
    return rep(ctx, box('🕵️ ROOM DITUTUP', [`Host menutup room ${room.id}.`, `Buat baru dengan ${P(room)}spycreate.`]));
  }
  room.players = room.players.filter((p) => p !== me);
  touchLobby(room);
  return rep(ctx, box('🕵️ KELUAR ROOM', [`${me.name} keluar dari room ${room.id}.`, '', ...playersList(room), '', `Pemain: ${room.players.length}/${spyOpts.maxPlayers}`]), { mentions: [me.mention] });
}

export async function forceStop(ctx) {   // .spystop — admin grup / owner bot
  const room = rooms.get(ctx.jid);
  if (!room) return rep(ctx, '⚠️ Tidak ada room SPY di grup ini.');
  const playing = room.phase !== 'lobby';
  const reveal = playing && room.pair ? revealLines(room) : [];
  endRoom(room);
  return rep(ctx, box('🕵️ ROOM DIHENTIKAN', [`Room ${room.id} dihentikan oleh admin.`, ...(reveal.length ? ['', 'Game dibatalkan tanpa hadiah.', ...reveal] : [])]));
}

export async function roomInfo(ctx) {
  const ids = idsOf(ctx);
  const room = ctx.isGroup ? rooms.get(ctx.jid) : roomOfPlayer(ids);
  if (!room) return rep(ctx, `⚠️ Tidak ada room SPY${ctx.isGroup ? ' di grup ini' : ' untukmu'}. Buat dengan ${ctx.prefix || '.'}spycreate.`);
  const phase = { lobby: 'Menunggu pemain', starting: 'Membagikan kata', clue: `Ronde ${room.round}/${spyOpts.rounds} (clue)`, vote: 'Voting' }[room.phase] || room.phase;
  const lines = [`ID Room: ${room.id}`, `Status: ${phase}`, `Host: ${room.players.find((p) => p.key === room.hostKey)?.name || '-'}`, '', ...playersList(room, { marks: room.phase === 'clue' })];
  if (room.phase === 'clue') { const need = room.players.filter((p) => !p.done); lines.push('', `Belum clue: ${need.length ? need.map((p) => p.name).join(', ') : '-'}`); }
  if (room.phase === 'vote') lines.push('', `Suara masuk: ${room.votes.size}/${room.players.length}`);
  return rep(ctx, box('🕵️ STATUS ROOM', lines));
}

/* ------------------------------------------------------------------ mulai game */
function wordText(room, p) {   // sengaja TANPA role: pemain tidak tahu dirinya Spy atau Human
  return box('🔤 KATA KAMU', [
    `Room: ${room.id}`,
    `Kategori: ${room.pair.kategori || '-'}`,
    `Kata kamu: *${p.word}*`,
    '',
    'Tidak ada yang tahu siapa Spy — termasuk dirimu. Katamu bisa sama dengan mayoritas, bisa juga beda tipis.',
    'Beri clue yang berkaitan dengan katamu, simak clue pemain lain, lalu cari siapa yang katanya berbeda!',
    '',
    `Kirim clue: ${P(room)}spyc <clue> (boleh di sini)`,
    'Saat voting, poling pilihan akan dikirim ke DM ini.',
    'Jangan sebut katamu langsung & jangan perlihatkan pesan ini.',
  ]);
}

async function sendWordDM(room, p) {
  const jid = dmJid(p);
  if (!jid) return false;
  const text = moraStyle(wordText(room, p));
  try { const r = await withTimeout(room.sock.sendMessage(jid, { text }), spyOpts.dmTimeoutMs); if (r) { markSent(r?.key?.id); return true; } } catch (e) { console.log(`[SPY] DM gagal ke ${userPart(jid)}: ${e?.message || e}`); }
  return false;
}

function resetRoles(room) { room.pair = null; room.spyKey = null; for (const p of room.players) { p.role = null; p.word = null; p.no = 0; p.done = false; } }

export async function startRoom(ctx) {
  const room = rooms.get(ctx.jid);
  if (!room) return rep(ctx, `⚠️ Belum ada room SPY. Buat dengan ${ctx.prefix || '.'}spycreate.`);
  const me = playerOf(room, idsOf(ctx));
  if (!me || me.key !== room.hostKey) return rep(ctx, '⚠️ Hanya host room yang bisa memulai game.');
  if (room.phase === 'starting') return rep(ctx, '⚠️ Kata sedang dibagikan, tunggu sebentar.');
  if (room.phase !== 'lobby') return rep(ctx, '⚠️ Permainan sudah berjalan.');
  if (room.players.length < spyOpts.minPlayers) return rep(ctx, `⚠️ Minimal ${spyOpts.minPlayers} pemain. Sekarang baru ${room.players.length}.`);
  try { loadPairs(); } catch (e) { return rep(ctx, `⚠️ Database game bermasalah: ${e.message}`); }
  room.phase = 'starting'; clearTimer(room); room.sock = ctx.sock; room.prefix = ctx.prefix || room.prefix;
  try {
    // 1) semua pemain harus masih anggota grup
    const meta = await getMeta(ctx.sock, room.chat, true).catch(() => null);
    if (meta?.participants?.length) {
      const absent = room.players.filter((p) => !findParticipant(meta, p.ids));
      if (absent.length) {
        room.players = room.players.filter((p) => !absent.includes(p));
        await say(ctx.sock, room.chat, { text: `⚠️ ${absent.map((p) => p.name).join(', ')} bukan anggota grup lagi dan dikeluarkan dari room.` });
      }
    }
    if (room.players.some((p) => p.left)) room.players = room.players.filter((p) => !p.left);
    if (!room.players.some((p) => p.key === room.hostKey)) { endRoom(room); return say(ctx.sock, room.chat, { text: 'Host tidak lagi di grup. Room ditutup.' }); }
    if (room.players.length < spyOpts.minPlayers) {
      room.phase = 'lobby'; touchLobby(room);
      return rep(ctx, `⚠️ Pemain kurang dari ${spyOpts.minPlayers} (sekarang ${room.players.length}). Tunggu pemain lain ${P(room)}spyjoin.`);
    }
    // 2) pilih kata & Spy secara acak (Host ikut diundi)
    room.pair = pickPair(room.chat);
    const spyIdx = rint(room.players.length);
    room.players.forEach((p, i) => { p.no = i + 1; p.role = i === spyIdx ? 'spy' : 'human'; p.word = i === spyIdx ? room.pair.spy : room.pair.human; p.done = false; });
    room.spyKey = room.players[spyIdx].key;
    // 3) kirim DM kata ke semua pemain; satu saja gagal = game tidak dilanjutkan
    const delivered = [], failed = [];
    for (const p of room.players) {
      (await sendWordDM(room, p) ? delivered : failed).push(p);
      await sleep(spyOpts.dmDelayMs);
    }
    const gone = room.players.filter((p) => p.left);
    if (failed.length || gone.length) {
      const stay = room.players.filter((p) => !p.left);
      for (const p of delivered.filter((x) => !x.left)) { const j = dmJid(p); if (j) await say(ctx.sock, j, { text: '🕵️ SPY: pembagian kata dibatalkan karena ada pemain yang tidak bisa dihubungi. Abaikan kata tadi, tunggu host mengulang.' }); }
      resetRoles(room); room.players = stay; room.phase = 'lobby'; touchLobby(room);
      const lines = [];
      if (failed.length) lines.push(`DM gagal terkirim ke: ${failed.filter((p) => !p.left).map((p) => p.name).join(', ') || '-'}`, 'Mereka perlu mengirim pesan ke bot lewat chat pribadi (mis. ketik .spy), lalu host ulangi start.');
      if (gone.length) lines.push(`Keluar grup: ${gone.map((p) => p.name).join(', ')}`);
      return say(ctx.sock, room.chat, { text: box('⚠️ GAME BELUM DIMULAI', ['Pembagian kata dibatalkan agar adil.', ...lines, '', `Pemain tersisa: ${room.players.length}`, `Ulangi dengan ${P(room)}spystart bila sudah siap.`]), mentions: mentionsOf(failed) });
    }
    // 4) mulai ronde 1
    room.sessionId = `spy-${room.id}-${Date.now().toString(36)}`;
    room.phase = 'clue'; room.round = 1; room.used = new Set(); room.clues = Object.fromEntries(Array.from({ length: spyOpts.rounds }, (_, i) => [i + 1, {}])); room.votes = new Map(); room.rewarded = false;
    setTimer(room, spyOpts.clueSeconds * 1000, () => roundTimeout(room, 1));
    return say(ctx.sock, room.chat, { text: box('🕵️ SPY DIMULAI', [
      `Room ${room.id} · ${room.players.length} pemain`,
      '✅ Kata sudah dikirim lewat DM bot. Cek DM-mu! (Tidak ada info role — semua tebak-tebakan.)', '',
      ...playersList(room), '',
      `📝 RONDE 1/${spyOpts.rounds}`,
      `Kirim 1 clue: ${P(room)}spyc <clue>`,
      '• Berkaitan dengan katamu, tapi jangan sebut katanya.',
      '• Clue tidak boleh sama dengan clue yang sudah dipakai.',
      '• Disarankan kirim lewat DM bot agar aman.',
      `⏱️ Batas waktu ronde: ${Math.round(spyOpts.clueSeconds / 60 * 10) / 10} menit`,
    ]), mentions: mentionsOf(room.players) });
  } catch (e) {
    console.log('[SPY] gagal memulai:', e?.message || e);
    if (room.phase === 'starting') { resetRoles(room); room.phase = 'lobby'; touchLobby(room); }
    return rep(ctx, '⚠️ Terjadi kesalahan saat memulai game. Coba ulangi start.');
  }
}

/* ------------------------------------------------------------------ clue */
function wordBlocked(clue, word) {
  const c = ` ${normalize(clue)} `, w = normalize(word);
  if (!w) return false;
  return c.includes(` ${w} `) || c.replace(/\s/g, '') === w.replace(/\s/g, '');
}
const clueLines = (room, upTo = spyOpts.rounds) => {
  const out = [];
  for (let r = 1; r <= upTo; r++) {
    out.push(`RONDE ${r}`);
    for (const p of room.players) { const c = room.clues[r]?.[p.key]; out.push(`• ${p.name}: ${c ? c.text : '—'}`); }
  }
  return out;
};

function findRoomFor(ctx) {
  const ids = idsOf(ctx);
  if (ctx.isGroup) {
    const here = rooms.get(ctx.jid);
    if (here && playerOf(here, ids)) return { room: here, me: playerOf(here, ids) };
    const other = roomOfPlayer(ids);
    if (other) return { error: `⚠️ Kamu terdaftar di room SPY ${other.id} grup lain. Kirim lewat DM bot atau dari grup room-mu.` };
    return { error: here ? '⚠️ Kamu bukan peserta room SPY di grup ini.' : `⚠️ Belum ada room SPY. Buat dengan ${ctx.prefix || '.'}spycreate.` };
  }
  const room = roomOfPlayer(ids);
  if (!room) return { error: '⚠️ Kamu tidak sedang berada di room SPY mana pun.' };
  return { room, me: playerOf(room, ids) };
}

export async function submitClue(ctx, raw) {
  const found = findRoomFor(ctx);
  if (found.error) return rep(ctx, found.error);
  const { room, me } = found;
  if (room.phase === 'lobby' || room.phase === 'starting') return rep(ctx, '⚠️ Game belum dimulai.');
  if (room.phase === 'vote') return rep(ctx, `⚠️ Tahap clue sudah selesai. Saatnya voting: ${P(room)}spyvote <nomor>`);
  if (room.phase !== 'clue') return rep(ctx, '⚠️ Game sudah selesai.');
  const clue = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (!clue) return rep(ctx, `⚠️ Clue wajib diisi. Contoh: ${P(room)}spyc tempat tidur`);
  if (clue.length > spyOpts.maxClueLength) return rep(ctx, `⚠️ Clue terlalu panjang (maksimal ${spyOpts.maxClueLength} karakter).`);
  const norm = normalize(clue);
  if (!norm) return rep(ctx, '⚠️ Clue harus berisi huruf atau angka.');
  const round = room.round;
  if (room.clues[round][me.key]) return rep(ctx, `⚠️ Kamu sudah mengirim clue untuk ronde ${round}. Tunggu ronde berikutnya.`);
  if (wordBlocked(clue, me.word)) return rep(ctx, '⚠️ Clue tidak boleh menyebut katamu secara langsung. Beri clue lain.');
  if (room.used.has(norm)) return rep(ctx, '⚠️ Clue itu sudah dipakai di permainan ini. Beri clue lain.');
  // dicatat SEKARANG (sinkron) supaya kiriman ganda dari orang yang sama tidak lolos
  room.clues[round][me.key] = { text: clue, norm, at: Date.now() };
  room.used.add(norm);
  me.done = true;
  const doneCount = room.players.filter((p) => p.done).length;
  const total = room.players.length;
  if (!ctx.isGroup) await rep(ctx, '✅ Clue diterima dan diteruskan ke grup.');
  else await ctx.react?.('✅');
  enqueue(room, async () => {
    if (room.phase !== 'clue' || room.round !== round) return;
    await say(room.sock, room.chat, { text: box(`💬 CLUE · RONDE ${round}/${spyOpts.rounds}`, [`${me.name}: *${clue}*`, '', `Progress: ${doneCount}/${total} pemain`]) });
    if (room.players.every((p) => p.done)) await advance(room);
  });
  return true;
}

async function advance(room) {   // dipanggil di dalam antrian room
  if (room.phase !== 'clue') return;
  if (room.round < spyOpts.rounds) {
    room.round++; room.players.forEach((p) => { p.done = false; });
    const r = room.round;
    setTimer(room, spyOpts.clueSeconds * 1000, () => roundTimeout(room, r));
    await say(room.sock, room.chat, { text: box(`📝 RONDE ${r}/${spyOpts.rounds}`, [...clueLines(room, r - 1), '', `Kirim clue baru: ${P(room)}spyc <clue>`, 'Clue harus berbeda dari semua clue sebelumnya.', `⏱️ Batas waktu: ${Math.round(spyOpts.clueSeconds / 60 * 10) / 10} menit`]) });
    return;
  }
  await startVoting(room);
}

async function roundTimeout(room, round) {
  if (room.phase !== 'clue' || room.round !== round) return;
  const late = room.players.filter((p) => !p.done);
  if (late.length) await say(room.sock, room.chat, { text: box('⏰ WAKTU RONDE HABIS', [`Dilewati (tidak kirim clue): ${late.map((p) => p.name).join(', ')}`]), mentions: mentionsOf(late) });
  await advance(room);
}

/* ------------------------------------------------------------------ voting */
const shaOf = (t) => crypto.createHash('sha256').update(Buffer.from(t)).digest('hex');

/** Kirim poling pilihan Spy ke DM satu pemain (daftar = semua pemain lain). return true bila terkirim. */
async function sendVotePoll(room, p) {
  const jid = dmJid(p);
  if (!jid) return false;
  const targets = room.players.filter((x) => x.key !== p.key);
  const values = targets.map((t) => `${t.no}. ${t.name}`.slice(0, 60));
  try {
    const r = await withTimeout(room.sock.sendMessage(jid, { poll: { name: `🕵️ Siapa Spy-nya? (${room.id})`.slice(0, 100), values, selectableCount: 1 } }), spyOpts.dmTimeoutMs);
    if (!r?.key?.id) return false;
    markSent(r.key.id);
    pollIndex.set(r.key.id, { room, player: p, pollMsg: r, hashes: new Map(values.map((v, i) => [shaOf(v), targets[i].key])) });
    return true;
  } catch (e) { console.log(`[SPY] poling gagal ke ${userPart(jid)}: ${e?.message || e}`); return false; }
}

async function startVoting(room) {
  room.phase = 'vote'; room.votes = new Map();
  setTimer(room, spyOpts.voteSeconds * 1000, () => finishVote(room));
  await say(room.sock, room.chat, { text: box('🗳️ VOTING SPY', [
    ...clueLines(room), '',
    `Siapa Spy-nya? Waktu: ${spyOpts.voteSeconds} detik.`, '',
    ...room.players.map((p) => `${p.no}. ${p.name}`), '',
    '📩 Poling voting dikirim lewat DM bot ke setiap pemain.',
    '• Hanya suara pemain yang ikut main yang dihitung.',
    '• 1 orang 1 suara, tidak boleh memilih diri sendiri.',
    '• Pilihan bisa diganti di poling sampai waktu habis.',
    `• Poling tidak muncul? Ketik ${P(room)}spyvote <nomor> (grup atau DM bot).`,
    '• Role & kata baru diungkap setelah voting selesai.',
    '• Seri = tidak ada yang tertuduh → Spy menang.',
  ]) });
  const failed = [];
  for (const p of room.players) {
    if (room.phase !== 'vote') return;
    if (!(await sendVotePoll(room, p))) failed.push(p);
    await sleep(spyOpts.dmDelayMs);
  }
  if (failed.length && room.phase === 'vote') await say(room.sock, room.chat, { text: box('⚠️ POLING TIDAK TERKIRIM', [`Poling gagal masuk DM: ${failed.map((p) => p.name).join(', ')}`, `Pilih lewat ${P(room)}spyvote <nomor> (lihat daftar nomor di atas).`]), mentions: mentionsOf(failed) });
}

/** Catat / ubah / tarik suara satu pemain. announce: umumkan progres ke grup. Semua suara sudah masuk -> hasil langsung keluar. */
function applyVote(room, me, targetKey, { announce = true } = {}) {
  if (room.phase !== 'vote') return false;
  if (targetKey && (!room.players.some((p) => p.key === targetKey) || targetKey === me.key)) return false;
  const had = room.votes.has(me.key);
  if (targetKey) room.votes.set(me.key, targetKey); else room.votes.delete(me.key);   // sinkron: tidak bisa dobel
  const n = room.votes.size, total = room.players.length;
  enqueue(room, async () => {
    if (room.phase !== 'vote') return;
    if (announce && targetKey && !had) await say(room.sock, room.chat, { text: `🗳️ ${me.name} sudah memberikan suara (${n}/${total}).` });
    if (room.votes.size >= room.players.length) await finishVote(room);
  });
  return true;
}

/**
 * Pesan masuk berisi suara poling (pollUpdateMessage) untuk poling Spy di DM? Dekripsi, lalu catat untuk pemain pemilik poling.
 * return true bila pesan ini milik poling Spy (dipakai handler agar tidak diteruskan ke vote kick).
 */
export function recordSpyPollVote(sock, m) {
  const pu = normalizeMessageContent(m?.message)?.pollUpdateMessage;
  if (!pu) return false;
  const ck = pu.pollCreationMessageKey;
  const ref = ck?.id ? pollIndex.get(ck.id) : null;
  if (!ref) return false;
  const { room, player } = ref;
  if (room.phase !== 'vote' || !room.players.includes(player)) return true;
  const secret = ref.pollMsg?.message?.messageContextInfo?.messageSecret;
  if (!secret || !pu.vote) return true;
  const me = uniq([sock.user?.id, sock.user?.lid, sock.authState?.creds?.me?.id, sock.authState?.creds?.me?.lid]).map((x) => { try { return jidNormalizedUser(x); } catch { return x; } });
  const voters = uniq([m.key.participantAlt, m.key.participant, m.key.remoteJidAlt, m.key.remoteJid]);
  for (const creator of me) for (const voter of voters) {
    try {
      const vote = decryptPollVote(pu.vote, { pollEncKey: secret, pollCreatorJid: creator, pollMsgId: ck.id, voterJid: voter });
      const picked = (vote.selectedOptions || []).map((b) => Buffer.from(b).toString('hex'))[0];
      applyVote(room, player, picked ? ref.hashes.get(picked) || null : null);   // kosong = suara ditarik
      return true;
    } catch { /* kombinasi id lain */ }
  }
  return true;
}

export async function submitVote(ctx, arg) {
  const found = findRoomFor(ctx);
  if (found.error) return rep(ctx, found.error);
  const { room, me } = found;
  if (room.phase !== 'vote') return rep(ctx, room.phase === 'clue' ? '⚠️ Voting belum dibuka. Selesaikan dulu 2 ronde clue.' : '⚠️ Tidak ada voting yang sedang berjalan.');
  if (room.votes.has(me.key)) return rep(ctx, '⚠️ Kamu sudah memberikan suara. Mau mengganti? Ubah pilihanmu di poling DM sebelum waktu habis.');
  let target = null;
  const s = String(arg ?? '').trim().replace(/^@/, '');
  if (ctx.mentioned?.length) target = room.players.find((p) => same(p.ids, ctx.mentioned) || ctx.mentioned.includes(p.mention));
  if (!target && /^\d{1,2}$/.test(s)) target = room.players.find((p) => p.no === Number(s));
  if (!target && /^\d{6,}$/.test(s)) target = room.players.find((p) => p.ids.some((i) => userPart(i) === s));
  if (!s && !target) return rep(ctx, `⚠️ Pilih nomor tersangka. Contoh: ${P(room)}spyvote 2`);
  if (!target) return rep(ctx, `⚠️ Pilihan tidak valid. Gunakan nomor 1-${room.players.length} sesuai daftar voting.`);
  if (target.key === me.key) return rep(ctx, '⚠️ Tidak boleh memilih diri sendiri.');
  applyVote(room, me, target.key, { announce: !ctx.isGroup });
  const n = room.votes.size, total = room.players.length;
  if (!ctx.isGroup) return rep(ctx, '✅ Suaramu tercatat (rahasia sampai voting selesai).');
  return rep(ctx, `🗳️ Suara ${me.name} tercatat (${n}/${total}).`, { mentions: [me.mention] });
}

const revealLines = (room) => {
  const spy = room.players.find((p) => p.key === room.spyKey);
  return [`🕵️ Spy: ${spy?.name || '-'}`, `👤 Kata Human: ${room.pair?.human}`, `🕵️ Kata Spy: ${room.pair?.spy}`];
};

async function finishVote(room) {
  if (room.phase !== 'vote') return;
  endRoom(room);   // dikunci dulu: hasil & hadiah hanya diproses sekali
  const counts = new Map(room.players.map((p) => [p.key, 0]));
  for (const t of room.votes.values()) if (counts.has(t)) counts.set(t, counts.get(t) + 1);
  const ranking = [...room.players].sort((a, b) => counts.get(b.key) - counts.get(a.key) || a.no - b.no);
  const top = counts.get(ranking[0].key);
  const spy = room.players.find((p) => p.key === room.spyKey);
  const voteLines = ranking.map((p) => `${p.no}. ${p.name} — ${counts.get(p.key)} suara`);
  let accused = null; const notes = [];
  if (top === 0) notes.push('Tidak ada yang memberikan suara, jadi tidak ada yang dituduh.');
  else {
    const tied = ranking.filter((p) => counts.get(p.key) === top);
    if (tied.length === 1) accused = tied[0];
    else notes.push(`⚖️ Suara tertinggi SERI (${top} suara): ${tied.map((p) => p.name).join(', ')}.`, 'Seri = tidak ada yang berhasil dituduh → Spy tidak tertangkap.');
  }
  const caught = !!accused && accused.key === spy.key;
  const winners = caught ? room.players.filter((p) => p.key !== spy.key) : [spy];
  const amount = caught ? spyOpts.rewardHuman : spyOpts.rewardSpy;
  // hadiah: sekali per room (room.rewarded) dan sekali per akun (addGameReward menyimpan sessionId)
  const payLines = [];
  if (!room.rewarded) {
    room.rewarded = true;
    for (const p of winners) {
      const paid = addGameReward(p.ids, room.sessionId, amount, 0);
      payLines.push(`• ${p.name} — ${paid ? `+${money(amount)} Money` : 'tanpa hadiah (belum terdaftar)'}`);
    }
    try { saveNow('user/profiles'); } catch (e) { console.log('[SPY] gagal menyimpan Money:', e?.message || e); }
  }
  await say(room.sock, room.chat, { text: box('🕵️ HASIL VOTING SPY', [
    ...voteLines, '', ...notes, ...(notes.length ? [''] : []),
    accused ? `Tertuduh: ${accused.name}` : 'Tertuduh: tidak ada',
    '', ...revealLines(room), '',
    caught ? '🎉 SPY TERTANGKAP! Tim HUMAN menang.' : '😈 SPY LOLOS! Spy menang.',
    '', `💰 Hadiah (${caught ? 'tiap Human' : 'Spy'} ${money(amount)} Money)`, ...payLines, '',
    `Main lagi: ${P(room)}spycreate`,
  ]), mentions: mentionsOf(winners) });
}

/* ------------------------------------------------------------------ pemain keluar grup */
export async function onMemberLeft(chat, idsList = []) {
  const room = rooms.get(chat);
  if (!room || room.phase === 'ended') return;
  for (const ids of idsList) {
    const p = playerOf(room, ids);
    if (!p) continue;
    if (room.phase === 'starting') { p.left = true; continue; }
    if (room.phase === 'lobby') {
      if (p.key === room.hostKey) { endRoom(room); return say(room.sock, chat, { text: box('🕵️ ROOM DITUTUP', [`Host (${p.name}) keluar grup. Room ${room.id} ditutup.`]) }); }
      room.players = room.players.filter((x) => x !== p);
      await say(room.sock, chat, { text: `🕵️ ${p.name} keluar grup dan dikeluarkan dari room (${room.players.length}/${spyOpts.maxPlayers}).` });
      continue;
    }
    // sedang main (clue / voting)
    if (p.key === room.spyKey) {
      const lines = revealLines(room);
      endRoom(room);
      return say(room.sock, chat, { text: box('🕵️ GAME DIBATALKAN', [`Spy (${p.name}) keluar dari grup. Game dibatalkan tanpa hadiah.`, '', ...lines]) });
    }
    room.players = room.players.filter((x) => x !== p);
    for (const [voter, target] of [...room.votes]) if (voter === p.key || target === p.key) room.votes.delete(voter);   // yang memilih pemain ini boleh vote lagi
    if (room.players.length < 3) {
      const lines = revealLines(room);
      endRoom(room);
      return say(room.sock, chat, { text: box('🕵️ GAME DIBATALKAN', [`${p.name} keluar dan pemain tersisa terlalu sedikit. Game dibatalkan tanpa hadiah.`, '', ...lines]) });
    }
    await say(room.sock, chat, { text: `🕵️ ${p.name} keluar grup dan dikeluarkan dari game (${room.players.length} pemain tersisa).` });
    if (room.phase === 'clue' && room.players.every((x) => x.done)) enqueue(room, () => advance(room));
  }
}

/* ------------------------------------------------------------------ tes / pemeliharaan */
export const spyState = { rooms, recentPairs, pollIndex };
export function resetSpy() { for (const r of rooms.values()) clearTimer(r); rooms.clear(); recentPairs.clear(); pollIndex.clear(); pairsCache = null; }
