/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Adu Anime (.budgetanime) — lelang karakter anime dalam ROOM (2-6 pemain) di grup.
// Alur: host buat room (.budgetanime / .budgetanime3-6) -> pemain ketik `join` -> host ketik `mulai` -> lelang per ronde -> hasil + hadiah.
// Semua pesan bergaya Mora ("> " di tiap baris). State game hanya di memori: restart bot = game hilang, tidak ada kunci tersangkut.
// Data karakter dibaca lewat lib/aduanime.js (Database/aduanime.db, hanya dibaca).
import crypto from 'crypto';
import { findProfile, addGameReward, ensureUser } from './shim.js';
import { expandIds } from './shim.js';
import { featureOn } from './shim.js';
import { sameUser, userPart, uniq } from './shim.js';
import { squareImage } from './gameimg.js';
import { markSent } from '../../modul/Log/sent.js';
import { card } from './shim.js';
import { startCard } from './shim.js';
import { resultCollage, plainName } from './aducanvas.js';
import { statusQuote } from './shim.js';
import { settings } from './shim.js';
import { config } from './shim.js';
import { registerProbe, otherActive, GAME_LABEL } from './adubusy.js';
import { OPTS, parseSettings, pickCharacters, captionOf, defaultRounds, stars, sumCombat, rupiah } from './aduanime.js';

/** Pengaturan waktu (boleh diubah tes). Timer bid ada di OPTS.bidSeconds / OPTS.firstBidSeconds (lib/aduanime.js). */
export const budgetOpts = {
  idleMinutes: 5,         // game yang sedang berjalan tanpa aktivitas ditutup otomatis
  lobbyEmptySeconds: 60,  // room hanya berisi host: ditutup setelah 60 detik
  lobbyJoinedSeconds: 180, // sudah ada pemain lain tapi host belum mulai: ditutup setelah 3 menit
  stepMs: 700,            // jeda tiap tahap animasi "Lanjut ronde N"
  sendTimeoutMs: 20_000,
  tickMs: 1000,           // seberapa sering pesan hitung mundur diperbarui
};
/** Pengganti fungsi luar supaya tes tidak butuh internet. */
export const hooks = { squareImage, startCard, resultCollage };

const games = new Map();   // jid grup -> game
registerProbe('budgetanime', (jid) => { const g = games.get(jid); return !!g && !g.dead; });
const JOIN_WORDS = ['join', 'gabung'];
const START_WORDS = ['mulai', 'start'];

/* ------------------------------------------------------------------ util */
const sleep = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());
const tagOf = (p) => `@${userPart(p.mention)}`;
const q = (...lines) => lines.map((l) => (l === '' ? '> ⠀' : `> ${l}`)).join('\n');
const mentionsOf = (game) => uniq(game.players.map((p) => p.mention));
const alive = (g) => !g.dead && games.get(g.jid) === g;

function withTimeout(promise, ms) {
  let t;
  const timeout = new Promise((_, rej) => { t = setTimeout(() => rej(new Error('timeout')), ms); t.unref?.(); });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(t));
}

/** Semua id pengirim (nomor + LID) supaya cocok di grup maupun setelah pemetaan LID. */
function idsOf(ctxIds = []) {
  const base = uniq(ctxIds);
  return uniq([...expandIds(base), ...(findProfile(base)?.ids || [])]);
}
const indexOfPlayer = (game, ids) => game.players.findIndex((p) => sameUser(p.ids, ids));
const newPlayer = (ctx, ids) => ({ ids, mention: ctx.senderMention || ctx.sender.jid, saldo: 0, won: [] });

/** Kirim pesan; tidak pernah melempar error. */
async function say(game, content, opts) {
  try {
    const r = await withTimeout(game.sock.sendMessage(game.jid, content, opts), budgetOpts.sendTimeoutMs);
    markSent(r?.key?.id);
    return r;
  } catch (e) { console.log('[BUDGETANIME] gagal kirim pesan:', e?.message || e); return null; }
}
const enqueue = (game, fn) => (game.chain = game.chain.then(fn).catch((e) => console.log('[BUDGETANIME] error:', e?.message || e)));

