/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .cekoperator <nomor> : tebak operator seluler Indonesia dari prefix nomor (bisa juga reply / tag orangnya).
import { card, err, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';

export const PREFIX = {
  Telkomsel: { '0811': 'Halo', '0812': 'simPATI', '0813': 'simPATI', '0821': 'simPATI', '0822': 'simPATI', '0823': 'Kartu AS', '0851': 'by.U', '0852': 'Kartu AS', '0853': 'Kartu AS' },
  'Indosat Ooredoo': { '0814': 'Matrix / Mentari', '0815': 'Mentari', '0816': 'Mentari', '0855': 'IM3', '0856': 'IM3', '0857': 'IM3', '0858': 'Mentari' },
  XL: { '0817': 'XL', '0818': 'XL', '0819': 'XL', '0859': 'XL', '0877': 'XL', '0878': 'XL' },
  Axis: { '0831': 'Axis', '0832': 'Axis', '0833': 'Axis', '0838': 'Axis' },
  Tri: { '0895': '3 (Tri)', '0896': '3 (Tri)', '0897': '3 (Tri)', '0898': '3 (Tri)', '0899': '3 (Tri)' },
  Smartfren: Object.fromEntries(['0881', '0882', '0883', '0884', '0885', '0886', '0887', '0888', '0889'].map((k) => [k, 'Smartfren'])),
};

/** "+62 812-3456-7890" / "628123456789" / "8123456789" -> "08123456789" */
export function normalize(input) {
  let n = String(input).replace(/[^\d+]/g, '');
  if (n.startsWith('+')) n = n.slice(1);
  if (n.startsWith('62')) n = '0' + n.slice(2); else if (n.startsWith('8')) n = '0' + n;
  return n;
}
export function lookup(number) {
  const prefix = number.slice(0, 4);
  for (const [operator, list] of Object.entries(PREFIX)) if (list[prefix]) return { operator, kartu: list[prefix], prefix };
  return null;
}
export const operatorOf = (input) => { const n = normalize(input); return /^08\d{8,12}$/.test(n) ? (lookup(n)?.operator || '-') : '-'; };

export default {
  sec: 'Nomor & Akun', cooldown: 3, name: 'cekoperator', alias: ['operator'],
  desc: 'Cek operator seluler dari nomor HP Indonesia', usage: '<nomor | reply | @tag>',
  async run(ctx) {
    const p = mainPrefix();
    let raw = ctx.text.trim();
    if (!raw) { const t = await ctx.target(); if (t?.number) raw = t.number; }
    if (!raw) return ctx.reply(err(`Tulis nomornya, reply, atau tag orangnya.\n> Contoh: ${p}cekoperator 08123456789`));
    const number = normalize(raw);
    if (!/^08\d{8,12}$/.test(number)) return ctx.reply(err(`Nomor tidak valid. Pakai nomor HP Indonesia.\n> Contoh: ${p}cekoperator 08123456789 atau 628123456789`));
    const hit = lookup(number);
    if (!hit) return ctx.reply(err(`Prefix ${number.slice(0, 4)} belum ada di data operator.\n> Bisa jadi operator kecil atau prefix baru.`));
    await ctx.reply(card('CEK OPERATOR', [row('Nomor', number), row('Format', `+62${number.slice(1)}`), row('Prefix', hit.prefix), row('Operator', hit.operator), row('Kartu', hit.kartu), '', '> Berdasarkan prefix awal. Nomor yang pindah operator (MNP) bisa berbeda dari hasil ini.']));
  },
};
