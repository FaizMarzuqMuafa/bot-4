/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Menu PRIMBON (hitungan lokal, tanpa API / internet): .weton .pasaran .cocokweton .zodiak .shio
// Hitungan ada di Library/Primbon/hitung.js. Hasil bersifat hiburan / budaya, bukan patokan hidup.
import { card, row, err } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import * as H from '../../Library/Primbon/hitung.js';

const SEC_W = 'Weton & Hari', SEC_Z = 'Zodiak & Shio';
const CATATAN = '> Hanya hiburan & budaya, bukan patokan hidup.';
const tglTeks = ({ d, m, y }) => `${d} ${H.BULAN[m - 1]} ${y}`;
const hariIni = () => { const n = new Date(Date.now() + 7 * 3600e3); return { d: n.getUTCDate(), m: n.getUTCMonth() + 1, y: n.getUTCFullYear() }; };   // WIB
const salah = (kata) => err(`${kata}\n> Tulis tanggal lengkap, contoh: ${mainPrefix()}weton 17-08-2005 atau 17 agustus 2005`);

const kartuWeton = (judul, t) => {
  const w = H.weton(t);
  return card(judul, [
    row('Tanggal', tglTeks(t)),
    row('Weton', `*${w.hari} ${w.pasaran}*`),
    row('Neptu', `${w.hari} ${w.nh} + ${w.pasaran} ${w.np} = *${w.neptu}*`),
    '',
    `◈ Hari ${w.hari}: ${H.WATAK_HARI[w.hari]}.`,
    `◈ Pasaran ${w.pasaran}: ${H.WATAK_PASARAN[w.pasaran]}.`,
    '',
    CATATAN,
  ]);
};

const weton = {
  sec: SEC_W, name: 'weton', alias: ['wetonjawa', 'cekweton', 'neptu'], cooldown: 3,
  desc: 'Cek weton, neptu & watak dari tanggal lahir (kosong = hari ini)', usage: '[tgl-bln-thn]',
  async run(ctx) {
    const teks = ctx.args.join(' ').trim();
    if (!teks) return ctx.reply(kartuWeton('WETON HARI INI', hariIni()));
    const t = H.parseTanggal(teks);
    if (!t) return ctx.reply(salah('Tanggalnya belum terbaca / tidak valid.'));
    return ctx.reply(kartuWeton('WETON LAHIR', t));
  },
};

const pasaran = {
  sec: SEC_W, name: 'pasaran', alias: ['pasaranjawa', 'haripasaran'], cooldown: 3,
  desc: 'Daftar 5 pasaran Jawa & neptu hari', usage: '',
  async run(ctx) {
    const w = H.weton(hariIni());
    return ctx.reply(card('PASARAN JAWA', [
      row('Hari ini', `*${w.hari} ${w.pasaran}*`),
      '',
      '◈ Neptu pasaran',
      ...H.PASARAN.map((p) => `${p} = ${H.NEPTU_PASARAN[p]}`),
      '',
      '◈ Neptu hari',
      H.HARI.map((h) => `${h} ${H.NEPTU_HARI[h]}`).join(' • '),
      '',
      `> Cek weton lahirmu: ${mainPrefix()}weton 17-08-2005`,
    ]));
  },
};

