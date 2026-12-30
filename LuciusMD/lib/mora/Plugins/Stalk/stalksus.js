/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .stalksus <Space ID> : stalk pemain Super Sus.
//
// SUMBER DATA, dicoba berurutan:
//   1) Library/Stalk/supersusgame.js — PROTOKOL GAME langsung (TCP, login tamu). Server masih
//      sering menolak pencarian dengan kode status 8 (lihat riwayat chat) — kalau itu terjadi,
//      otomatis lanjut ke sumber 2, BUKAN dianggap error fatal.
//   2) Library/Stalk/supersus.js — endpoint web top-up (fallback): trofi, gender, status akun
//      (ban/blacklist/whitelist/dewasa/webpay), limit pembelian. Tidak punya rank/skin/match.
//
// SATU desain poster (Library/Stalk/susposterlight.js, tema Editorial terang) dipakai untuk
// KEDUA sumber — poster itu sendiri yang menyembunyikan blok yang datanya tidak ada, supaya
// hasilnya tidak pernah kelihatan dua gaya berbeda seperti sebelum ini dirapikan.
//
// Kartu proses (slow: true): "Memproses..." lalu di-edit jadi hasil.

import { card, err, row } from '../../Library/Menu/ui.js';
import { kirimPoster } from '../../Library/Menu/capfit.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { S } from '../../Library/Core/setting.js';
import game, { SupersusGameError } from '../../Library/Stalk/supersusgame.js';
import sus, { SupersusError } from '../../Library/Stalk/supersus.js';
import { renderSusLightPoster } from '../../Library/Stalk/susposterlight.js';

const num = (v) => (v === null || v === undefined || v === '' ? '-' : Number(v).toLocaleString('id-ID'));
const cut = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const wib = (iso) => { const d = iso ? new Date(iso) : new Date(); return `${new Date(d.getTime() + 7 * 3600e3).toISOString().replace('T', ' ').slice(0, 16)} WIB`; };
const yn = (v, ya, tidak) => (v === null || v === undefined ? 'tidak diketahui' : v ? ya : tidak);
const ada = (v) => v !== null && v !== undefined && v !== '';

/** Satukan hasil dari source mana pun jadi satu bentuk, dibaca oleh susposterlight.js dan buildLines(). */
function dariGame(r) {
  return {
    source: 'game', name: r.name, spaceId: r.spaceId, popularity: r.popularity, fans: r.fans, bio: r.bio,
    rankNow: r.rankNow, rankTop: r.rankTop, skin: r.skin, roles: r.roles, matches: r.matches, partnerName: r.partnerName,
    trophies: null, gender: null, webStatus: null, buyLimits: null, checkedAt: r.checkedAt,
  };
}
function dariWeb(r) {
  return {
    source: 'web', name: r.name, spaceId: r.spaceId, popularity: null, fans: null, bio: null,
    rankNow: null, rankTop: null, skin: null, roles: null, matches: null, partnerName: null,
    trophies: r.trophies, gender: r.sex || null,
    webStatus: { ban: r.ban, blacklist: r.blacklist, whitelist: r.whitelist, adult: r.adult, webPayDisabled: r.webPayDisabled },
    buyLimits: r.buyLimits || [], checkedAt: r.checkedAt,
  };
}

