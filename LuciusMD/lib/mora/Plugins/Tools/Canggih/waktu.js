// Pengingat, jadwal sholat, gempa, RSS.
import { cmd } from '../../../Library/Canggih/util.js';
import { data, simpan, KOTA, ZONA, jamLokal, jadwalSholat, gempaTerbaru, teksGempa, bacaRss, bacaWaktu } from '../../../Library/Canggih/jadwal.js';
import { card, row } from '../../../Library/Menu/ui.js';

const admin = (ctx) => { if (ctx.isGroup && !ctx.isAdmin && !ctx.isOwner) throw new Error('Khusus admin grup.'); };
const wib = (t) => new Date(t).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' });

export default [
  cmd({ name: 'ingatkan', alias: ['ingetin', 'remind'], desc: 'Pasang pengingat', usage: '10m|jam 7|besok 7 <pesan>', async run(ctx) {
    const w = bacaWaktu(ctx.text);
    if (!w || !w.sisa || w.at - Date.now() > 366 * 864e5) throw new Error('Contoh: .ingatkan 10m angkat jemuran · .ingatkan besok 7 sekolah');
    const who = ctx.senderMention || ctx.sender.jid, d = data();
    if (d.ingat.filter((r) => r.who === who).length >= 10) throw new Error('Maksimal 10 pengingat aktif per orang.');
    d.ingat.push({ jid: ctx.jid, who, teks: w.sisa.slice(0, 300), at: w.at }); simpan();
    await ctx.reply(`⏰ Siap, aku ingetin ${wib(w.at)} WIB.`);
  } }),
  cmd({ name: 'pengingat', desc: 'Lihat / hapus pengingatmu', usage: '[hapus <no>]', async run(ctx) {
    const who = ctx.senderMention || ctx.sender.jid, d = data(), punya = d.ingat.filter((r) => r.who === who && r.jid === ctx.jid);
    if (ctx.args[0] === 'hapus') { const r = punya[Number(ctx.args[1]) - 1]; if (!r) throw new Error('Nomornya tidak ada.'); d.ingat.splice(d.ingat.indexOf(r), 1); simpan(); return ctx.reply('Dihapus.'); }
    await ctx.reply(card('PENGINGAT', punya.length ? punya.map((r, i) => `${i + 1}. ${wib(r.at)} : ${r.teks}`) : ['Belum ada.']));
  } }),
  cmd({ name: 'sholat', alias: ['jadwalsholat'], desc: 'Jadwal sholat hari ini', usage: '<kota>', async run(ctx) {
    const kota = ctx.text.toLowerCase().trim() || 'jakarta', j = await jadwalSholat(kota);
    if (!j) throw new Error(`Kota belum ada. Pilihan: ${Object.keys(KOTA).join(', ')}`);
    await ctx.reply(card(`SHOLAT ${kota.toUpperCase()} (${ZONA[j.off]})`, [...Object.entries(j.waktu).map(([n, t]) => row(n, jamLokal(t, j.off))), '', 'Perhitungan offline, bisa beda 1-2 menit dari Kemenag.']));
  } }),
  cmd({ name: 'adzan', desc: 'Notif waktu sholat di chat ini', usage: '<kota>|off', async run(ctx) {
    admin(ctx); const a = ctx.text.toLowerCase().trim(), d = data();
    if (a === 'off') { delete d.adzan[ctx.jid]; simpan(); return ctx.reply('Notif adzan dimatikan.'); }
    if (!KOTA[a]) throw new Error('Contoh: .adzan bandung  (atau .adzan off)');
    d.adzan[ctx.jid] = { kota: a }; simpan(); await ctx.reply(`🕌 Notif adzan ${a} aktif.`);
  } }),
  cmd({ name: 'gempa', alias: ['bmkg'], desc: 'Info gempa BMKG + notif', usage: '[on|off]', async run(ctx) {
    const a = ctx.text.toLowerCase(), d = data();
    if (a === 'on' || a === 'off') { admin(ctx); if (a === 'on') d.gempa[ctx.jid] = { last: (await gempaTerbaru()).DateTime }; else delete d.gempa[ctx.jid]; simpan(); return ctx.reply(`Notif gempa ${a}.`); }
    await ctx.reply(teksGempa(await gempaTerbaru()));
  } }),
  cmd({ name: 'rss', desc: 'Notif berita / episode baru', usage: 'add <url>|list|hapus <no>', async run(ctx) {
    const [a, v] = ctx.args, d = data(), list = d.rss[ctx.jid] || [];
    if (a === 'add' && v) { admin(ctx); if (list.length >= 5) throw new Error('Maksimal 5 feed per chat.'); const f = await bacaRss(v); d.rss[ctx.jid] = [...list, { url: v, seen: f.items.slice(0, 20).map((i) => i.guid || i.link || i.title) }]; simpan(); return ctx.reply(`📰 Berlangganan: ${f.title || v}`); }
    if (a === 'hapus') { admin(ctx); if (!list[v - 1]) throw new Error('Nomornya tidak ada.'); list.splice(v - 1, 1); simpan(); return ctx.reply('Dihapus.'); }
    await ctx.reply(card('RSS', list.length ? list.map((f, i) => `${i + 1}. ${f.url}`) : ['Belum ada. Pakai: .rss add <url>']));
  } }),
];
