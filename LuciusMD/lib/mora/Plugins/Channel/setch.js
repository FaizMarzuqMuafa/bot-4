/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .setch <link saluran> | off : saluran tujuan untuk .chvn .upsa .playch dkk.
import { settings, saveSettings, mainPrefix } from '../../Library/Core/settings.js';
import { ok, info } from '../../Library/Menu/ui.js';
import { safe } from '../../Library/Core/Jaringan/netutil.js';
import { channelTarget } from '../../Library/Channel/chantarget.js';

export default {
  sec: 'Atur', name: 'setch', desc: 'Atur saluran tujuan kiriman', usage: '<link saluran> | off', owner: true,
  run: safe(async (ctx) => {
    const a = String(ctx.args[0] || ''), P = mainPrefix();
    if (!a) return ctx.reply(info(`Saluran tujuan: ${settings.channelTarget ? `${settings.channelTarget.name || '-'} (${settings.channelTarget.jid})` : 'belum diatur'}\n> Ubah: ${P}setch <link saluran> | off`));
    if (a.toLowerCase() === 'off') { settings.channelTarget = null; saveSettings(); return ctx.reply(ok('Saluran tujuan dihapus.')); }
    const t = await channelTarget(ctx.sock, a);
    settings.channelTarget = { jid: t.jid, name: t.name, role: t.role || '' }; saveSettings();
    const warn = /^(guest|subscriber)$/i.test(t.role || '') ? '\n> Catatan: nomor bot belum admin di sana, kiriman akan ditolak.' : '';
    return ctx.reply(ok(`Saluran tujuan: ${t.name || t.jid}${warn}`));
  }),
};
