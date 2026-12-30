/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Chat anonim menfess: .mfterima .mftolak .mflanjut .mfstop  (biasanya lewat tombol di pesan menfess, id sudah memuat ID menfess)
import { err, ok } from '../../Library/Menu/ui.js';
import { sendButtons } from '../../Library/Core/listbtn.js';
import * as M from '../../Library/Menfess/menfess.js';

const ID5 = /^[A-Za-z0-9]{5}$/;
const aksi = (fn, { tombol } = {}) => async (ctx) => {
  if (!M.aktifFitur()) return ctx.reply(err('Fitur menfess sedang dimatikan.'));
  const id = ID5.test(ctx.args[0] || '') ? ctx.args[0] : '';
  const t = M.cari(ctx, { id, quotedId: ctx.quoted?.id });
  if (!t) return ctx.reply(err('Menfess tidak ditemukan. Pakai tombol di pesan menfess, atau reply pesan menfess lalu ketik perintahnya.'));
  const r = await fn(ctx, t);
  if (r.ok && tombol) return sendButtons(ctx, { text: ok(r.msg), buttons: tombol(t.id), footer: 'Chat menfess' });
  return ctx.reply((r.ok ? ok : err)(r.msg));
};

export default [
  { sec: 'Chat', name: 'mfterima', alias: ['terimamenfess'], desc: 'Terima menfess: chat anonim dibuka beberapa menit', usage: '[ID]', private: true, cooldown: 2, order: 20,
    run: aksi(M.terima, { tombol: (id) => [{ text: '⏹️ Stop chat', id: `cmd:mfstop ${id}` }] }) },
  { sec: 'Chat', name: 'mftolak', alias: ['tolakmenfessini'], desc: 'Tolak menfess ini (pengirim diberi tahu)', usage: '[ID]', private: true, cooldown: 2, order: 21, run: aksi(M.tolakMenfess) },
  { sec: 'Chat', name: 'mflanjut', alias: ['lanjutmenfess'], desc: 'Lanjutkan chat menfess setelah waktu habis', usage: '[ID]', private: true, cooldown: 2, order: 22,
    run: aksi(M.lanjut, { tombol: (id) => [{ text: '⏹️ Stop chat', id: `cmd:mfstop ${id}` }] }) },
  { sec: 'Chat', name: 'mfstop', alias: ['stopmenfess'], desc: 'Hentikan chat menfess (pihak lain diberi tahu)', usage: '[ID]', private: true, cooldown: 2, order: 23, run: aksi(M.berhenti) },
];
