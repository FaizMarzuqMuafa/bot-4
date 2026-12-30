/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// BUAT ANIME (.buatanime) — rakit satu karakter dari statistik karakter anime, lalu adu statistik dengan lawan.
// Alur: `.buatanime @lawan` (tantangan, lawan ketik terima/tolak) ATAU `.buatanime` (room: join, host ketik mulai)
//   -> game dimainkan di PM bot: tiap pemain dapat 6 karakter acak SATU PER SATU; untuk tiap karakter pilih 1 dari 6 statistik
//      lewat POLING (A-F). Statistik yang sudah dipilih hilang dari poling berikutnya; karakter terakhir otomatis dapat sisa statistik.
//   -> selesai memilih, pemain memberi NAMA karakter buatannya (ketik di PM)
//   -> grup: "@a vs @b", hitung mundur 10..0 (satu pesan yang di-edit), lalu pesan yang sama diedit jadi hasil adu statistik.
// Menang = menang di lebih banyak statistik (nilai tertinggi tunggal = 1 poin). Skor sama di puncak = seri.
// Hadiah: menang 10.000, seri 5.000, kalah 3.000 Money (+ XP). Semua pesan bergaya Mora ("> " di tiap baris).
// State game hanya di memori: restart bot = game hilang, tidak ada kunci tersangkut. Data karakter: Database/aduanime.db (hanya dibaca).
import crypto from 'crypto';
import { findProfile, addGameReward, ensureUser } from './shim.js';
import { expandIds } from './shim.js';
import { featureOn } from './shim.js';
import { sameUser, userPart, uniq, isPn, bestJid } from './shim.js';
import { squareImage } from './gameimg.js';
import { markSent } from '../../modul/Log/sent.js';
import { card } from './shim.js';
import { startCard } from './shim.js';
import { decryptPollVote, normalizeMessageContent, jidNormalizedUser } from '../../modul/Core/wa.js';
import { allCharacters } from './aduanime.js';
import { registerProbe, otherActive, GAME_LABEL } from './adubusy.js';

/** Urutan tetap A-F: huruf TIDAK bergeser walau pilihan lain sudah hilang (E selalu Kecepatan). */
export const STATS = [
  { key: 'kekuatan', letter: 'A', label: 'Kekuatan', icon: '💪' },
  { key: 'daya_tahan', letter: 'B', label: 'Daya Tahan', icon: '🛡️' },
  { key: 'tubuh', letter: 'C', label: 'Tubuh', icon: '🦾' },
  { key: 'iq', letter: 'D', label: 'IQ', icon: '🧠' },
  { key: 'kecepatan', letter: 'E', label: 'Kecepatan', icon: '⚡' },
  { key: 'kelincahan', letter: 'F', label: 'Kelincahan', icon: '🌀' },
];
const statOf = (key) => STATS.find((s) => s.key === key);

/** Pengaturan (boleh diubah tes / owner lewat kode). */
export const buatOpts = {
  minPlayers: 2, maxPlayers: 4,
  voteSeconds: 60,          // waktu memilih statistik per karakter; lewat = dipilihkan acak
  nameSeconds: 90,          // waktu memberi nama; lewat = nama otomatis
  countdownSeconds: 10,     // hitung mundur di grup sebelum hasil
  challengeSeconds: 60,     // lawan yang ditantang harus menjawab dalam waktu ini
  lobbyEmptySeconds: 60, lobbyJoinedSeconds: 180,
  maxGameMinutes: 20,       // pengaman: game yang tidak selesai ditutup otomatis
  nameMax: 20,
  fairTiers: true,          // true: semua pemain dapat urutan TIER yang sama (karakternya tetap acak) supaya adil
  reward: { win: 10_000, draw: 5_000, lose: 3_000 },
  xp: { win: [50, 100], draw: [30, 60], lose: [20, 50] },
  tickMs: 1000, dmDelayMs: 300, sendTimeoutMs: 20_000, dmTimeoutMs: 20_000,
};
/** Pengganti fungsi luar supaya tes tidak butuh internet. */
export const hooks = { squareImage, startCard };

const games = new Map();       // jid grup -> game
const pollIndex = new Map();   // id pesan poling (PM) -> { game, player, round, hashes, pollMsg }
registerProbe('buatanime', (jid) => { const g = games.get(jid); return !!g && !g.dead; });

const JOIN_WORDS = ['join', 'gabung'];
const START_WORDS = ['mulai', 'start'];

/* ------------------------------------------------------------------ util */
const sleep = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());
const q = (...lines) => lines.map((l) => (l === '' ? '> ⠀' : `> ${l}`)).join('\n');
const rupiah = (n) => Number(n).toLocaleString('id-ID');
const tagOf = (p) => `@${userPart(p.mention)}`;
const mentionsOf = (g) => uniq(g.players.map((p) => p.mention));
const alive = (g) => !g.dead && games.get(g.jid) === g;
const dmJid = (p) => p.ids.find(isPn) || bestJid(p.ids);
const shaOf = (t) => crypto.createHash('sha256').update(Buffer.from(t)).digest('hex');
const rollXp = ([min, max]) => crypto.randomInt(min, max + 1);