function buildLines(m) {
  const lines = [`🛸 ${cut(m.name || 'Tanpa nama', 40)}`, ''];
  lines.push(row('Space ID', m.spaceId ?? '-'));
  if (m.source === 'game') {
    lines.push(row('Rank sekarang', m.rankNow?.name ?? '-'));
    lines.push(row('Rank tertinggi', m.rankTop?.name ?? '-'));
    if (m.rankNow?.season) lines.push(row('Musim', `Musim ${m.rankNow.season}`));
    lines.push(row('Popularitas', num(m.popularity)), row('Fans', num(m.fans)));
    if (m.bio) lines.push(row('Bio', cut(m.bio, 60)));
    lines.push('', '◈ Koleksi');
    lines.push(row('Total skin', ada(m.skin?.total) ? num(m.skin.total) : '-'));
    lines.push(row('Peran terbuka', ada(m.roles?.count) ? num(m.roles.count) : '-'));
    lines.push('', '◈ Affinitas');
    lines.push(row('Pasangan', m.partnerName ? cut(m.partnerName, 24) : 'kosong'));
    lines.push('> Partner / Saudara / Sahabat: belum ada data dari protokol');
    if (m.matches?.length) {
      lines.push('', `◈ ${m.matches.length} Pertandingan Terakhir`);
      for (const mm of m.matches) lines.push(`• ${cut(mm.roomName || '-', 22)} — ${mm.scoreA ?? '-'},${mm.scoreB ?? '-'} (kode hasil ${mm.resultCode ?? '-'})`);
    }
    lines.push('', row('Dicek', wib(m.checkedAt)));
    lines.push('> Super Pass, Club, dan rincian rarity skin belum tersedia di sumber ini.');
  } else {
    lines.push(row('Trofi', num(m.trophies)));
    if (m.gender) lines.push(row('Gender', m.gender));
    lines.push('', '◈ Status Akun');
    lines.push(row('Ban', yn(m.webStatus?.ban, 'BANNED', 'tidak')), row('Blacklist', yn(m.webStatus?.blacklist, 'masuk blacklist', 'bersih')));
    lines.push(row('Whitelist', yn(m.webStatus?.whitelist, 'terdaftar', 'tidak')), row('Akun dewasa', yn(m.webStatus?.adult, 'ya', 'tidak')));
    lines.push(row('Web pay', yn(m.webStatus?.webPayDisabled === null || m.webStatus?.webPayDisabled === undefined ? null : !m.webStatus.webPayDisabled, 'aktif', 'dimatikan')));
    if (m.buyLimits?.length) {
      lines.push('', `◈ Limit Pembelian (${m.buyLimits.length})`);
      for (const l of m.buyLimits.slice(0, 8)) {
        const hitung = [l.current != null ? `${num(l.current)}${l.max ? `/${num(l.max)}` : ''}` : '', l.daily != null ? `harian ${num(l.daily)}${l.dailyMax ? `/${num(l.dailyMax)}` : ''}` : ''].filter(Boolean).join(' · ');
        lines.push(`• #${l.buyId ?? '-'}${hitung ? ` — ${hitung}` : ''}${l.blocked ? ' · DIBLOKIR' : ''}${l.muxMaxed ? ' · MAKS' : ''}`);
      }
      if (m.buyLimits.length > 8) lines.push(`… +${m.buyLimits.length - 8} produk lain`);
    }
    lines.push('', row('Dicek', wib(m.checkedAt)));
    lines.push('> Sumber: endpoint web top-up (fallback) — rank/skin/match tidak tersedia di sini.');
  }
  return lines;
}

async function poster(m) {
  return renderSusLightPoster(m, { watermark: S.str('layanan.mlbb.watermark', 'ZammsDev · MoraMD') }).buffer;
}

export default {
  sec: 'Game', slow: true, cooldown: 8, name: 'stalksus', alias: ['susstalk', 'stalksupersus', 'supersusstalk'],
  desc: 'Stalk pemain Super Sus lewat Space ID: rank, skin, riwayat match (protokol game), fallback status ban/limit beli (web)', usage: '<Space ID>',
  run: safe(async (ctx) => {
    const p = mainPrefix();
    const input = String(ctx.text || '').trim();
    if (!input) return ctx.reply(err(`Tulis Space ID Super Sus-nya (6-12 digit).\n> Contoh: ${p}stalksus 86567416`));

    let model;
    try {
      model = dariGame(await game.stalk(input));
    } catch (e) {
      if (e instanceof SupersusGameError && e.code === 'PLAYER_NOT_FOUND') throw new FriendlyError(`Pemain dengan Space ID ${cut(input, 20)} tidak ditemukan. Cek lagi angkanya.`);
      if (e instanceof SupersusGameError && e.code === 'INVALID_INPUT') throw new FriendlyError('Space ID tidak valid. Space ID itu angka 6 sampai 12 digit.');
      console.log('[STALKSUS] jalur protokol game gagal, coba fallback web:', e instanceof SupersusGameError ? `${e.code}${e.status !== undefined ? ` (status ${e.status})` : ''}: ${e.message}` : (e?.stack || e));
      try {
        model = dariWeb(await sus.stalk(input));
      } catch (e2) {
        console.log('[STALKSUS]', e2?.stack || e2);
        if (e2 instanceof SupersusError && e2.code === 'PLAYER_NOT_FOUND') throw new FriendlyError(`Pemain dengan Space ID ${cut(input, 20)} tidak ditemukan. Cek lagi angkanya.`);
        if (e2 instanceof SupersusError && (e2.code === 'INVALID_INPUT' || e2.code === 'INVALID_SPACE_ID')) throw new FriendlyError('Space ID tidak valid. Space ID itu angka 6 sampai 12 digit.');
        throw new FriendlyError(`Gagal mengambil data: ${String(e2?.message || 'tidak diketahui').slice(0, 120)}`);
      }
    }

    const lines = buildLines(model);
    try { return await kirimPoster(ctx, await poster(model), 'SUPER SUS STALK', lines); } catch (e) {
      console.log('[STALKSUS] poster gagal, pakai kartu teks:', e?.message || e);
      return ctx.reply(card('SUPER SUS STALK', lines));
    }
  }),
};
