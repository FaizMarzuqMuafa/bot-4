/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .toaudio (video -> audio MP3) dan .gantiaudiovid (ganti / tempel audio ke video). Pakai ffmpeg, tanpa API.
import { mp3Message } from '../../Library/Audio/mp3.js';
import { card } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { heavy } from '../../Library/Audio/audio.js';
import { getAudio } from '../../Library/Audio/audioin.js';
import { runGantiAudio } from '../../Library/Audio/gantiaudio.js';

export default [
  {
    sec: 'Edit Audio', slow: true, cooldown: 5, name: 'toaudio', alias: ['tomp3', 'keaudio', 'videotoaudio', 'vid2audio'],
    desc: 'Ubah video jadi audio MP3', usage: '(balas video)',
    run: safe(async (ctx) => {
      const med = await getAudio(ctx);
      if (!med) return ctx.reply(card('VIDEO → AUDIO', ['Balas video (atau VN) dengan perintah ini, hasilnya audio MP3.', '', `◇ ${mainPrefix()}toaudio`]));
      ctx.react('🕐');
      const out = await heavy(() => mp3Message(med.buffer, 'audio'), 3).catch((e) => {
        console.log('[TOAUDIO]', String(e?.message || e).slice(-200));
        throw new FriendlyError('Ubah ke audio gagal. Pastikan yang dibalas benar-benar video / audio.');
      });
      await ctx.send(out, { quoted: ctx.m });
      ctx.react('✅');
    }),
  },
  {
    sec: 'Edit Audio', slow: true, cooldown: 3, name: 'gantiaudiovid', alias: ['gantiaudio', 'audiovid', 'tempelaudio', 'mergeaudio'],
    desc: 'Ganti / tempel audio ke video (durasi ikut video)', usage: '(balas video / audio)',
    run: safe(async (ctx) => {
      const p = mainPrefix();
      if (await runGantiAudio(ctx)) return;
      return ctx.reply(card('GANTI AUDIO VIDEO', [
        'Tempel audio baru ke video (suara asli diganti). Pilih salah satu cara:',
        '',
        `◇ A. Balas videonya dengan ${p}gantiaudiovid, lalu kirim audionya`,
        `◇ B. Balas audionya dengan ${p}gantiaudiovid, lalu kirim videonya`,
        `◇ C. Kirim video dengan caption ${p}gantiaudio sambil membalas audionya (langsung jadi)`,
        `◇ D. Kirim audio sambil membalas video dengan ${p}gantiaudiovid`,
        '',
        '◈ Durasi hasil mengikuti video',
        '◇ Video lebih panjang → audio diulang',
        '◇ Video lebih pendek → audio dipotong',
      ]));
    }),
  },
];
