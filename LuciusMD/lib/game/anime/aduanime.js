/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Adu Anime (.budgetanime) — fondasi data. Hanya membaca Database/aduanime.db (tabel `karakter`), tidak pernah menulis ke database.
// Foto karakter yang diganti owner (.gantippanime) disimpan sebagai file Database/aduanime-pp/<id>.jpg dan otomatis menimpa url_gambar.
// Isi: daftar anime, filter anime/tier, undian karakter tanpa kembar, caption foto (3 baris + bintang), baca argumen command.
// Fase 2 (lelang) dan Fase 3 (hasil + hadiah) memakai fungsi-fungsi di sini.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { PATHS } from '../../inti/paths.js';

/** Database karakter (bawaan proyek, hanya dibaca) — sama seperti Database/soal.db, selalu di folder proyek. */
export const ADUANIME_DB = new URL('./aduanime.json', import.meta.url);
/** Foto karakter buatan owner: <id>.jpg (nama file = id karakter). */
export const PP_DIR = path.join(PATHS.database, 'aduanime-pp');
export const TIERS = ['SS', 'S', 'A', 'B', 'C'];
export const STAR = { SS: 5, S: 4, A: 3, B: 2, C: 1 };
export const OPTS = { defaultBudget: 20_000, minBudget: 100, minBid: 100, defaultCount: 10, maxCount: 30, bidSeconds: 10, firstBidSeconds: 20, rewardMoney: 20_000, xpWin: [50, 100], xpLose: [20, 50], minPlayers: 2, maxPlayers: 6, roundsByPlayers: { 2: 10, 3: 15, 4: 20, 5: 25, 6: 30 } };
/** Jumlah ronde bawaan menurut kapasitas room (2 pemain = 10, 3 = 15, ... 6 = 30). */
export const defaultRounds = (players = 2) => OPTS.roundsByPlayers[players] || OPTS.defaultCount;

export const stars = (tier) => '⭐'.repeat(STAR[String(tier).toUpperCase()] || 0);
const norm = (s) => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

let cache = null, cacheKey = '';
/** Karakter mentah dari database (di-cache; muat ulang otomatis kalau file .db berubah). */
function baseCharacters() {
  cache ||= JSON.parse(fs.readFileSync(ADUANIME_DB, 'utf8'));
  return cache;
}

/** id karakter yang fotonya sudah diganti owner (isi folder Database/aduanime-pp). */
function ppIds() {
  try { return new Set(fs.readdirSync(PP_DIR).map((f) => /^(\d+)\.jpg$/.exec(f)?.[1]).filter(Boolean).map(Number)); }
  catch { return new Set(); }
}
export const ppFile = (id) => path.join(PP_DIR, `${Number(id)}.jpg`);

/** Semua karakter. Foto buatan owner menimpa url_gambar (berupa path file lokal; squareImage & kolase bisa membacanya). */
export function allCharacters() {
  const base = baseCharacters(), pp = ppIds();
  if (!pp.size) return base;
  return base.map((c) => (pp.has(c.id) ? { ...c, url_gambar: ppFile(c.id), pp: true } : c));
}

/* ------------------------------------------------------------------ daftar karakter + ganti foto */
/** Nama tampil di daftar: spasi jadi garis bawah (Yuji_Itadori) — dipakai juga untuk mengetik nama di .gantippanime. */
export const underscored = (name) => String(name ?? '').trim().replace(/\s+/g, '_');

/** Karakter satu anime, urut abjad (tanpa tier). */
export const charactersOf = (animeName) => allCharacters().filter((c) => c.anime === animeName)
  .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.id - b.id);

/**
 * Cari satu karakter dari teks (garis bawah / spasi / huruf besar-kecil / tanda kurung tidak berpengaruh).
 * Boleh diikuti "| judul anime" kalau ada nama kembar di beberapa anime.
 * Return { ok, char } | { ok:false, error, matches? }.
 */
