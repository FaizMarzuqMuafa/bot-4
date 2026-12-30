/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .rvo / .vv / .vo / .viewonce : buka pesan sekali-lihat (reply). .rvo on/off = otomatis. .rvo dm on/off = kirim hasil ke DM owner. .rvo status = diagnosa.
import { lastViewOnce, resolveForRvo, reveal, rvoEnabled, setRvo, viewOnceStats, rvoDm, setRvoDm, ownerDmJid } from '../../Media/viewonce.js';
import { storeSize } from '../../Log/msgstore.js';
import { err, ok, q } from '../../Menu/ui.js';
import { mainPrefix } from '../../Core/settings.js';
import { userPart } from '../../Core/identity.js';
import config from '../../Core/config.js';

export default {
  sec: 'Media', slow: true, name: 'rvo', alias: ['vv', 'vo', 'viewonce', 'readviewonce', 'bukasekali'], desc: 'Buka pesan sekali-lihat (reply) / rvo on-off = otomatis / rvo dm = kirim ke DM owner', usage: '[on|off|dm on|dm off|status]',
  async run(ctx) {
    const p = mainPrefix(); const a = (ctx.args[0] || '').toLowerCase();
    if (a === 'status') {
      const s = viewOnceStats(ctx.jid);
      return ctx.reply(q(['「 STATUS RVO 」', '', `◇ Buka otomatis : ${rvoEnabled(ctx.jid) ? 'AKTIF' : 'MATI'}`, `◇ Kirim ke DM owner : ${rvoDm() ? 'AKTIF' : 'MATI'}`, `◇ Identitas Android : ${config.androidIdentity === false ? 'dimatikan di config' : 'aktif setelah terdaftar'}`,
        `◇ Sekali-lihat yang masuk : ${s.seen} (di chat ini ${s.here})`, `◇ Berhasil diunduh : ${s.ok} · gagal ${s.fail}`, ...(s.lastError ? [`◇ Error terakhir : ${s.lastError}`] : []), `◇ Tersimpan sementara : ${s.cached}`, `◇ Pesan di memori (store) : ${storeSize()}`,
        ...(!s.seen ? ['', `◈ Angka "masuk" harus naik setelah foto sekali-lihat dikirim ke bot. Kalau tetap 0, server WhatsApp tidak mengirim medianya (cek config.androidIdentity & README).`] : [])]));
    }
    if (a === 'dm') {
      if (!ctx.isOwner) return ctx.reply(err('Pengaturan DM khusus owner.'));
      const v = (ctx.args[1] || '').toLowerCase();
      if (!['on', 'off', 'nyala', 'mati'].includes(v)) return ctx.reply(q(['◈ Kirim hasil ke DM owner : ' + (rvoDm() ? 'AKTIF' : 'MATI'), `> Ubah: ${p}rvo dm on / ${p}rvo dm off`]));
      setRvoDm(v === 'on' || v === 'nyala');
      return ctx.reply(ok(rvoDm() ? 'Hasil RVO sekarang dikirim ke DM owner.' : 'Hasil RVO kembali dikirim ke chat tempat perintah dipakai.'));
    }
    if (['on', 'off', 'nyala', 'mati'].includes(a)) {
      if (ctx.isGroup && !(ctx.isAdmin || ctx.isOwner)) return ctx.reply(err('Hanya admin grup yang bisa mengatur RVO otomatis.'));
      const on = a === 'on' || a === 'nyala'; setRvo(ctx.jid, on);
      return ctx.reply(ok(on ? `RVO otomatis AKTIF${ctx.isGroup ? ' (sama dengan .antiviewonce on)' : ''}. Sekali-lihat yang masuk akan ditampilkan biasa.` : `RVO otomatis MATI. Buka manual: reply pesannya lalu ketik ${p}rvo`));
    }
    if (ctx.isGroup && !(ctx.isAdmin || ctx.isOwner)) return ctx.reply(err('Di grup, .rvo hanya untuk admin atau owner.'));

    const stanza = ctx.quoted?.id; let note = '';
    // tanpa reply: pakai sekali-lihat terakhir di chat ini
    if (!stanza) {
      const last = lastViewOnce(ctx.jid);
      if (!last) {
        const s = viewOnceStats(ctx.jid);
        return ctx.reply(err(`Reply pesan sekali-lihat lalu ketik ${p}rvo.\n> ${p}rvo on = buka otomatis · ${p}rvo status = cek penerimaan.${s.seen ? `\n> Bot sudah menerima ${s.seen} sekali-lihat sejak online, tapi bukan yang kamu reply.` : '\n> Belum ada sekali-lihat yang sampai ke bot. Hanya yang masuk saat bot online yang bisa dibuka.'}`));
      }
      note = 'memakai sekali-lihat terakhir di chat ini';
      try { await reveal(ctx.sock, ctx.jid, last, { quoted: ctx.m, note, to: rvoDm() ? ownerDmJid(ctx.sock) : '' }); return; }
      catch (e) { return fail(ctx, e, [`Cache sekali-lihat terakhir: ${String(e?.message || e).slice(0, 140)}`]); }
    }
    try {
      const { rec } = await resolveForRvo(ctx.sock, { jid: ctx.jid, stanzaId: stanza, quoted: ctx.quoted });
      await reveal(ctx.sock, ctx.jid, rec, { quoted: ctx.m, note, to: rvoDm() ? ownerDmJid(ctx.sock) : '' });
    } catch (e) { return fail(ctx, e, e.notes || []); }
  },
};

/** Pesan gagal dengan detail debug (sumber mana yang dicoba dan hasilnya) */
function fail(ctx, e, notes) {
  ctx.failed = true;
  const text = ['❌ *Gagal mengambil View-Once*', '', `⚠️ *Alasan* : ${String(e?.message || e).slice(0, 200)}`, '', '🔎 *Detail debug* :', ...(notes.length ? notes : ['- (tidak ada)']), '',
    '💡 *Tips* : Pastikan bot online saat view-once dikirim, dan reply sebelum dibuka di HP. Cek juga .rvo status (angka "masuk" harus naik).'].join('\n');
  return ctx.reply(text);
}