const cocokweton = {
  sec: SEC_W, name: 'cocokweton', alias: ['kecocokanweton', 'jodohweton', 'cocokjodoh'], cooldown: 3,
  desc: 'Kecocokan 2 weton (Pegat, Ratu, Jodoh, Topo, Tinari)', usage: '<tgl lahir 1> | <tgl lahir 2>',
  async run(ctx) {
    const bagian = ctx.args.join(' ').split(/[|&+]|\bdan\b/i).map((x) => x.trim()).filter(Boolean);
    if (bagian.length !== 2) return ctx.reply(err(`Pisahkan 2 tanggal lahir dengan garis tegak.\n> Contoh: ${mainPrefix()}cocokweton 17-08-2005 | 03-11-2004`));
    const [a, b] = bagian.map(H.parseTanggal);
    if (!a || !b) return ctx.reply(salah('Salah satu tanggal belum terbaca / tidak valid.'));
    const w1 = H.weton(a), w2 = H.weton(b), k = H.kecocokan(w1, w2);
    return ctx.reply(card('KECOCOKAN WETON', [
      row('Pihak 1', `${tglTeks(a)} • *${w1.hari} ${w1.pasaran}* (neptu ${w1.neptu})`),
      row('Pihak 2', `${tglTeks(b)} • *${w2.hari} ${w2.pasaran}* (neptu ${w2.neptu})`),
      row('Jumlah neptu', `${w1.neptu} + ${w2.neptu} = ${k.jumlah}`),
      row('Hasil', `*${k.nama}*`),
      '',
      `◈ ${k.arti}`,
      '',
      CATATAN,
    ]));
  },
};

const kartuZodiak = (z, tgl) => card('ZODIAK', [
  ...(tgl ? [row('Tanggal', tgl)] : []),
  row('Zodiak', `*${z.simbol} ${z.nama}*`),
  row('Periode', `${z.dari[1]} ${H.BULAN[z.dari[0] - 1]} dst`),
  row('Elemen', z.elemen),
  row('Planet', z.planet),
  '',
  `◈ Sifat: ${z.sifat}.`,
  '',
  CATATAN,
]);

const zodiak = {
  sec: SEC_Z, name: 'zodiak', alias: ['bintang', 'cekzodiak'], cooldown: 3,
  desc: 'Cek zodiak dari tanggal lahir atau nama zodiak', usage: '<tgl-bln[-thn]> | <nama zodiak>',
  async run(ctx) {
    const teks = ctx.args.join(' ').trim();
    const P = mainPrefix();
    if (!teks) return ctx.reply(card('ZODIAK', [
      ...H.daftarZodiak().map((z) => `${z.simbol} ${z.nama} — mulai ${z.dari[1]} ${H.BULAN[z.dari[0] - 1]}`),
      '',
      `> Contoh: ${P}zodiak 17-08  atau  ${P}zodiak leo`,
    ]));
    const nama = H.zodiakDariNama(teks);
    if (nama) return ctx.reply(kartuZodiak(nama, ''));
    const lengkap = H.parseTanggal(teks), db = lengkap ? { d: lengkap.d, m: lengkap.m } : H.parseHariBulan(teks);
    if (!db) return ctx.reply(err(`Tidak terbaca. Tulis tanggal-bulan atau nama zodiak.\n> Contoh: ${P}zodiak 17-08  atau  ${P}zodiak scorpio`));
    return ctx.reply(kartuZodiak(H.zodiakDariTanggal(db.d, db.m), `${db.d} ${H.BULAN[db.m - 1]}`));
  },
};

const shio = {
  sec: SEC_Z, name: 'shio', alias: ['cekshio'], cooldown: 3,
  desc: 'Cek shio, elemen & sifat dari tahun lahir', usage: '<tahun lahir>',
  async run(ctx) {
    const teks = ctx.args.join(' ').trim();
    const tahun = /^\d{4}$/.test(teks) ? Number(teks) : H.parseTanggal(teks)?.y;
    const s = tahun ? H.shio(tahun) : null;
    if (!s) return ctx.reply(err(`Tulis tahun lahir (1900-2200).\n> Contoh: ${mainPrefix()}shio 2005`));
    return ctx.reply(card('SHIO', [
      row('Tahun', s.tahun),
      row('Shio', `*${s.emoji} ${s.nama}*`),
      row('Elemen', `${s.elemen} (${s.yinyang})`),
      '',
      `◈ Sifat: ${s.sifat}.`,
      '',
      '> Lahir Januari-Februari sebelum Imlek dihitung shio tahun sebelumnya.',
      CATATAN,
    ]));
  },
};

export default [weton, pasaran, cocokweton, zodiak, shio];
