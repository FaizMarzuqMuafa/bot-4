/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .aio <link> : unduh video / foto / audio dari banyak platform lewat satu perintah (mediadownloader.web.id).
import { aioInfo, pickMedia, fetchMedia, kindOfMedia } from '../../../situs/Downloader/aio.js';
import { sendAlbum } from '../../../situs/Cari/pinterest.js';
import { mp3Message } from '../../Audio/mp3.js';
import { card } from '../../Menu/ui.js';
import { downloadCaption, dur, size } from '../../Menu/unduhcaption.js';
import { mainPrefix } from '../../Core/settings.js';
import S from '../../Core/setting.js';
import { safe, FriendlyError } from '../../Core/Jaringan/netutil.js';

const MAX_INLINE_VIDEO = 60 * 1024 * 1024;   // video lebih besar dikirim sebagai dokumen
const linkIn = (t) => (String(t || '').match(/https?:\/\/[^\s<>"']+/gi) || []).map((l) => l.replace(/[),.!?]+$/, ''));
const quotedOf = (ctx) => ctx.quotedText || ctx.quoted?.text
  || ctx.m?.message?.extendedTextMessage?.contextInfo?.quotedMessage?.conversation
  || ctx.m?.message?.extendedTextMessage?.contextInfo?.quotedMessage?.extendedTextMessage?.text || '';
const fileName = (info, m) => `${String(info.title || 'aio').replace(/[\\/:*?"<>|\n\r]+/g, ' ').trim().slice(0, 60) || 'aio'}.${m.ext || (kindOfMedia(m) === 'image' ? 'jpg' : kindOfMedia(m) === 'audio' ? 'mp3' : 'mp4')}`;

export default {
  sec: 'Media Sosial', name: 'aio', alias: ['allinone', 'aiodl'], slow: true, cooldown: 15,
  desc: 'Unduh video / foto / audio dari link platform apa pun (all-in-one)', usage: '<link>',
  run: safe(async (ctx) => {
    const p = mainPrefix();
    const link = linkIn(ctx.text)[0] || linkIn(quotedOf(ctx))[0];
    if (!link) {
      return ctx.reply(card('AIO', ['Unduh dari banyak platform pakai satu perintah.', '', '◈ Contoh', `◇ ${p}aio https://vt.tiktok.com/xxxx`, `◇ Atau balas pesan berisi link + ${p}aio`, '', '> Situs: TikTok, Instagram, Facebook, YouTube, X, dll']));
    }
    const info = await aioInfo(link);
    const { kind, items, fallback } = pickMedia(info.medias);
    const maxBytes = S.num('layanan.downloader.maxMB', 100) * 1024 * 1024;
    const opt = { quoted: ctx.m };

    // unduh media utama; kalau gagal, coba pilihan cadangan
    let main = items, bufs = null, lastErr = null;
    for (const cand of [items, ...fallback.map((f) => [f])]) {
      try { bufs = await Promise.all(cand.map((m) => fetchMedia(m, maxBytes))); main = cand; break; } catch (e) { lastErr = e; }
    }
    if (!bufs) throw lastErr instanceof FriendlyError ? lastErr : new FriendlyError('Media gagal diunduh, coba lagi.');

    const total = bufs.reduce((a, b) => a + b.length, 0);
    const cap = downloadCaption({
      label: 'AIO', title: info.title,
      rows: [['Platform', info.platform], ['Akun', info.owner], ['Durasi', dur(info.duration)], ['Foto', kind === 'image' && bufs.length > 1 ? `${bufs.length} slide` : ''], ['Kualitas', kind === 'video' ? main[0].quality : ''], ['Ukuran', size(total)]],
      source: link,
    });

    if (kind === 'image') {
      if (bufs.length === 1) return ctx.send({ image: bufs[0], caption: cap }, opt);
      const sent = await sendAlbum(ctx.sock, ctx.jid, bufs, { caption: cap, quoted: ctx.quoteMsg ? ctx.quoteMsg() : ctx.m });
      if (!sent) throw new FriendlyError('Foto gagal dikirim, coba lagi.');
      return;
    }
    if (kind === 'audio') {
      await ctx.send({ text: cap }, opt).catch(() => {});
      return ctx.send(await mp3Message(bufs[0], String(info.title || 'audio').slice(0, 60)), opt);
    }
    if (bufs[0].length > MAX_INLINE_VIDEO) {
      return ctx.send({ document: bufs[0], fileName: fileName(info, main[0]), mimetype: 'video/mp4', caption: `${cap}\n> ◇ Ukuran terlalu besar untuk video, jadi dikirim sebagai dokumen.` }, opt);
    }
    return ctx.send({ video: bufs[0], mimetype: 'video/mp4', caption: cap }, opt);
  }),
};
