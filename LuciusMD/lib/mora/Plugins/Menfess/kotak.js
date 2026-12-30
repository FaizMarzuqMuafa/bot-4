/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .mfku (ringkasan & kuota) · .inbox (menfess masuk) · .outbox (menfess terkirim)
import { mainPrefix } from '../../Library/Core/settings.js';
import { card, err } from '../../Library/Menu/ui.js';
import { sendButtons } from '../../Library/Core/listbtn.js';
import * as M from '../../Library/Menfess/menfess.js';

const daftar = (jenis) => async (ctx) => {
  const p = mainPrefix(); const masuk = jenis === 'inbox';
  const k = M.kotak(ctx, jenis);
  if (!k.total) return ctx.reply(card(masuk ? 'MENFESS MASUK' : 'MENFESS TERKIRIM', [masuk ? '◇ Belum ada menfess masuk.' : '◇ Kamu belum pernah mengirim menfess.']));
  return ctx.reply(card(`${masuk ? 'MENFESS MASUK' : 'MENFESS TERKIRIM'} (${k.rows.length} terbaru)`, [
    ...k.rows.flatMap((r) => [`◇ #${r.id} · ${r.waktu} · ${r.n} pesan · ${r.status}`, `⤷ “${r.isi}”`]),
    '',
    masuk ? '◈ Terima, tolak, blok & lapor: pakai tombol di pesan menfess' : `◈ Tarik: ${p}tarik ID · Ungkap diri: ${p}ungkap ID`,
  ]));
};
const cek = (fn) => async (ctx) => (M.aktifFitur() ? fn(ctx) : ctx.reply(err('Fitur menfess sedang dimatikan.')));

export default [
  {
    sec: 'Kotak', name: 'mfku', alias: ['menfessku'], desc: 'Ringkasan menfess, kuota & pengaturanmu', private: true, order: 3,
    run: cek(async (ctx) => {
      const p = mainPrefix(); const s = M.ringkasan(ctx); const { c, rec } = s;
      return sendButtons(ctx, { footer: 'Mora · Menfess', buttons: [{ text: '📥 Menfess masuk', id: 'cmd:inbox' }, { text: '📤 Menfess terkirim', id: 'cmd:outbox' }, { text: rec.tolak ? '✅ Buka lagi menfess' : '⛔ Tolak semua menfess', id: 'cmd:tolak' }], text: card('MENFESSKU', [
        `◇ Samaran : ${rec.nama || 'Seseorang'}`,
        `◇ Kirim hari ini : ${rec.n || 0}/${c.maxPerHari}`,
        `◇ Balasan hari ini : ${rec.nb || 0}/${c.maxBalasPerHari}`,
        `◇ Menerima menfess : ${rec.tolak ? 'ditolak ⛔' : 'terbuka ✅'}`,
        `◇ Pengirim diblok : ${s.diblok}`,
        `◇ Masuk ${s.masuk} · Terkirim ${s.keluar}`,
        ...(s.ban ? ['◇ ⛔ Kamu sedang dilarang memakai menfess'] : []),
        '',
        '✧ PERINTAH',
        `◈ ${p}menfess nomor|pesan`,
        `◈ ${p}inbox · ${p}outbox · ${p}samaran nama`,
        '◈ Terima, tolak, lanjut, stop, blok, lapor: pakai tombol di pesan menfess',
      ]) });
    }),
  },
  { sec: 'Kotak', name: 'inbox', alias: ['mfmasuk', 'inboxmenfess'], desc: 'Menfess yang masuk ke kamu', private: true, order: 4, run: cek(daftar('inbox')) },
  { sec: 'Kotak', name: 'outbox', alias: ['mfkeluar', 'outboxmenfess'], desc: 'Menfess yang kamu kirim', private: true, order: 5, run: cek(daftar('outbox')) },
];
