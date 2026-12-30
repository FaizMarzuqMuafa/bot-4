/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .stalkgng <nickname | ID akun> : stalk pemain Gold and Glory (com.dois.greedgame) lewat API resmi game (Library/Stalk/goldandglory.js).
// Bot memakai SATU akun guest (disimpan di Database/gng-creds.json, dibuat otomatis saat pertama dipakai) dan sesinya dipakai ulang.
// Poster Canvas (Library/Stalk/gngposter.js) + SEMUA teks ikut di caption (kelebihan dikirim sebagai pesan lanjutan); gagal -> kartu teks. Ikon item opsional di Assets/Gng/item-<id>.webp.
// Kartu proses (slow: true): "Memproses..." lalu di-edit jadi hasil. Butuh Node 18+.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadImage } from '@napi-rs/canvas';
import { card, err, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { DATA_DIR } from '../../Library/Core/paths.js';
import { S } from '../../Library/Core/setting.js';
import gng, { GngError } from '../../Library/Stalk/goldandglory.js';
import { renderGngPoster, dariGng } from '../../Library/Stalk/gngposter.js';
import { kirimPoster } from '../../Library/Menu/capfit.js';

const CREDS = path.join(DATA_DIR, 'gng-creds.json');
const ICONS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../Assets/Gng');   // ikon item: item-<id>.webp|png (opsional)
const num = (v) => (v === null || v === undefined || v === '' ? '-' : Number(v).toLocaleString('id-ID'));
const cut = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const ITEM = { 730098: 'Crown', 730148: 'Great Sword', 730338: 'Triptych' };   // nama item yang sudah diketahui, lainnya tampil sebagai #ID
const wib = (sec) => (sec ? new Date(Number(sec) * 1000 + 7 * 3600e3).toISOString().replace('T', ' ').slice(0, 16) + ' WIB' : '-');
const durasi = (sec) => { const s = Math.floor(Number(sec) || 0); if (!s) return '-'; const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}j ${m}m` : `${m}m`; };

/* ---------- sesi (satu akun guest, dipakai ulang) ---------- */
let sesi = null; let sedangLogin = null;

function bacaCreds() {
  try { const c = JSON.parse(fs.readFileSync(CREDS, 'utf8')); return c?.openId && c?.accessToken && (!c.expiresAt || c.expiresAt * 1000 > Date.now() + 3600e3) ? c : null; } catch { return null; }
}
function simpanCreds(c) {
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(CREDS, JSON.stringify(c)); } catch (e) { console.log('[STALKGNG] gagal simpan akun guest:', e.message); }
}

async function masuk(baru = false) {
  if (!baru && sesi) return sesi;
  if (sedangLogin) return sedangLogin;
  sedangLogin = (async () => {
    let creds = baru ? null : bacaCreds();
    try { sesi = await gng.login(creds ? { creds } : {}); } catch (e) {
      if (!creds) throw e;
      sesi = await gng.login();   // akun guest lama ditolak -> buat baru
    }
    simpanCreds(sesi.guest);
    return sesi;
  })();
  try { return await sedangLogin; } finally { sedangLogin = null; }
}

/** Jalankan fn(sesi); sesi kedaluwarsa (401) -> refresh, masih gagal -> login ulang dengan akun guest baru. */
async function denganSesi(fn) {
  let s = await masuk();
  try { return await fn(s); } catch (e) {
    if (!(e instanceof GngError) || e.code === 'BR_ACCOUNT_NOT_FOUND' || (e.status && e.status !== 401)) throw e;
    try { await gng.refresh(s); return await fn(s); } catch (e2) {
      if (e2 instanceof GngError && e2.code === 'BR_ACCOUNT_NOT_FOUND') throw e2;
      s = await masuk(true); return fn(s);
    }
  }
}

/** Ikon item dari Assets/Gng (yang tidak ada -> tile permata di poster). */
async function ikonItem(ids) {
  const out = {};
  for (const id of new Set(ids.filter(Boolean))) {
    for (const ext of ['webp', 'png']) {
      const f = path.join(ICONS, `item-${id}.${ext}`);
      if (fs.existsSync(f)) { try { out[id] = await loadImage(fs.readFileSync(f)); } catch { /* lanjut */ } break; }
    }
  }
  return out;
}
async function bikinPoster(r) {
  const icons = await ikonItem((r.savedItems || []).slice(0, 8).map((s) => s.item?.id));
  return renderGngPoster(dariGng(r, { names: ITEM, icons }), { watermark: S.str('layanan.mlbb.watermark', 'ZammsDev - LuciusMD') }).buffer;
}

/* ---------- tampilan ---------- */
export function buildLines(r) {
  const a = r.account || {}; const l = r.lifeStats || {}; const se = r.seasonStats || {};
  const lines = [`👑 ${cut(a.nickname || 'Tanpa nama', 40)}`, ''];
  lines.push(row('Account ID', a.accountId ?? '-'), row('Level', `${num(a.level)} (EXP ${num(a.exp)})`), row('Region', a.lockRegion || '-'), row('Login terakhir', wib(a.lastLoginAt)));
  const rk = a.rank || {};
  if (rk.rank || rk.rankPoints || r.maxRank) lines.push(row('Rank', `${num(rk.rank)} (${num(rk.rankPoints)} pts) · Tertinggi ${num(r.maxRank || rk.maxRank)}`));
  lines.push('', '◈ Kekayaan');
  lines.push(row('Koleksi', num(r.collectionValue)), row('Koin', num(r.coinsValue)), row('Gudang', num(r.warehouseValue)), row('Camp', num(r.campValue)));
  if (r.savedCoins) lines.push(row('Koin tersimpan', num(r.savedCoins)));
  for (const [judul, st] of [['Statistik Seumur Hidup', l], ['Statistik Musim Ini', se]]) {
    if (!st.matchCount) continue;
    lines.push('', `◈ ${judul}`, row('Match', `${num(st.matchCount)} (${num(st.wins)} menang${st.matchCount ? ` · ${Math.round(((st.wins || 0) / st.matchCount) * 100)}%` : ''})`), row('Kill', num(st.kills)), row('Nilai loot', `${num(st.totalNewItemsValue)} (maks ${num(st.maxNewItemsValue)})`), row('Waktu bertahan', durasi(st.totalSurvivalTime)));
  }
  if (!l.matchCount && !se.matchCount) lines.push('', '▫️ Statistik kosong (belum ada match / personal show dimatikan)');
  if (r.savedItems?.length) {
    lines.push('', '◈ Item Tersimpan');
    for (const s of r.savedItems.slice(0, 8)) { const id = s.item?.id; lines.push(`• ${ITEM[id] || `#${id}`}${s.item?.count > 1 ? ` ×${num(s.item.count)}` : ''}${s.item?.gearScore ? ` · GS ${num(s.item.gearScore)}` : ''}`); }
    if (r.savedItems.length > 8) lines.push(`… +${r.savedItems.length - 8} item lain`);
  }
  if (r.badges?.length) lines.push('', row('Badge', `${r.badges.length} jenis (${num(r.badges.reduce((n, b) => n + (b.count || 0), 0))} total)`));
  return lines;
}

export default {
  sec: 'Game', slow: true, cooldown: 8, name: 'stalkgng', alias: ['gngstalk', 'stalkgoldandglory', 'stalkgg'],
  desc: 'Stalk akun Gold and Glory: level, rank, kekayaan, statistik, item (tanpa API key)', usage: '<nickname | ID akun>',
  run: safe(async (ctx) => {
    const p = mainPrefix();
    const input = String(ctx.text || '').trim();
    if (!input) return ctx.reply(err(`Tulis nickname atau ID akun Gold and Glory-nya.\n> Contoh: ${p}stalkgng gold · ${p}stalkgng 10074665`));
    let hasil;
    try {
      hasil = await denganSesi(async (s) => {
        if (/^\d{3,12}$/.test(input)) {   // angka murni = ID akun; kalau tidak ada, coba sebagai nickname
          try { return { profile: await gng.stalk(s, Number(input)) }; } catch (e) { if (!(e instanceof GngError) || e.code !== 'BR_ACCOUNT_NOT_FOUND') throw e; }
        }
        const { profile } = await gng.find(s, input);
        return { profile };
      });
    } catch (e) {
      console.log('[STALKGNG]', e?.stack || e);
      if (e instanceof GngError && e.code === 'BR_ACCOUNT_NOT_FOUND') throw new FriendlyError(`Akun "${cut(input, 30)}" tidak ditemukan. Cek ejaan nickname atau ID-nya.`);
      if (e instanceof GngError && /REGION_NOT_OPEN/.test(`${e.code} ${e.message}`)) throw new FriendlyError('Server Gold and Glory menolak region server ini (BR_AUTH_REGION_NOT_OPEN). Coba lagi nanti atau ganti IP server.');
      throw new FriendlyError(`Gagal mengambil data: ${String(e?.message || 'tidak diketahui').slice(0, 120)}`);
    }
    try { return await kirimPoster(ctx, await bikinPoster(hasil.profile), 'GOLD AND GLORY STALK', buildLines(hasil.profile)); } catch (e) { console.log('[STALKGNG] poster gagal, pakai kartu teks:', e?.message || e); }
    return ctx.reply(card('GOLD AND GLORY STALK', buildLines(hasil.profile)));
  }),
};