function withTimeout(promise, ms) {
  let t;
  const timeout = new Promise((_, rej) => { t = setTimeout(() => rej(new Error('timeout')), ms); t.unref?.(); });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(t));
}
/** Semua id pengirim (nomor + LID) supaya cocok di grup maupun di PM. */
function idsOf(ctxIds = []) {
  const base = uniq(ctxIds);
  return uniq([...expandIds(base), ...(findProfile(base)?.ids || [])]);
}
const indexOfPlayer = (game, ids) => game.players.findIndex((p) => sameUser(p.ids, ids));
function gameOfPlayer(ids) {
  for (const g of games.values()) if (!g.dead && g.players.some((p) => sameUser(p.ids, ids))) return g;
  return null;
}
const newPlayer = (ids, mention, name) => ({
  ids, mention, name: String(name || userPart(ids[0])).slice(0, 30),
  hand: [], remaining: STATS.map((s) => s.key), picks: [], phase: 'wait', charName: '', note: '', timer: null, chain: Promise.resolve(),
});

/** Kirim ke grup / ke PM pemain; tidak pernah melempar error. */
async function say(game, content, opts) {
  try { const r = await withTimeout(game.sock.sendMessage(game.jid, content, opts), buatOpts.sendTimeoutMs); markSent(r?.key?.id); return r; }
  catch (e) { console.log('[BUATANIME] gagal kirim ke grup:', e?.message || e); return null; }
}
async function dm(game, p, content, opts) {
  const jid = dmJid(p);
  if (!jid) return null;
  try { const r = await withTimeout(game.sock.sendMessage(jid, content, opts), buatOpts.dmTimeoutMs); markSent(r?.key?.id); return r; }
  catch (e) { console.log(`[BUATANIME] gagal kirim PM ke ${userPart(jid)}:`, e?.message || e); return null; }
}
const enqueue = (p, fn) => (p.chain = p.chain.then(fn).catch((e) => console.log('[BUATANIME] error:', e?.message || e)));

function clearPlayerTimer(p) { if (p.timer) { clearTimeout(p.timer); p.timer = null; } }
function dropPolls(p) { for (const [id, ref] of pollIndex) if (ref.player === p) pollIndex.delete(id); }
/** Satu-satunya jalan menutup game: state & semua timer dibersihkan di sini. */
function closeGame(game) {
  game.dead = true; game.status = 'done';
  for (const k of ['lobbyTimer', 'maxTimer']) if (game[k]) { clearTimeout(game[k]); game[k] = null; }
  for (const p of game.players) { clearPlayerTimer(p); dropPolls(p); }
  if (games.get(game.jid) === game) games.delete(game.jid);
}

/* ------------------------------------------------------------------ kartu grup (room / tantangan / progres) */
const cardLines = (game) => game.players.map((p, i) => `${i + 1}. ${tagOf(p)}${i === 0 ? ' 👑' : ''}`);
function roomText(game) {
  const n = game.players.length;
  return card('🎨 BUAT ANIME • ROOM', [
    `Host : ${tagOf(game.players[0])}`, `Pemain (${n}/${game.max}) :`, ...cardLines(game), '',
    'Tiap pemain merakit 1 karakter dari statistik 6 karakter anime acak (dimainkan di PM bot), lalu diadu.', '',
    'Ketik *join* untuk masuk • *keluar* untuk keluar', `Host ketik *mulai* (minimal ${buatOpts.minPlayers} pemain)`, '',
    n < buatOpts.minPlayers ? `⏳ Menunggu pemain... (${n}/${game.max})` : `✅ Siap! Menunggu host ketik *mulai* (${n}/${game.max})`,
    n < 2 ? `⏱️ Room tutup otomatis jika tidak ada yang join dalam ${buatOpts.lobbyEmptySeconds} detik` : `⏱️ Room tutup otomatis dalam ${Math.round(buatOpts.lobbyJoinedSeconds / 60)} menit jika host belum mulai`,
  ]);
}
const challengeText = (game) => card('🎨 BUAT ANIME • TANTANGAN', [
  `${tagOf(game.players[0])} menantang ${tagOf(game.players[1])}`, '',
  'Merakit karakter dari statistik karakter anime acak (dimainkan di PM bot), lalu diadu.', '',
  `${tagOf(game.players[1])} ketik *terima* atau *tolak*`, `⏱️ ${buatOpts.challengeSeconds} detik`,
]);

/** Kartu proses (satu pesan yang di-EDIT). Tanpa kartu / gagal -> pesan biasa. */
async function showCard(ctx, game, text, { first = false } = {}) {
  const mentions = mentionsOf(game);
  if (first) {
    game.card = await Promise.resolve(hooks.startCard(ctx, text)).catch(() => null);
    if (game.card) { game.card.mentions = mentions; return game.card.edit(text, { mentions }).catch(() => false); }
    return ctx.send({ text, mentions }, { quoted: ctx.m });
  }
  if (game.card && await game.card.edit(text, { mentions }).catch(() => false)) return true;
  return ctx.send({ text, mentions }, { quoted: ctx.m });
}
/** Ubah kartu jadi teks lain (tanpa ctx). Tidak ada kartu / gagal -> pesan biasa. */
async function endCard(game, text) {
  if (game.card && await game.card.edit(text, { mentions: mentionsOf(game) }).catch(() => false)) return true;
  await say(game, { text, mentions: mentionsOf(game) }); return false;
}