function clearTimer(game) {
  if (game.timer) { clearTimeout(game.timer); game.timer = null; }
  if (game.ticker) { clearInterval(game.ticker); game.ticker = null; }
}

/* ------------------------------------------------------------------ pesan penawaran + hitung mundur */
function liveText(game, status) {
  const p = game.top ? game.players[game.top.idx] : null;
  const left = Math.max(1, Math.ceil((game.deadline - Date.now()) / 1000));
  return {
    text: q(`Penawaran tertinggi : ${p ? rupiah(game.top.bid) : '-'}`, `Oleh : ${p ? tagOf(p) : 'belum ada'}`, status || `Hitung mundur ${left}..`),
    mentions: p ? [p.mention] : [],
  };
}
/** Edit pesan penawaran ronde ini. Edit diantre berurutan supaya bid terbaru tidak pernah terlewat.
 *  Hitung mundur hanya diperbarui tiap 5 detik (hemat edit, WhatsApp bisa membatasi edit beruntun). */
function renderLive(game, { tick = false } = {}) {
  const live = game.live;
  if (!live || !alive(game) || !game.open) return;
  const left = Math.ceil((game.deadline - Date.now()) / 1000);
  if (tick && (left <= 0 || left % 5 !== 0)) return;
  return editLive(game, live);
}
function editLive(game, live, status) {
  const content = liveText(game, status);   // isi diambil saat ini juga, bukan saat giliran kirim
  live.job = live.job.then(async () => {
    if (!live.key || content.text === live.text) return;
    live.text = content.text;
    await withTimeout(game.sock.sendMessage(game.jid, { ...content, edit: live.key }), 5000);
  }).catch((e) => console.log('[BUDGETANIME] edit penawaran gagal:', e?.message || e));
  return live.job;
}
/** Satu ronde = SATU pesan penawaran. Selanjutnya hanya diedit. */
function sendLive(game) {
  if (game.live?.round === game.round) return;
  const live = game.live = { round: game.round, key: null, text: '', job: null };
  const content = liveText(game);
  live.job = say(game, content).then((r) => { live.key = r?.key || null; live.text = content.text; });
  // bid yang masuk selagi pesan masih terkirim langsung disusulkan
  live.job.then(() => { if (game.live === live && game.top) renderLive(game); });
}
/** Tutup pesan penawaran ronde ini. */
function endLive(game) {
  const live = game.live; game.live = null;
  if (live) editLive(game, live, '⏱️ Waktu habis!');
}
/** Timer lobi: 60 detik selama hanya host di room; begitu ada pemain lain jadi 3 menit (tidak diperpanjang oleh join berikutnya). */
function armLobby(game, { reset = false } = {}) {
  if (game.status !== 'lobby' || game.dead) return;
  const solo = game.players.length < 2;
  const mode = solo ? 'solo' : 'joined';
  if (game.lobbyTimer && game.lobbyMode === mode && !reset) return;
  if (game.lobbyTimer) clearTimeout(game.lobbyTimer);
  const sec = solo ? budgetOpts.lobbyEmptySeconds : budgetOpts.lobbyJoinedSeconds;
  game.lobbyMode = mode; game.lobbyDeadline = Date.now() + sec * 1000;
  game.lobbyTimer = setTimeout(() => {
    game.lobbyTimer = null;
    if (!alive(game) || game.status !== 'lobby') return;
    closeGame(game);
    endRoomCard(game, q(solo ? `⏱️ Room Adu Anime ditutup otomatis (tidak ada yang join dalam ${budgetOpts.lobbyEmptySeconds} detik).` : `⏱️ Room Adu Anime ditutup otomatis (host tidak memulai dalam ${Math.round(budgetOpts.lobbyJoinedSeconds / 60)} menit).`)).catch(() => {});
  }, sec * 1000);
  game.lobbyTimer.unref?.();
}
function clearLobby(game) { if (game.lobbyTimer) { clearTimeout(game.lobbyTimer); game.lobbyTimer = null; } }
function touch(game) {   // pengaman: game berjalan yang diam terlalu lama ditutup otomatis (lobi memakai timer sendiri)
  game.lastActivity = Date.now();
  if (game.status === 'lobby') { if (game.idle) { clearTimeout(game.idle); game.idle = null; } return; }
  if (game.idle) clearTimeout(game.idle);
  game.idle = setTimeout(() => {
    game.idle = null;
    if (!alive(game)) return;
    closeGame(game);
    say(game, { text: q('⏱️ Adu Anime ditutup otomatis (tidak ada aktivitas).') });
  }, budgetOpts.idleMinutes * 60_000);
  game.idle.unref?.();
}
/** Satu-satunya jalan menutup game: state & semua timer dibersihkan di sini. */
function closeGame(game) {
  game.dead = true; game.status = 'done'; game.open = false;
  clearTimer(game);
  if (game.lobbyTimer) { clearTimeout(game.lobbyTimer); game.lobbyTimer = null; }
  if (game.idle) { clearTimeout(game.idle); game.idle = null; }
  if (games.get(game.jid) === game) games.delete(game.jid);
}

