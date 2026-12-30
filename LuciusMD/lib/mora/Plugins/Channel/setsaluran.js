/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .setsaluran (owner): saluran yang dipakai label "Diteruskan dari saluran" pada SEMUA media bot.
//   .setsaluran https://whatsapp.com/channel/xxxx  |  .setsaluran 1203xxxx@newsletter Nama  |  .setsaluran off
import { settings, saveSettings, mainPrefix } from '../../Library/Core/settings.js';
import { ok, err } from '../../Library/Menu/ui.js';
import { linkSaluran } from '../../Library/Core/saluran.js';
import { resolveChannel, channelCode } from '../../Library/Channel/channel.js';

export default {
  sec: 'Atur', name: 'setsaluran', desc: 'Label "Diteruskan dari saluran" untuk semua media bot', usage: '<link saluran> | resmi | off', owner: true,
  async run(ctx) {
    const [target = '', ...rest] = ctx.args;
    if (target.toLowerCase() === 'off') { settings.aduSaluran = null; saveSettings(); return ctx.reply(ok('Label saluran dimatikan.')); }
    const help = err(`Kirim link saluran.\n> Contoh: ${mainPrefix()}setsaluran https://whatsapp.com/channel/xxxx\n> Cek ID saluran: ${mainPrefix()}cekch <link>`);
    const input = /^(resmi|default)$/i.test(target) ? linkSaluran() : target;
    let jid = /^\d+@newsletter$/.test(input) ? input : '', name = rest.join(' ');
    if (channelCode(input) || jid) {
      const r = await resolveChannel(ctx.sock, input, { withWeb: true });
      if (r.meta) { jid = r.meta.id; name = name || r.meta.name || r.web?.name || ''; }
      else if (!jid) {
        console.log('[SETSALURAN]', r.errors.join(' | '));
        return ctx.reply(err(`Saluran tidak bisa dibaca.${r.errors.length ? `\n> Sebab: ${r.errors[0]}` : ''}${r.web?.name ? `\n> Link benar, nama: ${r.web.name}` : '\n> Link tidak ditemukan / saluran dihapus.'}\n> Coba lagi sebentar, atau pakai ID: 1203xxxx@newsletter Nama\n> Lihat detail: ${mainPrefix()}cekch ${target}`));
      }
    }
    if (!jid) return ctx.reply(help);
    settings.aduSaluran = { jid, name }; saveSettings();
    return ctx.reply(ok(`Semua media bot sekarang berlabel saluran: ${name || jid}`));
  },
};
