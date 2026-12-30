/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Peta "nama data" -> lokasi di data/.   Contoh: db('owner/settings') -> Database/settings.db, tabel `settings`.
//   dir    folder & nama file .db (data/<dir>/<dir>.db)
//   table  nama tabel
//   maps   bagian berbentuk "daftar per-id" yang dipecah jadi satu baris per isi (supaya mudah dibaca & dicari)
//   scoped data milik satu grup (kolom `grup`), dipakai db('group/<jid>')
// Nama yang tidak ada di sini otomatis jadi data/<a>/<a>.db tabel <b>.
const T = (dir, table, maps = []) => ({ dir, table, maps });

export const STATIC = {
  // tabel rapi (kolom bahasa Indonesia) — ditangani Library/Core/records.js & Library/Core/usertable.js
  'owner/owner': T('owner', 'owner'),
  'owner/partner': T('partner', 'partner'),
  'owner/premium': T('premium', 'premium'),
  'owner/banuser': T('ban', 'ban'),
  'menfess/ban': T('menfess', 'ban'),
  // pengaturan bot
  'owner/settings': T('settings', 'settings'),
  'owner/alias': T('settings', 'alias', ['aliases']),
  'owner/akses': T('settings', 'akses'),
  'umum/promo': T('settings', 'promo'),
  // ban grup & saklar fitur per grup
  'owner/bangroup': T('ban', 'ban_grup', ['groups']),
  'owner/gerbang': T('ban', 'gerbang_grup', ['groups', 'blacklist']),   // izin grup + blacklist grup (Database/ban.db)
  'owner/groupfeatures': T('group', 'fitur_grup', ['groups']),
  // user (registri + profil) -> tabel `user`
  'umum/user': { dir: 'user', table: 'user', maps: [], noTable: true },
  'user/profiles': T('user', 'xp_cooldown', ['xpCooldown']),
  // fitur lain
  'menfess/menfess': T('menfess', 'menfess', ['pesan', 'msg', 'users']),
  'tools/tempmail': T('tools', 'tempmail', ['boxes', 'history']),
  'sticker/react': T('sticker', 'react', ['rules']),
  'sticker/bank': T('sticker', 'bank', ['conds']),
  'sticker/auto': T('sticker', 'auto', ['chats']),
  'proteksi/rvo': T('proteksi', 'rvo', ['chats']),
  'ai/mora': T('ai', 'mora', ['chats', 'sessions', 'ingat', 'nicks']),
  'ai/gpt': T('ai', 'gpt', ['ids']),
  'user/limit': T('user', 'limit_harian', ['usage']),
  'game/stats': T('game', 'statistik', ['players']),
  'game/active': T('game', 'sesi_aktif', ['sessions']),
  'game/config': T('game', 'config'),
};

const GROUP_MAPS = ['warns', 'mutes', 'notes', 'afk', 'last', 'count', 'captcha'];

export function locate(name) {
  if (name.startsWith('group/')) return { dir: 'group', table: 'data', maps: GROUP_MAPS, scope: name.slice(6) };
  const s = STATIC[name];
  if (s) return { ...s };
  const [a, ...rest] = name.split('/');
  return { dir: a, table: rest.join('_') || a, maps: [] };
}