/** Baca bid dari teks: 2500 | 2.500 | 3k | 1.5k | 2rb. null = bukan pesan angka. */
export function parseBid(text) {
  const t = String(text ?? '').trim().toLowerCase();
  let m;
  if (/^\d+$/.test(t)) return Number(t);
  if (/^\d{1,3}(?:\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ''));
  if ((m = /^(\d+(?:[.,]\d+)?)\s?(k|rb)$/.exec(t))) return Math.round(Number(m[1].replace(',', '.')) * 1000);
  return null;
}

/* ------------------------------------------------------------------ room */
function roomCard(game) {
  const s = game.settings;
  return card('⚔️ ADU ANIME • ROOM', [
    `Host : ${tagOf(game.players[0])}`,
    `Pemain (${game.players.length}/${game.max}) :`,
    ...game.players.map((p, i) => `${i + 1}. ${tagOf(p)}${i === 0 ? ' 👑' : ''}`), '',
    `Budget : ${rupiah(s.budget)} (saldo khusus game)`, `Ronde : ${game.chars.length}`, `Anime : ${s.anime || 'semua'}`, `Tier : ${s.tier || 'semua'}`,
    `Bid minimal ${rupiah(OPTS.minBid)} • timer ${OPTS.bidSeconds} detik (ronde 1: ${OPTS.firstBidSeconds} detik)`, 'Ketik *all* untuk all-in (pasang semua sisa budget)', '',
    `Ketik *join* untuk masuk • *keluar* untuk keluar`,
    `Host ketik *mulai* (minimal ${OPTS.minPlayers} pemain)`, '',
    game.players.length < OPTS.minPlayers ? `⏳ Menunggu pemain... (${game.players.length}/${game.max})` : `✅ Siap! Menunggu host ketik *mulai* (${game.players.length}/${game.max})`,
    game.players.length < 2 ? `⏱️ Room tutup otomatis jika tidak ada yang join dalam ${budgetOpts.lobbyEmptySeconds} detik` : `⏱️ Room tutup otomatis dalam ${Math.round(budgetOpts.lobbyJoinedSeconds / 60)} menit jika host belum mulai`,
  ]);
}