/* ------------------------------------------------------------------ timer lobi / tantangan */
function armLobby(game, { reset = false } = {}) {
  if (game.status !== 'lobby' || game.dead) return;
  const solo = game.players.length < 2, mode = solo ? 'solo' : 'joined';
  if (game.lobbyTimer && game.lobbyMode === mode && !reset) return;
  if (game.lobbyTimer) clearTimeout(game.lobbyTimer);
  const sec = solo ? buatOpts.lobbyEmptySeconds : buatOpts.lobbyJoinedSeconds;
  game.lobbyMode = mode;
  game.lobbyTimer = setTimeout(() => {
    game.lobbyTimer = null;
    if (!alive(game) || game.status !== 'lobby') return;
    closeGame(game);
    endCard(game, q(solo ? `⏱️ Room Buat Anime ditutup otomatis (tidak ada yang join dalam ${buatOpts.lobbyEmptySeconds} detik).` : `⏱️ Room Buat Anime ditutup otomatis (host tidak memulai dalam ${Math.round(buatOpts.lobbyJoinedSeconds / 60)} menit).`)).catch(() => {});
  }, sec * 1000);
  game.lobbyTimer.unref?.();
}
function armChallenge(game) {
  game.lobbyTimer = setTimeout(() => {
    game.lobbyTimer = null;
    if (!alive(game) || game.status !== 'challenge') return;
    closeGame(game);
    endCard(game, q(`⏱️ Tantangan kedaluwarsa, ${tagOf(game.players[1])} tidak menjawab.`)).catch(() => {});
  }, buatOpts.challengeSeconds * 1000);
  game.lobbyTimer.unref?.();
}

/* ------------------------------------------------------------------ buat game */
export const buatLobbyOpen = (jid) => { const g = games.get(jid); return !!g && !g.dead && (g.status === 'lobby' || g.status === 'challenge'); };

/** .buatanime [@lawan]  |  .buatanime join/mulai/keluar/batal/terima/tolak */
export async function createGame(ctx) {
  const P = ctx.prefix || '.';
  if (!ctx.isGroup) return ctx.reply(q('✧ ⚠️ Buat Anime hanya bisa dimainkan di grup.'));
  const word = String(ctx.text || '').trim().toLowerCase();
  if (word && !ctx.mentioned?.length && [...JOIN_WORDS, ...START_WORDS, 'keluar', 'batal', 'terima', 'tolak'].includes(word)) {
    if (await consumeBuatAnime(ctx, word)) return;
    return ctx.reply(q('✧ ⚠️ Tidak ada Buat Anime yang sedang menunggu di grup ini.', `Buat dengan ${P}buatanime [@lawan]`));
  }
  const other = otherActive(ctx.jid, 'buatanime');
  if (other) return ctx.reply(q(`✧ ⚠️ Masih ada ${GAME_LABEL[other] || 'game anime'} di grup ini.`, 'Selesaikan atau batalkan dulu.'));
  if (games.has(ctx.jid)) return ctx.reply(q('✧ ⚠️ Masih ada Buat Anime di grup ini.', `Host atau admin bisa menutupnya: ${P}batalbuatanime`));
  const hostIds = idsOf(ctx.sender.ids);
  if (!findProfile(hostIds) && !(await ensureUser(ctx, { force: true }))) return;
  if (!findProfile(hostIds)) hostIds.push(...(ctx.sender.ids || []));
  if (gameOfPlayer(hostIds)) return ctx.reply(q('✧ ⚠️ Kamu masih ada di game Buat Anime lain. Selesaikan dulu.'));
  const host = newPlayer(hostIds, ctx.senderMention || ctx.sender.jid, findProfile(hostIds)?.name || ctx.pushName);

  const wantsTarget = !!ctx.mentioned?.[0] || (ctx.args || []).some((a) => /^[@+]?\d{8,}$/.test(a));
  const game = {
    id: crypto.randomBytes(5).toString('hex'), jid: ctx.jid, sock: ctx.sock, prefix: P, max: buatOpts.maxPlayers,
    players: [host], status: 'lobby', card: null, dead: false, lobbyTimer: null, maxTimer: null,
  };
  if (wantsTarget) {
    const t = await ctx.target();
    if (!t) return ctx.reply(q('✧ ⚠️ Lawan tidak dikenali. Tag orangnya: .buatanime @lawan'));
    if (sameUser(t.ids, hostIds)) return ctx.reply(q('✧ ⚠️ Tidak bisa menantang diri sendiri.'));
    const botIds = [ctx.sock.user?.id, ctx.sock.user?.lid].filter(Boolean);
    if (botIds.length && sameUser(t.ids, botIds)) return ctx.reply(q('✧ ⚠️ Bot tidak ikut bermain, tantang orang lain.'));
    if (!t.inGroup) return ctx.reply(q('✧ ⚠️ Lawan harus anggota grup ini.'));
    if (!findProfile(t.ids)) return ctx.reply(q(`✧ ⚠️ ${t.name || `@${t.number}`} belum terdaftar. Suruh dia ${P}daftar dulu.`));
    if (gameOfPlayer(t.ids)) return ctx.reply(q('✧ ⚠️ Lawan masih ada di game Buat Anime lain.'));
    game.players.push(newPlayer(t.ids, t.mentionJid, findProfile(t.ids)?.name || t.name));
    game.status = 'challenge'; game.max = 2;
    games.set(ctx.jid, game);
    armChallenge(game);
    return showCard(ctx, game, challengeText(game), { first: true });
  }
  games.set(ctx.jid, game);
  armLobby(game);
  return showCard(ctx, game, roomText(game), { first: true });
}

