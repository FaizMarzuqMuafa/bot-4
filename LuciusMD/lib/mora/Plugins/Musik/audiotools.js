/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Alat audio: .cut (potong), .audioconv (jadi WAV), .audioviz (gambar gelombang suara). Pakai ffmpeg, tanpa API.
import { mp3Message } from '../../Library/Audio/mp3.js';
import { card, err, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { heavy } from '../../Library/Audio/audio.js';
import { cutAudio, toWav, waveform, parseClock, fmtClock, MAX_SECONDS } from '../../Library/Audio/audiofx.js';
import { getAudio } from '../../Library/Audio/audioin.js';

const fail = (what) => (e) => { console.log(`[AUDIOTOOLS] ${what}:`, String(e?.message || e).slice(-200)); throw new FriendlyError(`${what} gagal. Pastikan yang dibalas benar-benar audio / video.`); };

export default [
  {
    sec: 'Edit Audio', slow: true, cooldown: 5, name: 'cut', alias: ['potongaudio', 'cutaudio', 'trimaudio'],
    desc: 'Potong audio: mulai + durasi', usage: '<mulai> <durasi> (balas audio)',
    run: safe(async (ctx) => {
      const p = mainPrefix();
      const [a, b] = (ctx.text || '').trim().split(/\s+/);
      const med = await getAudio(ctx);
      const start = parseClock(a), dur = parseClock(b);
      if (!med || start === null || dur === null || dur <= 0) {
        return ctx.reply(card('POTONG AUDIO', ['Balas audio / VN / video, lalu tulis waktu mulai dan durasinya.', '', '◈ Contoh', `◇ ${p}cut 10 30        → mulai detik 10, ambil 30 detik`, `◇ ${p}cut 1:05 0:20    → mulai menit 1:05, ambil 20 detik`, '', `◇ Maksimal ${fmtClock(MAX_SECONDS)} per potongan`]));
      }
      ctx.react('🕐');
      const out = await heavy(() => cutAudio(med.buffer, start, dur), 3).catch(fail('Potong audio'));
      await ctx.send(await mp3Message(out, 'cut'), { quoted: ctx.m });
      ctx.react('✅');
    }),
  },
  {
    sec: 'Edit Audio', slow: true, cooldown: 5, name: 'audioconv', alias: ['towav', 'audio2wav'],
    desc: 'Ubah audio / VN / video jadi WAV tanpa kompresi', usage: '(balas audio)',
    run: safe(async (ctx) => {
      const med = await getAudio(ctx);
      if (!med) return ctx.reply(card('AUDIO → WAV', ['Balas audio / VN / video dengan perintah ini.', '', `◇ ${mainPrefix()}audioconv`]));
      ctx.react('🕐');
      const out = await heavy(() => toWav(med.buffer), 3).catch(fail('Konversi WAV'));
      await ctx.send({ document: out, mimetype: 'audio/wav', fileName: 'mora-audio.wav' }, { quoted: ctx.m });
      ctx.react('✅');
    }),
  },
  {
    sec: 'Edit Audio', slow: true, cooldown: 5, name: 'audioviz', alias: ['waveform', 'gelombang'],
    desc: 'Gambar gelombang suara + durasi', usage: '(balas audio)',
    run: safe(async (ctx) => {
      const med = await getAudio(ctx);
      if (!med) return ctx.reply(card('GELOMBANG SUARA', ['Balas audio / VN / video dengan perintah ini.', '', `◇ ${mainPrefix()}audioviz`]));
      ctx.react('🕐');
      const w = await heavy(() => waveform(med.buffer), 3).catch(fail('Gambar gelombang'));
      const lines = ['🔊 Gelombang suara', ...(w.seconds ? [row('Durasi', fmtClock(w.seconds))] : []), row('Ukuran', `${(med.buffer.length / 1048576).toFixed(2)} MB`)];
      await ctx.send({ image: w.png, caption: card('AUDIOVIZ', lines) }, { quoted: ctx.m });
      ctx.react('✅');
    }),
  },
];