/** Kartu proses room (foto + judul Mora MD) — satu pesan yang di-EDIT saat ada yang join/keluar, mulai, atau room ditutup. Tanpa kartu (sock tanpa relayMessage / gagal) -> pesan biasa. */
async function showRoom(ctx, game, text, { first = false } = {}) {
  const mentions = mentionsOf(game);
  if (first) {
    game.card = await Promise.resolve(hooks.startCard(ctx, text)).catch(() => null);
    if (game.card) { game.card.mentions = mentions; return game.card.edit(text, { mentions }).catch(() => false); }
    return ctx.send({ text, mentions }, { quoted: ctx.m });
  }
  if (game.card && await game.card.edit(text, { mentions }).catch(() => false)) return true;
  return ctx.send({ text, mentions }, { quoted: ctx.m });
}
/** Ubah kartu room jadi teks penutup (dipakai saat batal / kedaluwarsa / mulai). Kartu tidak ada atau gagal diedit -> pesan biasa. */
async function endRoomCard(game, text) {
  if (game.card && await game.card.edit(text, { mentions: mentionsOf(game) }).catch(() => false)) return true;
  await say(game, { text, mentions: mentionsOf(game) }); return false;
}
/** Ada room Adu Anime yang masih menunggu pemain di grup ini? (handler: ".join" dll lebih dulu daripada command lain bernama sama) */
export const budgetLobbyOpen = (jid) => { const g = games.get(jid); return !!g && !g.dead && g.status === 'lobby'; };

/** .budgetanime (2 pemain) | .budgetanime3 .. .budgetanime6 — teks: [budget] [ronde] [anime] [tier] */
export async function createRoom(ctx, max = 2) {
  const P = ctx.prefix || '.';
  if (!ctx.isGroup) return ctx.reply(q('✧ ⚠️ Adu Anime hanya bisa dimainkan di grup.'));
  max = Math.min(OPTS.maxPlayers, Math.max(OPTS.minPlayers, Number(max) || 2));
  const hostIds = idsOf(ctx.sender.ids);
  if (!findProfile(hostIds) && !(await ensureUser(ctx, { force: true }))) return;
  if (!findProfile(hostIds)) hostIds.push(...(ctx.sender.ids || []));
  const other = otherActive(ctx.jid, 'budgetanime');
  if (other) return ctx.reply(q(`✧ ⚠️ Masih ada ${GAME_LABEL[other] || 'game anime'} di grup ini.`, 'Selesaikan atau batalkan dulu.'));
  if (games.has(ctx.jid)) return ctx.reply(q('✧ ⚠️ Masih ada Adu Anime di grup ini.', `Host atau admin bisa menutupnya: ${P}batalanime`));
  const s = parseSettings(ctx.text, defaultRounds(max));
  if (!s.ok) return ctx.reply(q(`✧ ⚠️ ${s.error}`, `Format: ${P}budgetanime${max > 2 ? max : ''} [budget] [ronde] [anime] [tier]`, 'Contoh: 30000 10 all ss'));
  const chars = pickCharacters({ anime: s.anime, tier: s.tier }, s.count);
  if (!chars.length) return ctx.reply(q('✧ ⚠️ Tidak ada karakter untuk pengaturan itu.'));

  const game = {
    id: crypto.randomBytes(5).toString('hex'), jid: ctx.jid, sock: ctx.sock, prefix: P, max,
    players: [newPlayer(ctx, hostIds)], settings: s, status: 'lobby', chars, round: 0, top: null,
    timer: null, idle: null, lastActivity: Date.now(), open: false, dead: false, chain: Promise.resolve(),
  };
  games.set(ctx.jid, game);
  touch(game); armLobby(game);
  return showRoom(ctx, game, roomCard(game), { first: true });
}

async function joinRoom(ctx, game, ids) {
  if (!findProfile(ids) && !(await ensureUser(ctx, { force: true }))) return true;
  if (game.players.length >= game.max) { await ctx.reply(q(`✧ ⚠️ Room penuh (${game.max}/${game.max}). Host ketik *mulai*.`)); return true; }
  game.players.push(newPlayer(ctx, ids)); touch(game); armLobby(game);
  ctx.react('✅');
  await showRoom(ctx, game, roomCard(game));
  return true;
}

async function leaveRoom(ctx, game, idx) {
  const [p] = game.players.splice(idx, 1); touch(game); armLobby(game);
  ctx.react('👋');
  await showRoom(ctx, game, roomCard(game));
  return true;
}

