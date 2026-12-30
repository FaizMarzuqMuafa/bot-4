/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Efek audio (ffmpeg, tanpa API). Balas audio / VN / video dengan .bass .nightcore .slowed .echo dst, atau .efekaudio <nama>.
// Daftar efek & filter ada di Library/Media/audiofx.js. Hasil dikirim sebagai audio MP3.
import { mp3Message } from '../../Library/Audio/mp3.js';
import { card, err, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { heavy } from '../../Library/Audio/audio.js';
import { EFFECTS, effectOf, applyEffect } from '../../Library/Audio/audiofx.js';
import { getAudio } from '../../Library/Audio/audioin.js';

const listCard = () => {
  const p = mainPrefix();
  return card('EFEK AUDIO', ['Balas audio / VN / video dengan perintah efek.', '', '◈ Cara pakai', `◇ ${p}bass (balas audio)`, `◇ ${p}efekaudio nightcore (balas audio)`, '', '◈ Daftar efek', ...EFFECTS.map((e) => row(`${p}${e.key}`, e.desc))]);
};

async function apply(ctx, eff) {
  const med = await getAudio(ctx);
  if (!med) return ctx.reply(card('EFEK AUDIO', [eff.desc, '', `◇ Balas audio / VN / video dengan ${mainPrefix()}${eff.key}`, `◇ Lihat semua efek : ${mainPrefix()}efekaudio`]));
  ctx.react('🕐');
  let out;
  try { out = await heavy(() => applyEffect(med.buffer, eff), 3); } catch (e) {
    ctx.react('❌');
    console.log('[EFEKAUDIO]', eff.key, String(e?.message || e).slice(-200));
    throw new FriendlyError(`Efek ${eff.key} gagal diproses. Pastikan yang dibalas benar-benar audio / video.`);
  }
  await ctx.send(await mp3Message(out, eff.key), { quoted: ctx.m });
  ctx.react('✅');
}

export default [
  {
    sec: 'Efek Audio', cooldown: 3, name: 'efekaudio', alias: ['audiofx', 'efek', 'fx'],
    desc: 'Daftar efek audio, atau terapkan efek ke audio yang dibalas', usage: '[nama efek]',
    run: safe(async (ctx) => {
      const name = (ctx.text || '').trim().split(/\s+/)[0];
      if (!name) return ctx.reply(listCard());
      const eff = effectOf(name);
      if (!eff) return ctx.reply(err(`Efek "${name.slice(0, 20)}" tidak ada. Ketik ${mainPrefix()}efekaudio untuk daftar.`));
      return apply(ctx, eff);
    }),
  },
  ...EFFECTS.map((eff) => ({
    sec: 'Efek Audio', hide: true, slow: true, cooldown: 5, name: eff.key, alias: eff.alias,   // hide: menu music cukup menampilkan .efekaudio; tiap efek tetap bisa dipakai langsung (.bass dst)
    desc: eff.desc, usage: '(balas audio / VN / video)',
    run: safe((ctx) => apply(ctx, eff)),
  })),
];
