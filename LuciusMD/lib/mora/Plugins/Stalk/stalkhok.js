/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .stalkhok <nickname | openid | link share> : profil publik Honor of Kings Global dari Camp (Library/Stalk/hok.js), tanpa API key / akun.
// Isi: nickname, openid, karakter, honor (gelar, rank, lane, hero), clan, posting Camp. Poster Canvas (Library/Stalk/hokposter.js) + SEMUA teks ikut di caption.
// Server tidak punya pencarian nama: nama dicari di DIREKTORI pemain publik Camp (±3.800 pemain, cache disk 12 jam di Database/hok-directory.json).
// Pemain di luar direktori: pakai openid atau link share laporan mingguan. Kartu proses (slow: true). Butuh Node 18+.

import fs from 'node:fs';
import path from 'node:path';
import { card, err, row } from '../../Library/Menu/ui.js';
import { kirimPoster } from '../../Library/Menu/capfit.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { DATA_DIR } from '../../Library/Core/paths.js';
import { S } from '../../Library/Core/setting.js';
import hok, { HokError } from '../../Library/Stalk/hok.js';
import { ambilGambar } from '../../Library/Stalk/mlgambar.js';
import { renderHokPoster, dariHok } from '../../Library/Stalk/hokposter.js';

const DIR_FILE = path.join(DATA_DIR, 'hok-directory.json');
const TTL = 12 * 3600e3;
const num = (v) => (v === null || v === undefined || v === '' ? '-' : Number(v).toLocaleString('id-ID'));
const cut = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const tgl = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '-' : new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10); };
const wib = () => `${new Date(Date.now() + 7 * 3600e3).toISOString().replace('T', ' ').slice(0, 16)} WIB`;

/* ---------- direktori pemain (satu refresh sekali jalan, cache disk) ---------- */
let sedangRefresh = null;
function simpanDirektori() {
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(DIR_FILE, JSON.stringify(hok.directoryPlayers())); } catch (e) { console.log('[STALKHOK] gagal simpan direktori:', e.message); }
}
async function siapkanDirektori() {
  if (hok.directoryPlayers().length) return;
  if (sedangRefresh) return sedangRefresh;
  sedangRefresh = (async () => {
    try { const st = fs.statSync(DIR_FILE); if (Date.now() - st.mtimeMs < TTL && hok.loadDirectory(JSON.parse(fs.readFileSync(DIR_FILE, 'utf8'))) > 500) return; } catch { /* tidak ada cache */ }
    await hok.refreshDirectory();
    simpanDirektori();
  })();
  try { await sedangRefresh; } finally { sedangRefresh = null; }
}