async function joinRoom(ctx, game, ids) {
  if (!findProfile(ids) && !(await ensureUser(ctx, { force: true }))) return true;
  if (gameOfPlayer(ids)) { await ctx.reply(q('✧ ⚠️ Kamu masih ada di game Buat Anime lain.')); return true; }
  if (game.players.length >= game.max) { await ctx.reply(q(`✧ ⚠️ Room penuh (${game.max}/${game.max}). Host ketik *mulai*.`)); return true; }
  const ids2 = findProfile(ids) ? ids : uniq([...ids, ...(ctx.sender.ids || [])]);
  game.players.push(newPlayer(ids2, ctx.senderMention || ctx.sender.jid, findProfile(ids2)?.name || ctx.pushName));
  armLobby(game);
  ctx.react?.('✅');
  await showCard(ctx, game, roomText(game));
  return true;
}
async function leaveRoom(ctx, game, idx) {
  game.players.splice(idx, 1); armLobby(game);
  ctx.react?.('👋');
  await showCard(ctx, game, roomText(game));
  return true;
}

/* ------------------------------------------------------------------ bagi karakter */
/**
 * Bagi `size` karakter berbeda ke tiap pemain. fair=true: semua pemain dapat urutan tier yang sama
 * (ronde ke-n semua pemain sama-sama dapat tier yang sama, karakternya tetap acak dan tidak kembar).
 */
export function dealHands(count, size = STATS.length, fair = buatOpts.fairTiers) {
  const all = allCharacters();
  if (!all.length) throw new Error('Database karakter kosong.');
  const used = new Set();
  const draw = (pool) => {
    let free = pool.filter((c) => !used.has(c.id));
    if (!free.length) free = all.filter((c) => !used.has(c.id));
    const c = free[crypto.randomInt(free.length)];
    used.add(c.id); return c;
  };
  const tiers = Array.from({ length: size }, () => all[crypto.randomInt(all.length)].tier);
  return Array.from({ length: count }, () => tiers.map((t) => draw(fair ? all.filter((c) => c.tier === t) : all)));
}

/* ------------------------------------------------------------------ mulai */
async function startGame(game) {
  if (!alive(game) || (game.status !== 'lobby' && game.status !== 'challenge')) return;
  if (game.lobbyTimer) { clearTimeout(game.lobbyTimer); game.lobbyTimer = null; }
  game.status = 'playing';
  let hands;
  try { hands = dealHands(game.players.length); } catch (e) { closeGame(game); await endCard(game, q(`✧ ⚠️ Game gagal dimulai: ${e.message}`)); return; }
  game.players.forEach((p, i) => { p.hand = hands[i]; p.phase = 'pick'; p.remaining = STATS.map((s) => s.key); p.picks = []; p.charName = ''; p.note = ''; });
  game.maxTimer = setTimeout(() => {
    game.maxTimer = null;
    if (!alive(game)) return;
    closeGame(game);
    say(game, { text: q('⏱️ Buat Anime ditutup otomatis (terlalu lama tidak selesai).') });
  }, buatOpts.maxGameMinutes * 60_000);
  game.maxTimer.unref?.();

  // tes PM dulu: kalau ada pemain yang tidak bisa dikirimi PM, batalkan sebelum ada yang mulai mengerjakan
  const bad = [];
  for (const p of game.players) {
    const r = await dm(game, p, { text: introText(game, p) });
    if (!r) bad.push(p);
    await sleep(buatOpts.dmDelayMs);
  }
  if (!alive(game)) return;
  if (bad.length) {
    closeGame(game);
    await endCard(game, q(`✧ ⚠️ Game dibatalkan: PM dari bot tidak bisa masuk ke ${bad.map(tagOf).join(', ')}.`, 'Kirim pesan "hai" ke PM bot dulu, lalu mulai lagi.'));
    return;
  }
  const num = userPart(game.sock.user?.id || '');
  await endCard(game, progressText(game, num));
  for (const p of game.players) enqueue(p, () => sendRound(game, p));
}
const introText = (game, p) => card('🎨 BUAT ANIME', [
  `Lawan : ${game.players.filter((x) => x !== p).map((x) => x.name).join(', ')}`, '',
  `Kamu akan dikirimi ${STATS.length} karakter anime, satu per satu.`,
  'Foto karakter ditampilkan, angka statistiknya DISEMBUNYIKAN. Pilih 1 statistik lewat POLING (A-F) sesuai insting! Statistik yang sudah dipilih tidak muncul lagi.',
  'Karakter terakhir otomatis mendapat statistik yang tersisa.',
  'Setelah itu, beri NAMA untuk karakter buatanmu.', '',
  `⏱️ ${buatOpts.voteSeconds} detik per karakter (lewat = dipilihkan acak)`,
  '⚠️ Pilihan pertama di poling langsung terkunci.',
  `💡 Poling tidak muncul? Ketik huruf pilihannya (a-f).`,
]);
function progressText(game, botNumber) {
  const mark = (p) => (p.phase === 'done' ? '✅ selesai' : p.phase === 'name' ? '✍️ memberi nama' : `🎴 memilih (${Math.min(p.picks.length + 1, STATS.length)}/${STATS.length})`);
  return card('🎨 BUAT ANIME • DIMULAI', [
    ...game.players.map((p, i) => `${i + 1}. ${tagOf(p)} — ${mark(p)}`), '',
    'Game dimainkan di PM bot. Cek PM dari bot, pilih statistik lewat poling, lalu beri nama karakter buatanmu.',
    botNumber ? `PM bot: https://wa.me/${botNumber}` : '',
  ].filter((x, i, a) => !(x === '' && a[i - 1] === '')));
}
const refreshProgress = (game) => { if (game.card && alive(game) && game.status === 'playing') game.card.edit(progressText(game, userPart(game.sock.user?.id || '')), { mentions: mentionsOf(game) }).catch(() => {}); };

