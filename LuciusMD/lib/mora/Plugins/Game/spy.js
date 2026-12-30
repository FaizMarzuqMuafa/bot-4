/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Game SPY — semua command di satu file (logika ada di Library/Game/spyGame.js, database kata di spy.db (folder yang sama)).
import { guideText, createRoom, joinRoom, startRoom, submitClue, submitVote, roomInfo, cancelRoom, forceStop } from '../../Library/Game/spyGame.js';

const sec = 'Spy';
export default [
  { sec, name: 'spy', desc: 'Panduan game Spy: tebak siapa mata-matanya', usage: '', async run(ctx) { return ctx.reply(guideText(ctx.prefix || '.')); } },
  { sec, name: 'spycreate', desc: 'Buat room Spy di grup (kamu jadi host)', usage: '', group: true, async run(ctx) { return createRoom(ctx); } },
  { sec, name: 'spyjoin', desc: 'Gabung ke room Spy grup ini', usage: '', group: true, async run(ctx) { return joinRoom(ctx); } },
  { sec, name: 'spystart', desc: 'Host memulai Spy (min 4 pemain), kata dikirim lewat DM (tanpa info role)', usage: '', group: true, async run(ctx) { return startRoom(ctx); } },
  { sec, name: 'spyc', alias: ['spyclue'], desc: 'Kirim clue Spy (di grup atau DM bot)', usage: '<clue>', async run(ctx) { return submitClue(ctx, ctx.text); } },
  { sec, name: 'spyvote', desc: 'Pilih tersangka Spy saat voting', usage: '<nomor>', async run(ctx) { return submitVote(ctx, ctx.text); } },
  { sec, name: 'spyroom', desc: 'Lihat status room Spy', usage: '', async run(ctx) { return roomInfo(ctx); } },
  { sec, name: 'spybatal', desc: 'Host tutup room / peserta keluar (sebelum game mulai)', usage: '', async run(ctx) { return cancelRoom(ctx); } },
  { sec, name: 'spystop', desc: 'Admin: paksa tutup room Spy yang macet', usage: '', group: true, admin: true, async run(ctx) { return forceStop(ctx); } },
];