async function startGame(ctx, game) {
  if (game.players.length < OPTS.minPlayers) { await ctx.reply(q(`✧ ⚠️ Minimal ${OPTS.minPlayers} pemain. Ketik *join* untuk masuk.`)); return true; }
  game.status = 'running';
  for (const p of game.players) { p.saldo = game.settings.budget; p.won = []; }
  touch(game);
  clearLobby(game);
  await endRoomCard(game, card('⚔️ ADU ANIME • DIMULAI', [`Pemain : ${game.players.map(tagOf).join(' vs ')}`, `Budget : ${rupiah(game.settings.budget)} per pemain`, `Ronde : ${game.chars.length}`, '', '▶️ Lelang segera dimulai...']));
  enqueue(game, () => startRound(game));
  return true;
}

/* ------------------------------------------------------------------ hook pesan biasa */
/** Dipanggil handler untuk pesan tanpa prefix. true = pesan dipakai game ini. */
export async function consumeBudgetAnime(ctx) {
  if (!ctx.isGroup) return false;
  const game = games.get(ctx.jid);
  if (!game || game.dead || !featureOn('game', ctx.jid)) return false;
  if (ctx.sock) game.sock = ctx.sock;   // bot reconnect: socket lama tidak bisa mengirim lagi
  const ids = idsOf(ctx.sender?.ids);
  const idx = indexOfPlayer(game, ids);
  const body = String(ctx.body ?? ctx.text ?? '').trim();
  const word = body.toLowerCase();

  if (game.status === 'lobby') {
    if (idx < 0) {
      if (JOIN_WORDS.includes(word)) return joinRoom(ctx, game, ids);
      if (START_WORDS.includes(word)) { await ctx.reply(q('✧ ⚠️ Kamu belum ada di room ini.', 'Ketik *join* dulu. Yang bisa memulai hanya host.')); return true; }
      return false;
    }
    if (ctx.senderMention) game.players[idx].mention = ctx.senderMention;   // id peserta grup: mention tampil sebagai nama
    if (START_WORDS.includes(word)) {
      if (idx === 0) return startGame(ctx, game);
      await ctx.send({ text: q(`✧ ⚠️ Hanya host yang bisa memulai: ${tagOf(game.players[0])}`), mentions: [game.players[0].mention] }, { quoted: ctx.m });
      return true;
    }
    if (word === 'keluar' && idx > 0) return leaveRoom(ctx, game, idx);
    if (word === 'keluar' && idx === 0) { await ctx.reply(q('✧ ⚠️ Host tidak bisa keluar. Ketik *batal* untuk menutup room.')); return true; }
    if (word === 'batal' && idx === 0) { closeGame(game); await endRoomCard(game, q('✦ Room Adu Anime dibatalkan oleh host.')); return true; }
    return false;
  }
  if (idx < 0 || game.status !== 'running') return false;
  const me = game.players[idx];
  if (ctx.senderMention) me.mention = ctx.senderMention;

  const bid = /^all(\s?in)?$/i.test(body) ? me.saldo : parseBid(body);   // all / allin = pasang seluruh sisa budget
  if (bid === null) return false;   // bukan angka: biarkan chat grup berjalan normal
  touch(game);
  const ok = game.open && Number.isFinite(bid) && bid >= OPTS.minBid && bid <= me.saldo && (!game.top || bid > game.top.bid);
  if (ok) { game.top = { idx, bid }; armBidTimer(game, OPTS.bidSeconds); renderLive(game); }
  await ctx.react(ok ? '✅' : '❌');   // satu-satunya respon bot pada bid: tidak ada balasan teks
  return true;
}