export function findCharacter(input) {
  const [namePart, animePart] = String(input ?? '').split('|').map((x) => x.trim());
  const t = norm(namePart);
  if (!t) return { ok: false, error: 'Nama karakter kosong.' };
  let pool = allCharacters();
  if (animePart) {
    const a = resolveAnime(animePart);
    if (!a.ok) return a;
    if (a.anime) pool = pool.filter((c) => c.anime === a.anime);
  }
  let hit = pool.filter((c) => norm(c.name) === t);
  if (!hit.length) hit = pool.filter((c) => norm(c.name).startsWith(t));
  if (!hit.length) hit = pool.filter((c) => norm(c.name).includes(t));
  if (!hit.length) { const w = t.split(' '); hit = pool.filter((c) => { const n = norm(c.name).split(' '); return w.every((x) => n.includes(x)); }); }   // urutan kata bebas: Gojo_Satoru = Satoru Gojo
  if (!hit.length) return { ok: false, error: `Karakter "${namePart}" tidak ditemukan. Lihat nama yang benar: .listchar <judul anime>` };
  if (hit.length > 1) return { ok: false, error: 'Nama itu cocok dengan lebih dari satu karakter, tulis lebih lengkap atau tambahkan judul anime (Nama_char | Judul anime).', matches: hit };
  return { ok: true, char: hit[0] };
}

/** Simpan foto baru karakter (ukuran bebas: besar/kecil sama saja, otomatis diperkecil bila terlalu besar). return path file. */
export async function setCharacterPhoto(id, buffer) {
  let sharp;
  try { sharp = (await import('sharp')).default; } catch { throw new Error('Modul sharp belum terpasang, foto tidak bisa diproses.'); }
  let out;
  try {
    out = await sharp(buffer).rotate().flatten({ background: '#ffffff' })
      .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
  } catch { throw new Error('File itu bukan gambar yang bisa dibaca.'); }
  fs.mkdirSync(PP_DIR, { recursive: true });
  const file = ppFile(id), tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, out); fs.renameSync(tmp, file);   // tulis utuh dulu, baru ganti: tidak pernah ada foto setengah jadi
  return file;
}

/** [{ no, name, count }] urut abjad — nomornya dipakai di .listaduanime dan di command. */
export function animeList() {
  const m = new Map();
  for (const c of allCharacters()) m.set(c.anime, (m.get(c.anime) || 0) + 1);
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, count], i) => ({ no: i + 1, name, count }));
}

/** 'all' | nomor | nama (boleh sebagian). Return { ok, anime: nama|null(semua), error? } */
export function resolveAnime(input) {
  const t = norm(input);
  if (!t || ['all', 'semua'].includes(t)) return { ok: true, anime: null };
  const list = animeList();
  if (/^\d+$/.test(t)) { const a = list.find((x) => x.no === Number(t)); return a ? { ok: true, anime: a.name } : { ok: false, error: `Nomor anime 1-${list.length}. Lihat daftar: .listaduanime` }; }
  const hit = list.find((a) => norm(a.name) === t) || list.find((a) => norm(a.name).startsWith(t)) || list.find((a) => norm(a.name).includes(t));
  return hit ? { ok: true, anime: hit.name } : { ok: false, error: `Anime "${input}" tidak ada. Lihat daftar: .listaduanime` };
}

/** 'all' | ss | s | a | b | c. Return { ok, tier: 'SS'..|null(semua) } */
export function resolveTier(input) {
  const t = String(input ?? '').trim().toUpperCase();
  if (!t || t === 'ALL' || t === 'SEMUA') return { ok: true, tier: null };
  return TIERS.includes(t) ? { ok: true, tier: t } : { ok: false, error: 'Tier: all, SS, S, A, B, atau C.' };
}

/** Karakter yang cocok dengan filter. */
export const poolOf = ({ anime = null, tier = null } = {}) => allCharacters().filter((c) => (!anime || c.anime === anime) && (!tier || c.tier === tier));

