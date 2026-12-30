/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .playch <judul> : cari lagu (mesin .play) lalu kirim ke saluran.
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { ok } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { searchFirst, fetchAudio, cacheFindByQuery, cacheGet, cacheSave, ytKey } from '../Musik/play.js';
import { channelTarget, mustPost, splitRef } from '../../Library/Channel/chantarget.js';

export default {
  sec: 'Kirim', slow: true, cooldown: 5, name: 'playch', desc: 'Cari lagu lalu kirim ke saluran', usage: '<judul lagu> [| link saluran]', owner: true,
  run: safe(async (ctx) => {
    const { ref, rest } = splitRef(String(ctx.text || '').trim().split(/\s+/).filter(Boolean));
    if (!rest) throw new FriendlyError(`Contoh: ${mainPrefix()}playch sedia aku sebelum hujan`);
    if (rest.length > 100) throw new FriendlyError('Judulnya kepanjangan, maksimal 100 huruf.');
    const t = mustPost(await channelTarget(ctx.sock, ref));
    ctx.react('🕐');
    let hit = cacheFindByQuery(rest), info, audio;
    if (!hit) {
      info = await searchFirst(rest);
      if (!info) throw new FriendlyError('Lagu tidak ditemukan.');
      const key = ytKey(info.videoId);
      hit = key ? cacheGet(key) : null;
      if (!hit) {
        try { audio = await fetchAudio(info); } catch (e) { throw new FriendlyError(`Gagal mengambil lagu: ${String(e?.message || e).slice(0, 120)}`); }
        if (key) cacheSave({ key, meta: info, audio, query: rest });
      }
    }
    if (hit) ({ meta: info, audio } = hit);
    await ctx.sock.sendMessage(t.jid, { audio, mimetype: 'audio/mpeg' });
    ctx.react('✅');
    return ctx.reply(ok(`${info.title}\nTerkirim ke ${t.name || t.jid}.`));
  }),
};