/* ------------------------------------------------------------------ batal */
export async function cancelGame(ctx) {
  if (!ctx.isGroup) return ctx.reply(q('✧ ⚠️ Hanya di grup.'));
  const game = games.get(ctx.jid);
  if (!game) return ctx.reply(q('✧ ⚠️ Tidak ada Adu Anime yang berjalan di grup ini.'));
  const isHost = indexOfPlayer(game, idsOf(ctx.sender.ids)) === 0;
  if (!isHost && !ctx.isAdmin && !ctx.isOwner) return ctx.reply(q('✧ ⚠️ Hanya host game atau admin grup yang bisa membatalkan.'));
  const wasLobby = game.status === 'lobby';
  closeGame(game);
  if (wasLobby && game.card && await endRoomCard(game, q('✦ Room Adu Anime dibatalkan.'))) { ctx.react('✅'); return; }
  return ctx.reply(q('✦ Adu Anime dibatalkan.'));
}

/* ------------------------------------------------------------------ ronde */
async function editOrSend(game, key, text) {
  if (key) {
    try { await withTimeout(game.sock.sendMessage(game.jid, { text, edit: key }), budgetOpts.sendTimeoutMs); return key; } catch { /* edit gagal -> pesan baru */ }
  }
  const r = await say(game, { text });
  return r?.key || null;
}

/** Kartu proses di dalam game (tanpa pesan command). null = tidak bisa -> pakai pesan teks biasa. */
const gameCard = (game, text) => withTimeout(Promise.resolve(hooks.startCard({ sock: game.sock, jid: game.jid }, text)), 8000).catch(() => null);
const editCard = (card, text) => (card ? withTimeout(card.edit(text), 5000).catch(() => false) : false);

/** Kartu proses "Lanjut ronde N" lalu diedit: ⏳ Memuat... -> 1 -> 2 -> 3. return { ok, card } */
async function intro(game, n) {
  const head = `Lanjut ronde ${n}`;
  const card = await gameCard(game, q(head));
  let key = card ? null : (await say(game, { text: q(head) }))?.key || null;
  for (const stage of ['⏳ Memuat...', '1', '2', '3']) {
    await sleep(budgetOpts.stepMs);
    if (!alive(game)) return { ok: false };
    if (card) await editCard(card, q(head, stage));
    else key = await editOrSend(game, key, q(stage));
  }
  return { ok: alive(game), card };
}

/** Foto/caption karakter: mengutip "WhatsApp ✓ • Status" (kalau .statusreply on) + label "Diteruskan dari saluran" (kalau config.aduAnime.channel.jid diisi). */
function photoExtras(game) {
  const ch = settings.aduSaluran?.jid ? settings.aduSaluran : config.saluran?.channel;
  const contextInfo = ch?.jid?.endsWith('@newsletter')
    ? { isForwarded: true, forwardingScore: 1, forwardedNewsletterMessageInfo: { newsletterJid: ch.jid, newsletterName: ch.name || config.botName || 'Mora MD', serverMessageId: 100 } }
    : null;
  const opts = settings.statusReply !== false ? { quoted: statusQuote(game.sock) } : undefined;
  return { contextInfo, opts };
}

async function sendPhoto(game, c) {
  const caption = captionOf(c, { round: game.round, total: game.chars.length });
  let img = null;
  if (c.url_gambar) img = await Promise.resolve(hooks.squareImage(c.url_gambar)).catch(() => null);
  const { contextInfo, opts } = photoExtras(game);
  const extra = contextInfo ? { contextInfo } : {};
  if (img?.image) {
    const r = await say(game, { image: img.image, caption, jpegThumbnail: img.jpegThumbnail, ...(img.width ? { width: img.width, height: img.height } : {}), ...extra }, opts);
    if (r) return;
  }
  await say(game, { text: caption, ...extra }, opts);   // foto gagal diunduh/dikirim: caption sebagai teks
}

function armBidTimer(game, seconds) {
  clearTimer(game);
  game.deadline = Date.now() + seconds * 1000;
  game.ticker = setInterval(() => { renderLive(game, { tick: true }); }, budgetOpts.tickMs);
  game.ticker.unref?.();
  game.timer = setTimeout(() => {
    clearTimer(game);
    if (!alive(game) || !game.open) return;
    game.open = false;   // bid yang datang setelah ini tidak dihitung
    enqueue(game, () => sell(game));
  }, seconds * 1000);
  game.timer.unref?.();
}