/** Undi `count` karakter berbeda dari pool (acak aman). Pool lebih kecil dari count -> dapat sebanyak pool. */
export function pickCharacters(filter, count) {
  const pool = poolOf(filter);
  for (let i = pool.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, Math.max(0, count));
}

/** Ikon + gelar per tier (variasi tampilan; urutan bintang tetap dari STAR). */
export const TIER_STYLE = { SS: { icon: '👑', title: 'Mythic' }, S: { icon: '💎', title: 'Legend' }, A: { icon: '🔥', title: 'Epic' }, B: { icon: '🌿', title: 'Rare' }, C: { icon: '⚪', title: 'Common' } };
/**
 * Caption foto — selalu 3 baris, tanpa combat:
 *   > 🎴 Ronde 2/8 • Tensura      (tanpa `round`: > 🎴 Tensura)
 *   > Rimuru Tempest (Ultimate)
 *   > 👑 Tier SS • Mythic ⭐⭐⭐⭐⭐
 */
export function captionOf(c, { round = 0, total = 0 } = {}) {
  const t = TIER_STYLE[String(c.tier).toUpperCase()] || { icon: '▫️', title: '' };
  const head = round && total ? `🎴 Ronde ${round}/${total} • ${c.anime}` : `🎴 ${c.anime}`;
  return `> ${head}\n> ${c.name}\n> ${t.icon} Tier ${c.tier}${t.title ? ` • ${t.title}` : ''} ${stars(c.tier)}`;
}
export const sumCombat = (list) => list.reduce((n, c) => n + (Number(c.combat) || 0), 0);
export const rupiah = (n) => Number(n).toLocaleString('id-ID');

/**
 * Baca teks setelah `.budgetanime` -> [budget] [ronde] [anime] [tier]. Semua boleh kosong.
 * Angka >= 100 (atau berakhiran k/rb) = budget; angka kecil (< 100) = jumlah ronde. Contoh:
 *   "" (semua bawaan) | "30000 10 all ss" | "30k 15 one piece a" | "15" (hanya ronde) | "5000 naruto"
 * `defaultCount` = ronde bawaan room (10 untuk 2 pemain, 15 untuk 3, dst). Ronde dibatasi isi pool.
 * Return { ok, budget, anime, tier, count } atau { ok:false, error }.
 */
export function parseSettings(text, defaultCount = OPTS.defaultCount) {
  const tok = String(text ?? '').split(/\s+/).filter((x) => x && !x.startsWith('@'));
  let budget = OPTS.defaultBudget, count = defaultCount;
  const kb = tok[0] && /^(\d+(?:[.,]\d+)?)(k|rb)?$/i.exec(tok[0]);
  if (kb) {
    const n = Number(kb[1].replace(',', '.')) * (kb[2] ? 1000 : 1);
    if (kb[2] || n >= OPTS.minBudget) { budget = Math.round(n); tok.shift(); }
  }
  if (budget < OPTS.minBudget) return { ok: false, error: `Budget minimal ${rupiah(OPTS.minBudget)}.` };
  if (tok[0] && /^\d+$/.test(tok[0])) {
    count = Number(tok.shift());
    if (count < 1) return { ok: false, error: 'Jumlah ronde minimal 1.' };
    if (count > OPTS.maxCount) return { ok: false, error: `Maksimal ${OPTS.maxCount} ronde.` };
  }
  let tier = { ok: true, tier: null };
  if (tok.length) { const last = tok[tok.length - 1]; if (/^(all|semua|ss|s|a|b|c)$/i.test(last)) { tier = resolveTier(last); tok.pop(); } }
  const anime = resolveAnime(tok.join(' '));
  if (!anime.ok) return anime;
  const pool = poolOf({ anime: anime.anime, tier: tier.tier }).length;
  if (!pool) return { ok: false, error: 'Tidak ada karakter dengan kombinasi anime dan tier itu.' };
  return { ok: true, budget, anime: anime.anime, tier: tier.tier, count: Math.min(count, pool) };
}
