/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .menfess nomor|pesan  — kirim pesan anonim.   .menfess on | off  — nyalakan / matikan fitur (owner/partner).
import { settings, saveSettings, mainPrefix } from '../../Library/Core/settings.js';
import { ok, err, info, card } from '../../Library/Menu/ui.js';
import { onOff } from '../../Library/Core/cmdkit.js';
import { sendButtons } from '../../Library/Core/listbtn.js';
import * as M from '../../Library/Menfess/menfess.js';

const bantuan = (c) => (p) => card('MENFESS ANONIM', [
  '◇ Kirim pesan tanpa nama lewat chat pribadi bot.',
  '',
  `◈ Kirim : ${p}menfess nomor|pesan`,
  `◈ Contoh : ${p}menfess 6281234567890|hai, kamu keren banget!`,
  `◈ Media : kirim foto/video/dokumen dengan caption ${p}menfess nomor|pesan`,
  `◈ Stiker/voice/media lain : reply medianya lalu ketik ${p}menfess nomor|pesan`,
  `◈ Sekali-lihat tetap diteruskan sebagai sekali-lihat`,
  `◈ Penerima memilih Terima / Tolak. Kalau diterima, chat anonim ${c.chatMenit} menit: semua pesanmu diteruskan`,
  `◈ Kotak & kuota : ${p}mfku`,
  '',
  `✧ Pesan maks ${c.maxPanjang} karakter, tanpa link & nomor telepon.`,
  `✧ Status fitur : ${M.aktifFitur() ? 'ON' : 'OFF'} (owner/partner: ${p}menfess on | off)`,
]);

export default {
  sec: 'Kirim', name: 'menfess', alias: ['mf'], desc: 'Kirim pesan anonim · on / off (owner/partner)', usage: 'nomor|pesan', order: 1,
  async run(ctx) {
    const p = mainPrefix();
    const c = M.cfg();

    // saklar: .menfess on | off  (owner & partner; boleh dari grup)
    const v = ctx.args.length === 1 ? onOff(ctx.args[0]) : undefined;
    if (v !== undefined) {
      if (!ctx.isPartner) return ctx.reply(err('Menyalakan / mematikan menfess khusus owner/partner.'));
      settings.menfess = v; saveSettings();
      return ctx.reply(ok(`Fitur menfess ${v ? 'dinyalakan' : 'dimatikan'}.`));
    }
    if (/^(status|cek)$/i.test(ctx.text)) return ctx.reply(info(`Menfess: *${M.aktifFitur() ? 'on' : 'off'}*\n> Ubah (owner/partner): ${p}menfess on | off`));

    if (!M.aktifFitur()) return ctx.reply(err(`Fitur menfess sedang dimatikan.${ctx.isPartner ? `\n> Nyalakan: ${p}menfess on` : ''}`));
    if (ctx.isGroup) {
      if (ctx.text && ctx.isBotAdmin) await ctx.sock.sendMessage(ctx.jid, { delete: ctx.key }).catch(() => {});   // pesan berisi nomor & isi menfess jangan dibiarkan di grup
      return ctx.reply(err('Menfess hanya bisa dikirim lewat chat pribadi bot supaya identitasmu aman ya~'));
    }
    if (!ctx.text) return ctx.reply(bantuan(c)(p));
    const md = M.ambilMedia(ctx, { reply: true });   // media di pesan ini (caption) atau di pesan yang di-reply

    const raw = ctx.text;
    let kiri, pesan;
    if (raw.includes('|')) { const [a, ...b] = raw.split('|'); kiri = a; pesan = b.join('|').trim(); }
    else { const mt = raw.match(/^(\S+)(?:\s+([\s\S]+))?$/); kiri = mt?.[1]; pesan = (mt?.[2] || '').trim(); }

    const r = await M.kirim(ctx, kiri, pesan, md);
    if (r.usage) return ctx.reply(bantuan(c)(p));
    if (r.ok) return sendButtons(ctx, { text: ok(r.msg), buttons: [...M.tombolPengirim(r.id), { text: '📮 Menfessku', id: 'cmd:mfku' }], footer: 'Mora · Menfess' });
    return ctx.reply(err(r.msg));
  },
};
