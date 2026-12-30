/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .stalkbs <UID> : cek akun Blood Strike (NetEase) dari UID lewat endpoint publik (Library/Stalk/bloodstrike.js), tanpa API key / akun.
// Isi: nickname, UID, negara, platform, server, limit pembelian. Login NetEase & account ID TIDAK pernah dibaca/ditampilkan (includePii: false).
// Statistik match / level tidak dibuka server secara publik. Poster Canvas (Library/Stalk/bsposter.js) + SEMUA teks ikut di caption. Gagal -> kartu teks.
// Kartu proses (slow: true): "Memproses..." lalu di-edit jadi hasil. Butuh Node 18+.

import { card, err, row } from '../../Library/Menu/ui.js';
import { kirimPoster } from '../../Library/Menu/capfit.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { S } from '../../Library/Core/setting.js';
import bs from '../../Library/Stalk/bloodstrike.js';
import { renderBsPoster, dariBs } from '../../Library/Stalk/bsposter.js';

const num = (v) => (v === null || v === undefined || v === '' ? '-' : Number(v).toLocaleString('id-ID'));
const cut = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const wib = () => `${new Date(Date.now() + 7 * 3600e3).toISOString().replace('T', ' ').slice(0, 16)} WIB`;
const negara = (k) => { try { return new Intl.DisplayNames(['id'], { type: 'region' }).of(String(k).toUpperCase()) || k; } catch { return k; } };
const platform = (ch) => { const c = String(ch || '').split('@')[1] || ''; return ({ google_play: 'Google Play', appstore: 'App Store', app_store: 'App Store' })[c.toLowerCase()] || c.replace(/_/g, ' '); };

/** Hasil resolveRole() -> baris teks (dipakai caption poster dan kartu cadangan). */
export function buildLines(r) {
  const lim = r.limits || {}; const prod = lim.products || [], wl = lim.whitelist || [], per = lim.period || [];
  const lines = [`🩸 ${cut(r.nickname || 'Tanpa nama', 40)}`, ''];
  lines.push(row('UID', r.uid ?? '-'));
  if (r.country) lines.push(row('Negara', `${r.country}${negara(r.country) && negara(r.country) !== r.country ? ` · ${negara(r.country)}` : ''}`));
  if (platform(r.channel)) lines.push(row('Platform', platform(r.channel)));
  if (r.hostId !== null && r.hostId !== undefined) lines.push(row('Server', `Global · host ${r.hostId}`));
  if (r.level !== null && r.level !== undefined) lines.push(row('Level', num(r.level)));
  if (prod.length || wl.length || per.length) {
    lines.push('', '◈ Limit Pembelian', row('Produk dibatasi', num(prod.length)), row('Whitelist', num(wl.length)), row('Limit periode', num(per.length)));
    for (const p of prod.slice(0, 3)) lines.push(`• ${cut(p.goodsid, 34)} — ${num(p.buy_num ?? 0)}/${num(p.limit_num ?? 0)}`);
    for (const p of per.slice(0, 2)) { const k = p.limit_num ? Object.keys(p.limit_num)[0] : ''; lines.push(`• ${cut(p.goodsid, 30)} — ${k ? `${{ weekly: 'mingguan', daily: 'harian', monthly: 'bulanan' }[k] || k} ` : ''}${num(p.buy_num?.[k] ?? 0)}/${num(p.limit_num?.[k] ?? 0)}`); }
  }
  lines.push('', '▫️ Level & statistik match tidak dibuka server secara publik', '', row('Dicek', wib()));
  return lines;
}

export default {
  sec: 'Game', slow: true, cooldown: 8, name: 'stalkbs', alias: ['bsstalk', 'stalkbloodstrike', 'bloodstrikestalk'],
  desc: 'Cek akun Blood Strike dari UID: nickname, negara, platform, limit pembelian (tanpa API key)', usage: '<UID>',
  run: safe(async (ctx) => {
    const p = mainPrefix();
    const uid = String(ctx.text || '').replace(/[^0-9]/g, '');
    if (!String(ctx.text || '').trim()) return ctx.reply(err(`Tulis UID Blood Strike-nya.\n> Contoh: ${p}stalkbs 827066497066`));
    if (uid.length < 6 || uid.length > 16) throw new FriendlyError('UID tidak valid. UID Blood Strike itu angka 6 sampai 16 digit (lihat di profil game).');
    let r;
    try { r = await bs.resolveRole(uid, { includePii: false }); } catch (e) {
      console.log('[STALKBS]', e?.stack || e);
      throw new FriendlyError(`Gagal mengambil data: ${String(e?.message || 'tidak diketahui').slice(0, 120)}`);
    }
    if (!r.ok) {
      console.log('[STALKBS] gagal:', r.code, r.message);
      if (r.reason === 'not_found') throw new FriendlyError(`UID ${uid} tidak ditemukan. Cek lagi angkanya (UID, bukan ID login).`);
      throw new FriendlyError(`Server menolak permintaan (${String(r.message || r.code || r.status || 'tidak diketahui').slice(0, 80)}). Coba lagi sebentar.`);
    }
    const lines = buildLines(r);
    try { return await kirimPoster(ctx, renderBsPoster(dariBs(r), { watermark: S.str('layanan.mlbb.watermark', 'ZammsDev - LuciusMD') }).buffer, 'BLOOD STRIKE STALK', lines); } catch (e) { console.log('[STALKBS] poster gagal, pakai kartu teks:', e?.message || e); }
    return ctx.reply(card('BLOOD STRIKE STALK', lines));
  }),
};
