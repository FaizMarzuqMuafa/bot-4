/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Potongan kecil yang dipakai berulang oleh command.
import { userPart, bestJid, numberOf, isLid } from './identity.js';
import { knownName } from './stores.js';
import { mainPrefix } from './settings.js';
import { err } from '../Menu/ui.js';
import { fmtDate } from './time.js';
import { fmtRemaining } from './duration.js';

export const onOff = (t) => {
  const s = String(t || '').toLowerCase();
  if (['on', 'aktif', 'nyala', '1', 'true', 'hidup'].includes(s)) return true;
  if (['off', 'mati', 'nonaktif', '0', 'false'].includes(s)) return false;
  return undefined;
};
export const tagOf = (t) => `@${userPart(t.mentionJid || t.jid || t.ids?.[0])}`;
export const byWho = (ctx) => ({ jid: ctx.sender.jid, name: ctx.pushName || '' });
export const needTarget = (ctx, example) => ctx.reply(err(`Tag orangnya, balas pesannya, atau tulis nomornya.\n> Contoh: ${mainPrefix()}${example}`));

/** Satu entri daftar user (ban / premium) */
export function recLines(r, i, { reasonLabel = 'Alasan' } = {}) {
  const who = whoText(r);
  return [
    `◇ ${i}. ${who}`,
    `⤷ Sisa : ${fmtRemaining(r.until)}`,
    ...(r.until ? [`⤷ Berakhir : ${fmtDate(r.until)}`] : []),
    ...(r.reason ? [`⤷ ${reasonLabel} : ${r.reason}`] : []),
    ...(r.group ? [`⤷ Grup : ${r.group.name}`, `⤷ JID Grup : ${r.group.jid}`] : []),
    ...(r.by?.name || r.by?.jid ? [`⤷ Oleh : ${r.by.name || userPart(r.by.jid)}`] : []),
  ];
}

/**
 * Target dari @tag / reply / nomor, atau NOMOR URUT di daftar (mis. `.unbanuser 2` sesuai urutan `.listbanuser`).
 * Jalan keluar kalau tag gagal dikenali. Return { t, rec } atau null.
 */
export async function targetOrIndex(ctx, store) {
  const t = await ctx.target();
  if (t) return { t, rec: store.find(t.ids) };
  const m = ctx.args[0]?.match(/^#?(\d{1,3})$/);
  if (!m) return null;
  const rec = [...store.list()].sort((a, b) => b.at - a.at)[Number(m[1]) - 1];
  if (!rec) return null;
  const ids = rec.ids || [];
  return { t: { ids, jid: bestJid(ids), number: numberOf(ids), name: rec.name || knownName(ids), mentionJid: bestJid(ids), rest: ctx.args.slice(1), inGroup: false }, rec };
}
/** Teks untuk menyebut seseorang di daftar/log: nomor + nama (LID mentah tidak pernah ditampilkan sebagai nomor) */
export const whoText = (r) => {
  const num = r.number || numberOf(r.ids || []);
  const id = num || (r.ids || []).find(isLid)?.split('@')[0] || '?';
  return `${num ? '' : 'LID '}${id}${r.name ? ` (${r.name})` : ''}`;
};

/** Apakah target adalah admin grup / bot / owner? (dipakai kick, warn, mute) */
import { findParticipant as _fp, isAdminP as _ia, sameUser as _su, uniq as _uq } from './identity.js';
import { isOwnerIds as _io } from './stores.js';
export function protectedTarget(ctx, t) {
  const me = _uq([ctx.sock.user?.id, ctx.sock.user?.lid, ctx.sock.authState?.creds?.me?.id, ctx.sock.authState?.creds?.me?.lid]);
  if (_su(t.ids, me)) return 'Bot tidak bisa jadi sasaran.';
  if (_io(t.ids)) return 'Owner bot tidak bisa jadi sasaran.';
  if (_ia(_fp(ctx.meta, t.ids))) return 'Admin grup tidak bisa jadi sasaran.';
  return '';
}