/* ------------------------------------------------------------------ satu ronde di PM */
const statLine = (s) => `${s.letter}. ${s.icon} ${s.label}`;   // angka statistik DISEMBUNYIKAN sampai hasil: pilih pakai insting
const pickNote = (pick) => { const s = statOf(pick.stat); return `✅ ${pick.char.name} → ${s.icon} ${s.label}`; };

async function sendCharPhoto(game, p, c, lines) {
  const caption = q(...lines);
  let img = null;
  if (c.url_gambar) img = await Promise.resolve(hooks.squareImage(c.url_gambar)).catch(() => null);
  if (img?.image) {
    const r = await dm(game, p, { image: img.image, caption, jpegThumbnail: img.jpegThumbnail, ...(img.width ? { width: img.width, height: img.height } : {}) });
    if (r) return r;
  }
  // pengolahan gambar gagal (sharp tidak ada / unduh gagal): minta WhatsApp mengambil langsung dari link
  if (c.url_gambar && /^https?:\/\//i.test(String(c.url_gambar))) {
    const r = await dm(game, p, { image: { url: c.url_gambar }, caption });
    if (r) return r;
  }
  return dm(game, p, { text: caption });   // semua gagal: caption sebagai teks
}

async function sendRound(game, p) {
  if (!alive(game) || p.phase !== 'pick') return;
  const n = p.picks.length, c = p.hand[n];
  const left = STATS.filter((s) => p.remaining.includes(s.key));
  const head = [...(p.note ? [p.note, ''] : []), `🎴 Karakter ${n + 1}/${STATS.length}`, c.name, `Anime : ${c.anime}`, ''];
  p.note = '';
  if (left.length === 1) {   // sisa satu statistik: karakter terakhir otomatis memakainya
    const s = left[0];
    await sendCharPhoto(game, p, c, [...head, 'Statistik tersisa otomatis dipakai untuk karakter ini:', statLine(s)]);
    if (!alive(game)) return;
    applyPick(game, p, s.key, { silent: true });
    return;
  }
  await sendCharPhoto(game, p, c, [...head, 'Menurut instingmu, karakter ini paling jago di bidang apa? Pilih di poling 👇']);
  if (!alive(game) || p.phase !== 'pick') return;
  const values = left.map((s) => `${s.letter}. ${s.label}`);
  const r = await dm(game, p, { poll: { name: `🎴 ${c.name} — pilih statistik`.slice(0, 100), values, selectableCount: 1 } });
  if (!r?.key?.id) { await dm(game, p, { text: q(`Poling tidak muncul? Ketik huruf pilihanmu: ${left.map((s) => s.letter).join(', ')}`) }); }
  else pollIndex.set(r.key.id, { game, player: p, round: n, pollMsg: r, hashes: new Map(values.map((v, i) => [shaOf(v), left[i].key])) });
  armPickTimer(game, p, n);
}

function armPickTimer(game, p, round) {
  clearPlayerTimer(p);
  p.timer = setTimeout(() => {
    p.timer = null;
    enqueue(p, async () => {
      if (!alive(game) || p.phase !== 'pick' || p.picks.length !== round) return;
      const key = p.remaining[crypto.randomInt(p.remaining.length)];
      const s = statOf(key);
      await dm(game, p, { text: q(`⏰ Waktu habis, dipilihkan acak: ${s.icon} ${s.label}`) });
      applyPick(game, p, key, { silent: true });
    });
  }, buatOpts.voteSeconds * 1000);
  p.timer.unref?.();
}

