/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// SoundCloud tanpa API key: .scs <judul> (cari), .playsc <judul> (cari + kirim MP3), .scdl <link> (unduh dari link).
// Inti ada di Library/Musik/soundcloud.js.
import { mp3Message } from '../../Library/Audio/mp3.js';
import { card, err, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { scSearch, scDownload, isScUrl, fetchThumb, fmtDur, fmtNum } from '../../Library/Musik/soundcloud.js';

const cleanName = (s) => String(s || 'lagu').replace(/[\\/:*?"<>|]/g, '_').slice(0, 100);

async function sendTrack(ctx, d, link) {
  const caption = card('SOUNDCLOUD', [`🎧 ${d.title}`, row('Uploader', d.uploader), row('Durasi', d.duration), row('Views', fmtNum(d.views)), row('Likes', fmtNum(d.likes)), row('Ukuran', `${(d.size / 1048576).toFixed(2)} MB`), '', '◈ Sumber', link]);
  const thumb = await fetchThumb(d.thumbnail);
  if (thumb) await ctx.send({ image: thumb, caption }, { quoted: ctx.m }).catch(() => ctx.reply(caption)); else await ctx.reply(caption);
  await ctx.send(await mp3Message(d.audio, cleanName(d.title)), { quoted: ctx.m });
}
const fail = (what) => (e) => { ctxLog(what, e); throw new FriendlyError(`${what} gagal: ${String(e?.message || 'tidak diketahui').slice(0, 110)}`); };
const ctxLog = (what, e) => console.log('[SOUNDCLOUD]', what, String(e?.stack || e).slice(0, 300));

export default [
  {
    sec: 'SoundCloud', cooldown: 5, name: 'scs', alias: ['soundcloud', 'scsearch', 'carisc'],
    desc: 'Cari lagu di SoundCloud', usage: '<judul>',
    run: safe(async (ctx) => {
      const p = mainPrefix(); const input = (ctx.text || '').trim();
      if (!input) return ctx.reply(card('SOUNDCLOUD', ['Ketik judul lagu yang dicari.', '', '◈ Contoh', `◇ ${p}scs only we know`, '', `Lalu unduh: ${p}playsc <judul> atau ${p}scdl <link>`]));
      if (input.length > 100) throw new FriendlyError('Judulnya kepanjangan, maksimal 100 huruf.');
      ctx.react('🕐');
      const list = (await scSearch(input).catch(fail('Pencarian SoundCloud'))).slice(0, 8);
      if (!list.length) { ctx.react('❌'); throw new FriendlyError(`Lagu "${input.slice(0, 40)}" tidak ditemukan di SoundCloud.`); }
      await ctx.reply(card('HASIL SOUNDCLOUD', [`🔎 ${input}`, '', ...list.flatMap((t, i) => [`${i + 1}. ${t.title}`, `   ⏱ ${fmtDur(t.duration)} · ▶ ${fmtNum(t.plays)}`, `   ${t.url}`]), '', `◇ Unduh: ${p}scdl <link>`]));
      ctx.react('✅');
    }),
  },
  {
    sec: 'SoundCloud', slow: true, cooldown: 15, name: 'playsc', alias: ['playsoundcloud', 'putarsc'],
    desc: 'Cari lagu SoundCloud lalu kirim MP3-nya', usage: '<judul>',
    run: safe(async (ctx) => {
      const p = mainPrefix(); const input = (ctx.text || '').trim();
      if (!input) return ctx.reply(card('PLAY SOUNDCLOUD', ['Ketik judul lagu, bot langsung mengirim MP3-nya.', '', '◈ Contoh', `◇ ${p}playsc only we know`]));
      if (input.length > 100) throw new FriendlyError('Judulnya kepanjangan, maksimal 100 huruf.');
      ctx.react('🕐');
      const hit = (await scSearch(input).catch(fail('Pencarian SoundCloud')))[0];
      if (!hit) { ctx.react('❌'); throw new FriendlyError(`Lagu "${input.slice(0, 40)}" tidak ditemukan di SoundCloud.`); }
      const d = await scDownload(hit.url).catch(fail('Unduh lagu'));
      await sendTrack(ctx, d, hit.url);
      ctx.react('✅');
    }),
  },
  {
    sec: 'SoundCloud', slow: true, cooldown: 15, name: 'scdl', alias: ['soundcloud-dl', 'soundclouddl'],
    desc: 'Unduh lagu dari link SoundCloud', usage: '<link soundcloud>',
    run: safe(async (ctx) => {
      const p = mainPrefix(); const link = (ctx.text || '').trim().split(/\s+/)[0] || '';
      if (!isScUrl(link)) return ctx.reply(card('UNDUH SOUNDCLOUD', ['Tempel link lagu SoundCloud.', '', '◈ Contoh', `◇ ${p}scdl https://soundcloud.com/artis/judul`]));
      ctx.react('🕐');
      const d = await scDownload(link).catch(fail('Unduh lagu'));
      await sendTrack(ctx, d, link);
      ctx.react('✅');
    }),
  },
];