async function startRound(game) {
  if (!alive(game)) return;
  const allBroke = game.players.every((p) => p.saldo < OPTS.minBid);
  if (game.round >= game.chars.length || allBroke) return finishGame(game, { early: game.round < game.chars.length });
  game.round += 1; game.top = null; game.open = false; touch(game);
  const c = game.chars[game.round - 1];
  const { ok, card } = await intro(game, game.round);
  if (!ok) return;
  await sendPhoto(game, c);
  if (!alive(game)) return;
  card?.edit(q(`✦ ✅ Ronde ${game.round}/${game.chars.length} dimulai`, 'Ketik harga untuk bid'));   // tanpa await: timer tidak tertunda
  game.open = true;   // timer mulai setelah foto terkirim: ronde 1 lebih lama (20 detik) supaya semua sempat siap
  armBidTimer(game, game.round === 1 ? OPTS.firstBidSeconds : OPTS.bidSeconds);
  sendLive(game);   // tanpa await: bid sudah dibuka
}

/** Tanpa bid: karakter GRATIS. Ronde ganjil -> host; ronde genap -> pemain lain (acak di antara yang bukan host). */
export function freeWinner(game, round = game.round) {
  if (round % 2 === 1 || game.players.length < 2) return 0;
  return 1 + crypto.randomInt(game.players.length - 1);
}

async function sell(game) {
  if (!alive(game)) return;
  const c = game.chars[game.round - 1], top = game.top;
  endLive(game);
  game.top = null;
  if (top) {
    const p = game.players[top.idx];
    p.saldo -= top.bid;
    p.won.push({ ...c, price: top.bid });
    const lines = [`${tagOf(p)} Membeli ${c.name} seharga ${rupiah(top.bid)}`, ...game.players.map((x) => `💰 Sisa budget ${tagOf(x)} : ${rupiah(x.saldo)}`)];
    await say(game, { text: q(...lines), mentions: mentionsOf(game) });
  } else {
    const p = game.players[freeWinner(game)];
    p.won.push({ ...c, price: 0 });
    const lines = [`🎁 Tidak ada yang bid! ${tagOf(p)} mendapat ${c.name} GRATIS`, ...game.players.map((x) => `💰 Sisa budget ${tagOf(x)} : ${rupiah(x.saldo)}`)];
    await say(game, { text: q(...lines), mentions: mentionsOf(game) });
  }
  await startRound(game);
}

/* ------------------------------------------------------------------ hasil & hadiah */
/** XP acak dalam rentang [min, max] (inklusif). Pemenang 50-100, yang kalah 20-50 (OPTS.xpWin / OPTS.xpLose). */
export const rollXp = ([min, max]) => crypto.randomInt(min, max + 1);

/**
 * Peringkat berdasarkan total combat. `players` = [{ won: [...] }].
 * Return { ranked: [{ idx, total, n }] (terbesar dulu), winners: [idx...], tie, none }.
 * Pemain tanpa karakter tidak bisa menang; semua tanpa karakter = tidak ada pemenang.
 */
export function judge(players) {
  const rows = players.map((p, idx) => ({ idx, total: sumCombat(p.won), n: p.won.length }));
  const ranked = [...rows].sort((a, b) => b.total - a.total || b.n - a.n || a.idx - b.idx);
  const cands = rows.filter((r) => r.n > 0);
  if (!cands.length) return { ranked, winners: [], tie: false, none: true };
  const best = Math.max(...cands.map((r) => r.total));
  const winners = cands.filter((r) => r.total === best).map((r) => r.idx);
  return { ranked, winners, tie: winners.length > 1, none: false };
}

