/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .balas pesan — balas menfess secara anonim (hanya saat chat sedang berlangsung, setelah penerima menekan Terima).
// Saat chat berlangsung kamu TIDAK perlu command: semua pesanmu (teks, media, stiker) otomatis diteruskan.
import { mainPrefix } from '../../Library/Core/settings.js';
import { ok, err } from '../../Library/Menu/ui.js';
import * as M from '../../Library/Menfess/menfess.js';

export default {
  sec: 'Kirim', name: 'balas', alias: ['bm', 'balasmenfess'], desc: 'Balas menfess secara anonim (saat chat berlangsung)', usage: 'pesan', private: true, order: 2,
  async run(ctx) {
    if (!M.aktifFitur()) return ctx.reply(err('Fitur menfess sedang dimatikan.'));
    let pesan = ctx.text.trim();
    let id = '';
    const md = M.ambilMedia(ctx);   // .balas dengan media + caption
    const mt = pesan.match(/^([A-Za-z0-9]{5})\s*[|\s]\s*([\s\S]+)$/);   // "ID pesan" / "ID|pesan" tetap didukung
    if (mt && M.cekPesan(mt[1])) { id = mt[1].toUpperCase(); pesan = mt[2].trim(); }
    if (!pesan && !md) return ctx.reply(err(`Format: ${mainPrefix()}balas pesanmu\n> Penerima menekan ✅ Terima dulu, lalu semua pesanmu otomatis diteruskan selama chat berlangsung.`));

    const t = M.cari(ctx, { id, quotedId: ctx.quoted?.id });
    if (!t) return ctx.reply(err('Tidak ada menfess aktif untuk dibalas.'));
    const r = await M.balas(ctx, t, pesan, md);
    return ctx.reply((r.ok ? ok : err)(r.msg));
  },
};