/** Kunci pilihan satu statistik untuk karakter ronde ini. Sinkron (tidak bisa dobel); kelanjutan lewat antrean pemain. */
function applyPick(game, p, statKey, { round = p.picks.length } = {}) {
  if (!alive(game) || p.phase !== 'pick' || round !== p.picks.length || !p.remaining.includes(statKey)) return false;
  clearPlayerTimer(p); dropPolls(p);
  const c = p.hand[p.picks.length];
  const pick = { char: c, stat: statKey, value: c[statKey] };
  p.picks.push(pick);
  p.remaining = p.remaining.filter((k) => k !== statKey);
  p.note = pickNote(pick);
  enqueue(p, async () => {
    if (!alive(game)) return;
    if (p.picks.length >= STATS.length) await finishPicks(game, p);
    else await sendRound(game, p);
  });
  return true;
}

/* ------------------------------------------------------------------ selesai memilih -> beri nama */
function summaryLines(p) {
  return STATS.map((s) => { const k = p.picks.find((x) => x.stat === s.key); return `${s.icon} ${s.label} ← ${k.char.name}`; });
}
async function finishPicks(game, p) {
  if (!alive(game)) return;
  p.phase = 'name';
  await dm(game, p, { text: card('🧬 KARAKTER BUATANMU', [
    p.note, '', ...summaryLines(p), '', 'Angka aslinya baru dibuka di hasil adu 😏', '',
    `Sekarang beri NAMA untuk karakter buatanmu. Ketik namanya di chat ini (maks ${buatOpts.nameMax} huruf).`,
    `⏱️ ${buatOpts.nameSeconds} detik (lewat = nama otomatis)`,
  ]) });
  p.note = '';
  refreshProgress(game);
  clearPlayerTimer(p);
  p.timer = setTimeout(() => { p.timer = null; enqueue(p, async () => { if (alive(game) && p.phase === 'name') await setName(game, p, `Karakter ${p.name}`, { auto: true }); }); }, buatOpts.nameSeconds * 1000);
  p.timer.unref?.();
}
/** Nama aman: tanpa baris baru, tanpa @ / tanda format WhatsApp, maksimal nameMax huruf. */
export const cleanName = (s) => String(s ?? '').normalize('NFKC').replace(/[\r\n\t]+/g, ' ').replace(/[@*_~`>|]/g, '').replace(/\s+/g, ' ').trim().slice(0, buatOpts.nameMax).trim();

async function setName(game, p, raw, { auto = false } = {}) {
  if (!alive(game) || p.phase !== 'name') return false;
  let name = cleanName(raw) || cleanName(`Karakter ${p.name}`) || 'Karakter';
  const taken = (n) => game.players.some((x) => x !== p && x.phase === 'done' && x.charName.toLowerCase() === n.toLowerCase());
  for (let i = 2; taken(name) && i < 20; i++) name = `${cleanName(raw).slice(0, buatOpts.nameMax - 3) || 'Karakter'} ${i}`;
  clearPlayerTimer(p);
  p.charName = name; p.phase = 'done';
  await dm(game, p, { text: q(`${auto ? '⏰ Waktu habis, nama otomatis' : '✅ Nama tersimpan'} : ${name}`, '', 'Kembali ke grup ya, tunggu lawanmu selesai.') });
  refreshProgress(game);
  if (game.players.every((x) => x.phase === 'done')) await startCountdown(game);
  return true;
}

/* ------------------------------------------------------------------ hitung mundur + hasil */
const MEDALS = { win: '🏆', draw: '🤝', lose: '▫️' };

/** Adu statistik. Nilai tertinggi TUNGGAL di satu statistik = 1 poin (seri nilai = tak ada poin). Skor tertinggi sama = seri. */
export function judge(players) {
  const rows = STATS.map((s) => {
    const vals = players.map((p) => p.picks.find((x) => x.stat === s.key)?.value ?? 0);
    const max = Math.max(...vals);
    const tops = vals.flatMap((v, i) => (v === max ? [i] : []));
    return { stat: s, vals, tops, winner: tops.length === 1 ? tops[0] : -1 };
  });
  const scores = players.map((_, i) => rows.filter((r) => r.winner === i).length);
  const best = Math.max(...scores);
  const leaders = scores.flatMap((s, i) => (s === best ? [i] : []));
  return { rows, scores, leaders, tie: leaders.length > 1 };
}

function resultText(game, r, rewards) {
  const names = game.players.map((p) => p.charName);
  const lines = [game.players.map((p, i) => `${tagOf(p)} (${names[i]})`).join('\n🆚 '), ''];
  for (const row of r.rows) {
    const cells = game.players.map((p, i) => {
      const v = p.picks.find((x) => x.stat === row.stat.key).value;
      return row.winner === i ? `*${v}* ✅` : `${v}`;
    });
    lines.push(`${row.stat.icon} ${row.stat.label} : ${cells.join(' vs ')}`);
  }
  lines.push('', `📊 Skor : ${r.scores.join(' - ')}`);
  if (r.tie) lines.push(`🤝 SERI! ${r.leaders.map((i) => tagOf(game.players[i])).join(' & ')}`);
  else lines.push(`👑 Pemenang : ${tagOf(game.players[r.leaders[0]])}`);
  const paid = rewards.filter((x) => x.granted);
  if (paid.length) lines.push('', ...paid.map((x) => `${MEDALS[x.kind]} ${tagOf(game.players[x.idx])} +${rupiah(x.money)} • +${x.xp} XP`));
  return card('🎨 BUAT ANIME • HASIL', lines);
}

async function startCountdown(game) {
  if (!alive(game) || game.status !== 'playing') return;
  game.status = 'countdown';
  if (game.maxTimer) { clearTimeout(game.maxTimer); game.maxTimer = null; }
  const head = game.players.map((p) => `${tagOf(p)} (${p.charName})`).join(' 🆚 ');
  const view = (left) => ({ text: card('🎨 BUAT ANIME', [head, '', left > 0 ? `⏳ Dimulai dalam ${left} detik...` : '⚔️ Adu statistik dimulai!']), mentions: mentionsOf(game) });
  const first = await say(game, view(buatOpts.countdownSeconds));
  const key = first?.key || null;
  for (let left = buatOpts.countdownSeconds - 1; left >= 0; left--) {
    await sleep(buatOpts.tickMs);
    if (!alive(game)) return;
    if (key) { try { await withTimeout(game.sock.sendMessage(game.jid, { ...view(left), edit: key }), 5000); } catch { /* edit gagal: lanjut saja */ } }
  }
  await sleep(buatOpts.tickMs > 0 ? 400 : 0);
  if (!alive(game)) return;
  await showResult(game, key);
}

async function showResult(game, key) {
  try {
    const r = judge(game.players);
    const rewards = game.players.map((p, idx) => {
      const lead = r.leaders.includes(idx), kind = lead ? (r.tie ? 'draw' : 'win') : 'lose';
      const money = buatOpts.reward[kind], xp = rollXp(buatOpts.xp[kind]);
      return { idx, kind, money, xp, granted: addGameReward(p.ids, `buatanime:${game.id}`, money, xp) };   // satu sessionId per game: hadiah tidak pernah ganda
    });
    const content = { text: resultText(game, r, rewards), mentions: mentionsOf(game) };
    let done = false;
    if (key) { try { await withTimeout(game.sock.sendMessage(game.jid, { ...content, edit: key }), 8000); done = true; } catch { /* kirim baru */ } }
    if (!done) await say(game, content);
  } catch (e) {
    console.log('[BUATANIME] gagal menyusun hasil:', e?.message || e);
    await say(game, { text: q('✧ ⚠️ Hasil Buat Anime gagal disusun.') });
  } finally { closeGame(game); }
}

/* ------------------------------------------------------------------ hook pesan biasa */
/** PM: pemain sedang memberi nama / (cadangan poling) mengetik huruf pilihan. true = pesan dipakai game ini. */
async function consumePm(ctx) {
  const ids = idsOf(ctx.sender?.ids);
  const game = gameOfPlayer(ids);
  if (!game || game.status !== 'playing') return false;
  const p = game.players[indexOfPlayer(game, ids)];
  if (ctx.sock) game.sock = ctx.sock;
  const body = String(ctx.body ?? ctx.text ?? '').trim();
  if (p.phase === 'name') {
    if (!cleanName(body)) { await ctx.reply(q('✧ ⚠️ Nama tidak valid. Ketik nama karakter (huruf/angka).')); return true; }
    await setName(game, p, body);
    return true;
  }
  if (p.phase === 'pick') {
    const m = /^([a-f])\.?$/i.exec(body);
    if (!m) return false;
    const s = STATS.find((x) => x.letter === m[1].toUpperCase());
    if (!p.remaining.includes(s.key)) { await ctx.reply(q(`✧ ⚠️ Pilihan ${s.letter} sudah kamu pakai. Pilih yang masih ada di poling.`)); return true; }
    applyPick(game, p, s.key);
    return true;
  }
  return false;
}

/** Dipanggil handler untuk pesan tanpa prefix (grup: join/mulai/terima/...; PM: nama karakter). true = pesan dipakai game ini. */
export async function consumeBuatAnime(ctx, forced = '') {
  if (!ctx.isGroup) return consumePm(ctx);
  const game = games.get(ctx.jid);
  if (!game || game.dead || !featureOn('game', ctx.jid)) return false;
  if (ctx.sock) game.sock = ctx.sock;   // bot reconnect: socket lama tidak bisa mengirim lagi
  const ids = idsOf(ctx.sender?.ids);
  const idx = indexOfPlayer(game, ids);
  const word = (forced || String(ctx.body ?? ctx.text ?? '')).trim().toLowerCase();
  if (idx >= 0 && ctx.senderMention) game.players[idx].mention = ctx.senderMention;

  if (game.status === 'challenge') {
    if (idx === 1 && word === 'terima') { ctx.react?.('✅'); await startGame(game); return true; }
    if (idx === 1 && word === 'tolak') { closeGame(game); await endCard(game, q(`✦ ${tagOf(game.players[1])} menolak tantangan ${tagOf(game.players[0])}.`)); return true; }
    if (idx === 0 && word === 'batal') { closeGame(game); await endCard(game, q('✦ Tantangan dibatalkan oleh penantang.')); return true; }
    return false;
  }
  if (game.status !== 'lobby') return false;
  if (idx < 0) {
    if (JOIN_WORDS.includes(word)) return joinRoom(ctx, game, ids);
    if (START_WORDS.includes(word)) { await ctx.reply(q('✧ ⚠️ Kamu belum ada di room ini.', 'Ketik *join* dulu. Yang bisa memulai hanya host.')); return true; }
    return false;
  }
  if (START_WORDS.includes(word)) {
    if (idx !== 0) { await ctx.send({ text: q(`✧ ⚠️ Hanya host yang bisa memulai: ${tagOf(game.players[0])}`), mentions: [game.players[0].mention] }, { quoted: ctx.m }); return true; }
    if (game.players.length < buatOpts.minPlayers) { await ctx.reply(q(`✧ ⚠️ Minimal ${buatOpts.minPlayers} pemain. Ketik *join* untuk masuk.`)); return true; }
    await startGame(game);
    return true;
  }
  if (word === 'keluar' && idx > 0) return leaveRoom(ctx, game, idx);
  if (word === 'keluar' && idx === 0) { await ctx.reply(q('✧ ⚠️ Host tidak bisa keluar. Ketik *batal* untuk menutup room.')); return true; }
  if (word === 'batal' && idx === 0) { closeGame(game); await endCard(game, q('✦ Room Buat Anime dibatalkan oleh host.')); return true; }
  return false;
}

/* ------------------------------------------------------------------ poling */
/** Pesan masuk berisi suara poling? true bila milik poling Buat Anime (handler tidak meneruskannya ke yang lain). */
export function recordBuatPollVote(sock, m) {
  const pu = normalizeMessageContent(m?.message)?.pollUpdateMessage;
  if (!pu) return false;
  const ck = pu.pollCreationMessageKey;
  const ref = ck?.id ? pollIndex.get(ck.id) : null;
  if (!ref) return false;
  const { game, player, round } = ref;
  if (!alive(game) || player.phase !== 'pick' || player.picks.length !== round) return true;   // poling lama / sudah terkunci
  const secret = ref.pollMsg?.message?.messageContextInfo?.messageSecret;
  if (!secret || !pu.vote) return true;
  const me = uniq([sock.user?.id, sock.user?.lid, sock.authState?.creds?.me?.id, sock.authState?.creds?.me?.lid]).map((x) => { try { return jidNormalizedUser(x); } catch { return x; } });
  const voters = uniq([m.key.participantAlt, m.key.participant, m.key.remoteJidAlt, m.key.remoteJid]);
  for (const creator of me) for (const voter of voters) {
    try {
      const vote = decryptPollVote(pu.vote, { pollEncKey: secret, pollCreatorJid: creator, pollMsgId: ck.id, voterJid: voter });
      const picked = (vote.selectedOptions || []).map((b) => Buffer.from(b).toString('hex'))[0];
      const key = picked ? ref.hashes.get(picked) : null;
      if (key) { if (sock) game.sock = sock; applyPick(game, player, key, { round }); }
      return true;   // suara kosong (ditarik) diabaikan: pilihan pertama yang dikunci
    } catch { /* kombinasi id lain */ }
  }
  return true;
}

/* ------------------------------------------------------------------ batal */
export async function cancelGame(ctx) {
  if (!ctx.isGroup) return ctx.reply(q('✧ ⚠️ Hanya di grup.'));
  const game = games.get(ctx.jid);
  if (!game) return ctx.reply(q('✧ ⚠️ Tidak ada Buat Anime yang berjalan di grup ini.'));
  const isHost = indexOfPlayer(game, idsOf(ctx.sender.ids)) === 0;
  if (!isHost && !ctx.isAdmin && !ctx.isOwner) return ctx.reply(q('✧ ⚠️ Hanya host game atau admin grup yang bisa membatalkan.'));
  const early = game.status === 'lobby' || game.status === 'challenge';
  closeGame(game);
  if (early && game.card && await endCard(game, q('✦ Buat Anime dibatalkan.'))) { ctx.react?.('✅'); return; }
  return ctx.reply(q('✦ Buat Anime dibatalkan.'));
}

/* ------------------------------------------------------------------ untuk tes */
export const _state = {
  get: (jid) => games.get(jid) || null, size: () => games.size, polls: () => pollIndex,
  applyPick: (game, p, key, opts) => applyPick(game, p, key, opts),
  reset() { for (const g of [...games.values()]) closeGame(g); },
};
