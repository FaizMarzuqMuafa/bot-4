/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Moderasi menfess (owner): .mfcek .mfban .mfunban .mfbanlist .mfstat
import { mainPrefix } from '../../Library/Core/settings.js';
import { card, ok, err } from '../../Library/Menu/ui.js';
import { byWho } from '../../Library/Core/cmdkit.js';
import { isOwnerIds } from '../../Library/Core/stores.js';
import { fmtDate } from '../../Library/Core/time.js';
import { numberOf, userPart } from '../../Library/Core/identity.js';
import * as M from '../../Library/Menfess/menfess.js';

const who = (ids = []) => numberOf(ids) || `LID ${userPart(ids.find(Boolean) || '?')}`;

export default [
  {
    sec: 'Moderasi', name: 'mfcek', alias: ['cekmenfess'], desc: 'Lihat pengirim & isi percakapan satu menfess', usage: 'ID', owner: true, order: 12,
    async run(ctx) {
      const d = M.cekPesan(ctx.args[0]);
      if (!d) return ctx.reply(err(`ID menfess tidak ditemukan.\n> Contoh: ${mainPrefix()}mfcek AB12C`));
      const log = (d.log || [{ by: 'a', t: d.t, pesan: d.pesan }]).map((x) => `◇ [${M.waktuPendek(x.t)}] ${x.by === 'a' ? 'Pengirim' : 'Penerima'} : ${x.pesan}`);
      return ctx.reply(card(`MENFESS ${ctx.args[0].toUpperCase()}`, [
        `◇ Dari : ${who(d.a.ids)}`, `◇ Ke : ${who(d.b.ids)}`, `◇ Waktu : ${fmtDate(d.t)}`,
        `◇ Status : ${d.tutup ? 'ditarik' : d.status === 'ditolak' ? 'ditolak penerima' : d.status === 'selesai' ? 'chat selesai' : d.status === 'diterima' ? `diterima (ronde ${d.chat?.ronde || 1})` : 'menunggu terima/tolak'}${d.dilapor ? ' · dilaporkan' : ''}${d.terungkap ? ' · identitas diungkap' : ''}`, '', ...log,
      ]));
    },
  },
  {
    sec: 'Moderasi', name: 'mfban', alias: ['banmenfess'], desc: 'Larang user memakai menfess', usage: 'nomor | ID | @tag [alasan]', owner: true, order: 13,
    async run(ctx) {
      const t = await M.targetMod(ctx);
      if (!t) return ctx.reply(err(`Tulis nomor, ID menfess, atau @tag.\n> Contoh: ${mainPrefix()}mfban 6281234567890 melecehkan`));
      if (isOwnerIds(t.ids)) return ctx.reply(err('Owner tidak bisa dilarang.'));
      const reason = t.rest.join(' ').trim();
      M.bans.set({ ids: t.ids, name: '', reason, at: Date.now(), until: null, by: byWho(ctx) });
      return ctx.reply(ok(`${t.label} dilarang memakai menfess.${reason ? `\n> Alasan: ${reason}` : ''}`));
    },
  },
  {
    sec: 'Moderasi', name: 'mfunban', alias: ['unbanmenfess'], desc: 'Cabut larangan menfess (hitungan laporan direset)', usage: 'nomor | ID | @tag', owner: true, order: 14,
    async run(ctx) {
      const t = await M.targetMod(ctx);
      if (!t) return ctx.reply(err(`Tulis nomor, ID menfess, atau @tag.\n> Contoh: ${mainPrefix()}mfunban 6281234567890`));
      if (!M.bans.remove(t.ids)) return ctx.reply(err('User itu tidak sedang dilarang.'));
      M.resetLapor(t.ids);
      return ctx.reply(ok(`Larangan menfess ${t.label} dicabut (hitungan laporan direset).`));
    },
  },
  {
    sec: 'Moderasi', name: 'mfbanlist', alias: ['mfdaftarban', 'listbanmenfess'], desc: 'Daftar user yang dilarang memakai menfess', owner: true, order: 15,
    async run(ctx) {
      const list = M.bans.list().sort((a, b) => b.at - a.at);
      if (!list.length) return ctx.reply(card('BAN MENFESS (0)', ['◇ Tidak ada user yang dilarang.']));
      return ctx.reply(card(`BAN MENFESS (${list.length})`, list.flatMap((r, i) => [`◇ ${i + 1}. ${who(r.ids)}`, `⤷ Alasan : ${r.reason || '-'}`, `⤷ Oleh : ${r.by?.name || 'owner'}`])));
    },
  },
  {
    sec: 'Moderasi', name: 'mfstat', alias: ['statmenfess'], desc: 'Statistik menfess', owner: true, order: 16,
    async run(ctx) {
      const s = M.stat();
      return ctx.reply(card('STATISTIK MENFESS', [
        `◇ Status fitur : ${M.aktifFitur() ? 'ON' : 'OFF'}`, `◇ Tersimpan : ${s.tersimpan}`, `◇ Hari ini : ${s.hariIni}`, `◇ Ditarik : ${s.ditarik}`,
        `◇ Dilaporkan : ${s.dilapor} (total laporan ${s.laporan})`, `◇ Dilarang : ${s.diban}`, `◇ Menolak semua : ${s.menolak} user`, `◇ Pengguna menfess : ${s.user}`,
      ]));
    },
  },
];