/** input -> { openid } | { nama }. Link share laporan mingguan & openid langsung didukung. */
function baca(input) {
  const t = String(input || '').trim();
  if (/^https?:\/\//i.test(t)) { try { const o = hok.parseShareLink(t)?.openid; if (o) return { openid: String(o) }; } catch { /* bukan link share */ } }
  if (/^\d{10,}$/.test(t)) return { openid: t };
  return { nama: t };
}

/** Profil Camp -> baris teks (dipakai caption poster dan kartu cadangan). */
export function buildLines(profile, lain = []) {
  const id = profile.identity || {}; const hon = profile.honor || id.honor || null;
  const lines = [`👑 ${cut(id.nickname || id.characName || 'Tanpa nama', 40)}`, ''];
  lines.push(row('OpenID', profile.openid));
  if (id.characName && id.characName !== id.nickname) lines.push(row('Karakter', cut(id.characName, 30)));
  if (id.roleJobName) lines.push(row('Role', cut(id.roleJobName, 24)));
  if (hon && (hon.honorTitle || hon.rank)) {
    lines.push('', '◈ Honor', row('Gelar', hon.honorTitle || '-'), row('Rank', hon.rank ? `#${num(hon.rank)}` : '-'));
    if (hon.lane) lines.push(row('Lane', hon.lane));
    if (hon.location) lines.push(row('Lokasi', hon.location));
    if (hon.heroId) lines.push(row('Hero ID', hon.heroId));
  } else lines.push('', '▫️ Honor tidak dipasang di profil Camp');
  if (profile.clans?.length) {
    lines.push('', `◈ Clan (${profile.clans.length})`);
    for (const k of profile.clans.slice(0, 3)) lines.push(`• ${cut(`${k.prefix ? `[${k.prefix}] ` : ''}${k.name}`, 26)} — ${num(k.memberCount)}/${num(k.maxMemberCount)}${k.location ? ` · ${cut(k.location, 22)}` : ''}`);
    if (profile.clans.length > 3) lines.push(`… +${profile.clans.length - 3} clan lain`);
  }
  if (profile.posts?.length) {
    const jml = (k) => profile.posts.reduce((n, p) => n + (Number(p[k]) || 0), 0);
    lines.push('', '◈ Posting Camp', row('Posting', `${profile.posts.length} terbaru (terakhir ${tgl(profile.posts[0].createdAt)})`), row('Like / Komentar', `${num(jml('likes'))} / ${num(jml('comments'))}`));
  }
  if (lain.length) { lines.push('', '◈ Cocok lainnya'); for (const m of lain.slice(0, 4)) lines.push(`• ${cut(m.nickname || m.characName, 22)} — ${m.openid}`); }
  lines.push('', row('Dicek', wib()));
  return lines;
}

export default {
  sec: 'Game', slow: true, cooldown: 10, name: 'stalkhok', alias: ['hokstalk', 'stalkhonorofkings', 'honorofkingsstalk'],
  desc: 'Stalk profil Honor of Kings: honor, clan, posting Camp (cari nama / openid, tanpa API key)', usage: '<nickname | openid | link share>',
  run: safe(async (ctx) => {
    const p = mainPrefix();
    const input = String(ctx.text || '').trim();
    if (!input) return ctx.reply(err(`Tulis nickname, openid, atau link share Honor of Kings-nya.\n> Contoh: ${p}stalkhok Eldonato · ${p}stalkhok 12240462726550458391`));
    const q = baca(input);
    let target = q.openid ? { openid: q.openid } : null, lain = [], profile;
    try {
      if (!target) {
        await siapkanDirektori();
        const before = hok.directoryPlayers().length;
        const cocok = await hok.findPlayers(q.nama, { limit: 5 });
        if (hok.directoryPlayers().length > before) simpanDirektori();   // pencarian ulang menambah pemain
        if (!cocok.length) throw new FriendlyError(`Pemain "${cut(q.nama, 30)}" tidak ada di direktori publik Camp. Server tidak punya pencarian nama; coba tulis nickname persis, atau pakai openid / link share laporan mingguannya.`);
        target = cocok[0]; lain = cocok.slice(1);
      }
      profile = await hok.getCampPlayer(target.openid);
    } catch (e) {
      if (e instanceof FriendlyError) throw e;
      console.log('[STALKHOK]', e?.stack || e);
      if (e instanceof HokError && e.code === 'CAMP_AUTH') throw new FriendlyError('Server Camp menolak permintaan (token ditolak). Coba lagi sebentar.');
      throw new FriendlyError(`Gagal mengambil data: ${String(e?.message || 'tidak diketahui').slice(0, 120)}`);
    }
    if (!profile.identity && !profile.honor && !profile.clans.length && !profile.posts.length) {
      console.log('[STALKHOK] kosong:', JSON.stringify(profile.errors));
      throw new FriendlyError(`Tidak ada data publik untuk openid ${cut(target.openid, 24)} di Camp. Cek lagi openid-nya.`);
    }
    const lines = buildLines(profile, lain);
    try {
      const id = profile.identity || {};
      const [avatar, regionIcon] = await Promise.all([ambilGambar(id.avatar), ambilGambar(id.regionIcon)]);
      return await kirimPoster(ctx, renderHokPoster(dariHok(profile, { avatar, regionIcon }), { watermark: S.str('layanan.mlbb.watermark', 'ZammsDev - LuciusMD') }).buffer, 'HONOR OF KINGS STALK', lines);
    } catch (e) { console.log('[STALKHOK] poster gagal, pakai kartu teks:', e?.message || e); }
    return ctx.reply(card('HONOR OF KINGS STALK', lines));
  }),
};
