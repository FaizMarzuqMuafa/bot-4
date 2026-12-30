/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .hitungjadian <tanggal> : sudah berapa lama jadian / anniversary. Format tanggal: 2024-02-14 atau 14-02-2024 atau 14/02/2024.
import { card, err, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { wib } from '../../Library/Core/time.js';

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const dayNum = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / 86400_000);
const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** "2024-02-14" | "14-02-2024" | "14/02/2024" -> {y,m,d} atau null (tanggal yang tidak ada, mis. 31 Februari, ditolak) */
export function parseDate(text) {
  const t = String(text || '').trim();
  let y, m, d, x;
  if ((x = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) [y, m, d] = [+x[1], +x[2], +x[3]];
  else if ((x = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) [d, m, y] = [+x[1], +x[2], +x[3]];
  else return null;
  if (m < 1 || m > 12 || d < 1 || d > dim(y, m) || y < 1900) return null;
  return { y, m, d };
}
/** Selisih kalender dari a ke b (a <= b): tahun, bulan, hari. Tanggal 29-31 yang tidak ada di bulan tujuan dijepit ke akhir bulan. */
export function diffYMD(a, b) {
  let months = (b.y - a.y) * 12 + (b.m - a.m);
  if (b.d < a.d) months--;
  const am = a.m - 1 + months;
  const ay = a.y + Math.floor(am / 12), mo = (am % 12) + 1;
  const anchor = { y: ay, m: mo, d: Math.min(a.d, dim(ay, mo)) };
  return { y: Math.floor(months / 12), m: months % 12, d: dayNum(b.y, b.m, b.d) - dayNum(anchor.y, anchor.m, anchor.d) };
}
const fmt = (x) => `${x.d} ${BULAN[x.m - 1]} ${x.y}`;

export default {
  sec: 'Hitung', cooldown: 3, name: 'hitungjadian', alias: ['anniv', 'jadian', 'anniversary'],
  desc: 'Hitung sudah berapa lama jadian / anniversary', usage: '<tanggal mulai>',
  async run(ctx) {
    const p = mainPrefix();
    const start = parseDate(ctx.text);
    if (!start) return ctx.reply(err(`Tulis tanggal mulainya dengan benar.\n> Contoh: ${p}hitungjadian 2024-02-14\n> Atau: ${p}hitungjadian 14-02-2024`));
    const w = wib(); const now = { y: w.y, m: w.m, d: w.d };
    const total = dayNum(now.y, now.m, now.d) - dayNum(start.y, start.m, start.d);
    if (total < 0) return ctx.reply(card('HITUNG JADIAN', [row('Mulai', fmt(start)), '', `◈ Tanggal itu belum tiba, masih ${-total} hari lagi.`]));
    const df = diffYMD(start, now);
    // anniversary (tahunan) berikutnya & bulanan berikutnya
    let ny = now.y; const annivThis = { y: ny, m: start.m, d: Math.min(start.d, dim(ny, start.m)) };
    if (dayNum(annivThis.y, annivThis.m, annivThis.d) < dayNum(now.y, now.m, now.d)) { ny++; }
    const nextAnniv = { y: ny, m: start.m, d: Math.min(start.d, dim(ny, start.m)) };
    const toAnniv = dayNum(nextAnniv.y, nextAnniv.m, nextAnniv.d) - dayNum(now.y, now.m, now.d);
    const milestone = Math.ceil((total + (total % 100 === 0 ? 1 : 0)) / 100) * 100;
    const body = [
      row('Mulai', fmt(start)), row('Hari ini', fmt(now)), '',
      row('Sudah jalan', `${df.y} tahun ${df.m} bulan ${df.d} hari`), row('Total hari', `${total.toLocaleString('id-ID')} hari`), row('Total minggu', `${Math.floor(total / 7).toLocaleString('id-ID')} minggu`), '',
      row(toAnniv === 0 ? 'Anniversary' : 'Anniversary berikutnya', toAnniv === 0 ? 'HARI INI 🎉' : `${fmt(nextAnniv)} (${toAnniv} hari lagi)`),
      row('Hari ke-100 berikutnya', `hari ke-${milestone.toLocaleString('id-ID')} (${(milestone - total).toLocaleString('id-ID')} hari lagi)`),
    ];
    await ctx.reply(card('DURASI JADIAN', body));
  },
};