const MEDAL = ['🥇', '🥈', '🥉'];
function sideLines(game, row, rankNo) {
  const p = game.players[row.idx];
  const lines = [`${MEDAL[rankNo] || `${rankNo + 1}.`} ${tagOf(p)}`];
  if (p.won.length) for (const c of p.won) lines.push(`• ${c.name} — Tier ${c.tier} ${stars(c.tier)} — ${c.price ? rupiah(c.price) : 'Gratis'}`);
  else lines.push('• (tidak punya karakter)');
  lines.push(`Karakter : ${p.won.length}`, `Total combat : ${rupiah(row.total)}`);
  return lines;
}

/** Kirim hasil sebagai foto kolase + caption. Foto gagal dibuat/dikirim -> teks saja. */
async function sendResult(game, r, caption) {
  const card = await gameCard(game, q('⏳ Menyusun foto hasil...'));
  let image = null;
  if (game.players.some((p) => p.won.length)) {
    const teams = r.ranked.map((row) => {
      const p = game.players[row.idx];
      return { name: plainName(findProfile(p.ids)?.name, `Pemain ${row.idx + 1}`), total: row.total, winner: !r.tie && r.winners.includes(row.idx), chars: p.won };
    });
    // tim host di kiri, lawan di kanan
    if (teams.length === 2 && r.ranked[0].idx > r.ranked[1].idx) teams.reverse();
    image = await withTimeout(Promise.resolve(hooks.resultCollage(teams)), 45_000).catch((e) => { console.log('[BUDGETANIME] kolase gagal:', e?.message || e); return null; });
  }
  const mentions = mentionsOf(game);
  const { contextInfo, opts } = photoExtras(game);
  const extra = contextInfo ? { contextInfo: { ...contextInfo, mentionedJid: mentions } } : {};
  const sentImage = image ? await say(game, { image, caption, mentions, ...extra }, opts) : null;
  if (!sentImage) await say(game, { text: caption, mentions, ...extra }, opts);
  await editCard(card, q('✦ ✅ Berhasil — hasil lelang selesai.'));
}

export async function finishGame(game, { early = false } = {}) {
  if (game.dead || game.status === 'finishing') return;
  game.status = 'finishing'; game.open = false; clearTimer(game);
  try {
    const r = judge(game.players);
    const granted = [], xpGot = new Map();
    for (const row of r.ranked) {   // satu sessionId per game & per profil: hadiah tidak pernah ganda
      if (r.none) break;
      const win = r.winners.includes(row.idx);
      const xp = rollXp(win ? OPTS.xpWin : OPTS.xpLose);
      if (addGameReward(game.players[row.idx].ids, `aduanime:${game.id}`, win ? OPTS.rewardMoney : 0, xp)) { xpGot.set(row.idx, xp); if (win) granted.push(row.idx); }
    }
    const lines = [];
    r.ranked.forEach((row, n) => {
      lines.push(...sideLines(game, row, n));
      lines.push(`💰 Sisa budget : ${rupiah(game.players[row.idx].saldo)}`);
      if (xpGot.has(row.idx)) lines.push(`✨ XP : +${xpGot.get(row.idx)}`);
      lines.push('');
    });
    if (early) lines.push('Budget semua pemain habis, lelang dihentikan lebih cepat.', '');
    if (r.none) lines.push('Tidak ada karakter terbeli, tidak ada pemenang.');
    else {
      lines.push(r.tie ? `🤝 Hasilnya seri! ${r.winners.map((i) => tagOf(game.players[i])).join(' & ')}` : `👑 Pemenang : ${tagOf(game.players[r.winners[0]])}`);
      if (granted.length) lines.push(`Hadiah: 💰 ${rupiah(OPTS.rewardMoney)} money${r.tie ? ' untuk masing-masing' : ''}`);
    }
    await sendResult(game, r, card('🏆 HASIL LELANG', lines));
  } catch (e) {
    console.log('[BUDGETANIME] gagal menyusun hasil:', e?.message || e);
  } finally {
    closeGame(game);
  }
}

/* ------------------------------------------------------------------ untuk tes */
export const _state = { get: (jid) => games.get(jid) || null, size: () => games.size, reset() { for (const g of [...games.values()]) closeGame(g); } };
