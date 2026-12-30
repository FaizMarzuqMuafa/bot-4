/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Pengaturan & tindakan menfess: .tarik .ungkap .samaran .blok .tolak .mflapor
import { mainPrefix } from '../../Library/Core/settings.js';
import { ok, err, info } from '../../Library/Menu/ui.js';
import { sendButtons } from '../../Library/Core/listbtn.js';
import * as M from '../../Library/Menfess/menfess.js';

const ID5 = /^[A-Za-z0-9]{5}$/;
const jawab = (ctx, r) => ctx.reply((r.info ? info : r.ok ? ok : err)(r.msg));
const cek = (fn) => async (ctx) => (M.aktifFitur() ? fn(ctx) : ctx.reply(err('Fitur menfess sedang dimatikan.')));

export default [
  {
    sec: 'Atur', name: 'tarik', alias: ['tarikmenfess', 'hapusmenfess'], desc: 'Tarik (hapus) menfess yang sudah kamu kirim', usage: 'ID', private: true, cooldown: 3, order: 6,
    run: cek(async (ctx) => {
      const id = ctx.args[0] || '';
      if (!ID5.test(id)) return ctx.reply(err(`Format: ${mainPrefix()}tarik ID\n> ID ada di pesan konfirmasi atau ${mainPrefix()}outbox.`));
      const d = M.cekPesan(id);
      const t = ctx.isOwner ? (d ? { id: id.toUpperCase(), d } : null) : M.cari(ctx, { id });
      if (!t || (!ctx.isOwner && t.me !== 'a')) return ctx.reply(err('Menfess itu tidak ditemukan atau bukan kirimanmu.'));
      return jawab(ctx, await M.tarik(ctx, t));
    }),
  },
  {
    sec: 'Atur', name: 'ungkap', alias: ['reveal', 'ungkapmenfess'], desc: 'Buka identitasmu ke penerima menfess (pilihan sendiri)', usage: 'ID ya', private: true, cooldown: 3, order: 7,
    run: cek(async (ctx) => {
      const [a, b] = ctx.args;
      const id = ID5.test(a || '') ? a : '';
      const t = M.cari(ctx, { id, quotedId: ctx.quoted?.id });
      if (!t || t.me !== 'a') return ctx.reply(err(`Format: ${mainPrefix()}ungkap ID ya`));
      if (!/^(ya|y|yes|ok)$/i.test(id ? b || '' : a || '')) {
        return sendButtons(ctx, { text: info(`⚠️ Nomor WhatsApp-mu akan dikirim ke penerima menfess #${t.id} dan tidak bisa dibatalkan.`), buttons: [{ text: '✅ Ya, ungkap', id: `cmd:ungkap ${t.id} ya` }, { text: '↩️ Batal', id: 'cmd:mfku' }], footer: 'Konfirmasi ungkap identitas' });
      }
      return jawab(ctx, await M.ungkap(ctx, t));
    }),
  },
  { sec: 'Atur', name: 'samaran', alias: ['setsamaran'], desc: 'Atur nama samaran yang tampil di menfess-mu', usage: 'nama | hapus', private: true, cooldown: 3, order: 8, run: cek(async (ctx) => jawab(ctx, M.samaran(ctx, ctx.text))) },
  {
    sec: 'Atur', name: 'blok', alias: ['blokmenfess'], desc: 'Blok / buka blokir pengirim menfess (reply pesannya)', usage: '[ID]', private: true, cooldown: 3, order: 9,
    run: cek(async (ctx) => {
      const id = ID5.test(ctx.args[0] || '') ? ctx.args[0] : '';
      const t = M.cari(ctx, { id, quotedId: ctx.quoted?.id });
      if (!t || t.me !== 'b') return ctx.reply(err(`Pakai: reply pesan menfess lalu ketik ${mainPrefix()}blok, atau ${mainPrefix()}blok ID.`));
      const r = M.blok(ctx, t);
      const diblok = /diblok\./.test(r.msg);
      return sendButtons(ctx, { text: ok(r.msg), buttons: [diblok ? { text: '↩️ Buka blokir', id: `cmd:blok ${t.id}` } : { text: '🚫 Blok lagi', id: `cmd:blok ${t.id}` }], footer: 'Pengaturan menfess' });
    }),
  },
  { sec: 'Atur', name: 'tolak', alias: ['tolakmenfess'], desc: 'Tolak semua menfess / buka kembali', private: true, cooldown: 3, order: 10, run: cek(async (ctx) => { const r = M.tolak(ctx); return sendButtons(ctx, { text: ok(r.msg), buttons: [{ text: r.tolak ? '✅ Buka lagi menfess' : '⛔ Tolak semua menfess', id: 'cmd:tolak' }], footer: 'Pengaturan menfess' }); }) },
  {
    sec: 'Atur', name: 'mflapor', alias: ['lapormenfess', 'reportmenfess'], desc: 'Laporkan menfess melecehkan / spam ke owner', usage: '[ID] alasan', private: true, cooldown: 5, order: 11,
    run: cek(async (ctx) => {
      let alasan = ctx.text.trim(); let id = '';
      const mt = alasan.match(/^([A-Za-z0-9]{5})(?:\s+([\s\S]*))?$/);
      if (mt && M.cekPesan(mt[1])) { id = mt[1].toUpperCase(); alasan = (mt[2] || '').trim(); }
      const t = M.cari(ctx, { id, quotedId: ctx.quoted?.id });
      if (!t || t.me !== 'b') return ctx.reply(err(`Pakai: reply pesan menfess lalu ketik ${mainPrefix()}mflapor alasan, atau ${mainPrefix()}mflapor ID alasan.`));
      if (!alasan) {
        return sendButtons(ctx, { text: info(`Laporkan menfess #${t.id} ke owner. Pilih alasannya:`), footer: 'Laporan dikirim ke owner', buttons: [
          { text: '📢 Spam', id: `cmd:mflapor ${t.id} spam` }, { text: '😡 Melecehkan / kasar', id: `cmd:mflapor ${t.id} melecehkan atau kasar` },
          { text: '🎭 Penipuan / mencurigakan', id: `cmd:mflapor ${t.id} penipuan atau mencurigakan` }, { text: '↩️ Batal', id: 'cmd:mfku' } ] });
      }
      return jawab(ctx, await M.lapor(ctx, t, alasan.slice(0, 200)));
    }),
  },
];
