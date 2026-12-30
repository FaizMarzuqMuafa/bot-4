/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .setsaluran2 (owner): link yang dibuka tombol "📢 Saluran Resmi". Terpisah dari .setsaluran (label "Diteruskan dari saluran").
//   .setsaluran2 https://whatsapp.com/channel/xxxx  |  .setsaluran2 off  |  .setsaluran2 reset (ikut Setting/ / Library/Core/config.js)
import { settings, saveSettings, mainPrefix } from '../../Library/Core/settings.js';
import { ok, info, err } from '../../Library/Menu/ui.js';
import { linkSaluran } from '../../Library/Core/saluran.js';

export default {
  sec: 'Atur', name: 'setsaluran2', alias: ['setlinksaluran'], desc: 'Link tombol "Saluran Resmi"', usage: '<link saluran> | off | reset', owner: true,
  async run(ctx) {
    const a = String(ctx.args[0] || ''), P = mainPrefix();
    const done = (value, msg) => { settings.saluranLink = value; saveSettings(); return ctx.reply(ok(msg)); };
    if (!a) return ctx.reply(info(`Link tombol Saluran Resmi: ${linkSaluran() || '(dimatikan)'}\n> Ubah: ${P}setsaluran2 <link> | off | reset`));
    if (a.toLowerCase() === 'off') return done('off', 'Tombol Saluran Resmi dimatikan.');
    if (a.toLowerCase() === 'reset') return done('', 'Link tombol Saluran Resmi kembali mengikuti Setting/ / Library/Core/config.js.');
    if (!/^https:\/\/(www\.)?whatsapp\.com\/channel\/[A-Za-z0-9_-]+\/?$/i.test(a)) return ctx.reply(err(`Itu bukan link saluran.\n> Contoh: ${P}setsaluran2 https://whatsapp.com/channel/xxxx`));
    return done(a, `Tombol Saluran Resmi sekarang membuka:\n> ${a}`);
  },
};
