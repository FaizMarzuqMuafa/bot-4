/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .cekkodewilayah <nama> : kode wilayah Kemendagri (provinsi, kab/kota, kecamatan, kelurahan/desa). Alias lama: .kodewilayah

// Fitur ini SATU FILE: kode pendukung (dulu lib/wilayah.js) sudah digabung di bawah.

import { card, err } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { titleCase, safe, fetchJSON, cached, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import S from '../../Library/Core/setting.js';

// ─── digabung dari lib/wilayah.js ───
const SOURCES = [
  { get base() { return S.url('layanan.wilayah.utama'); }, prov: () => 'provinces.json', reg: (c) => `regencies/${c}.json`, dis: (c) => `districts/${c}.json`, vil: (c) => `villages/${c}.json` },
  { get base() { return S.url('layanan.wilayah.cadangan'); }, prov: () => 'provinsi.json', reg: (c) => `kabupaten_kota/${c}.json`, dis: (c) => `kecamatan/${c}.json`, vil: (c) => `desa_kelurahan/${c}.json` },
];
const DAY = 24 * 3600_000;
const PREFIX = new Set(['kab', 'kota', 'adm']);

function rows(json) {
  const list = Array.isArray(json) ? json : (json?.data || json?.result || json?.results || []);
  if (!Array.isArray(list)) return [];
  return list.map((x) => ({ code: String(x?.code ?? x?.kode_wilayah ?? x?.kode ?? x?.id ?? '').trim(), name: String(x?.name ?? x?.nama ?? x?.nama_wilayah ?? '').trim() })).filter((x) => x.code && x.name);
}

async function level(kind, code) {
  return cached(`wilayah:${kind}:${code ?? ''}`, DAY, async () => {
    let last;
    for (const s of SOURCES) {
      try { const list = rows(await fetchJSON(`${s.base}/${s[kind](code)}`)); if (list.length) return list; } catch (e) { last = e; }
    }
    if (last?.status === 404) return [];
    throw new FriendlyError('Data wilayah belum bisa diambil, coba lagi nanti.');
  });
}

export const getProvinces = () => level('prov');
export const getRegencies = (provCode) => level('reg', provCode);
export const getDistricts = (regCode) => level('dis', regCode);
export const getVillages = (disCode) => level('vil', disCode);

export async function getAllRegencies() {
  return cached('wilayah:allreg', DAY, async () => {
    const provs = await getProvinces();
    const all = (await Promise.all(provs.map((p) => getRegencies(p.code).catch(() => [])))).flat();
    if (!all.length) throw new FriendlyError('Data wilayah belum bisa diambil, coba lagi nanti.');
    return all;
  });
}

export const norm = (s = '') => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\bkabupaten\b|\bkab\b\.?/g, 'kab').replace(/[^a-z0-9]+/g, ' ').trim();
const core = (s) => norm(s).split(' ').filter((t) => !PREFIX.has(t)).join(' ');

/** Cari nama yang cocok; urut dari yang paling mirip. "kota bogor" hanya cocok ke Kota Bogor, "bogor" cocok ke keduanya. */
export function matchByName(items, query) {
  const q = norm(query);
  if (!q) return [];
  const qt = q.split(' ');
  const want = qt.filter((t) => PREFIX.has(t));
  const qCore = qt.filter((t) => !PREFIX.has(t)).join(' ');
  if (!qCore) return [];
  const out = [];
  for (const item of items) {
    const tokens = norm(item.name).split(' ');
    if (want.length && !want.every((p) => tokens.includes(p))) continue;
    const c = core(item.name);
    let score = 0;
    if (c === qCore) score = 3; else if (c.startsWith(qCore)) score = 2; else if (qCore.split(' ').every((t) => c.includes(t))) score = 1;
    if (score) out.push({ item, score });
  }
  return out.sort((a, b) => b.score - a.score).map((x) => x.item);
}

/** Kalau ada yang namanya persis sama, hanya itu yang dipakai; kalau tidak, semua yang mirip */
export function bestMatches(items, query) {
  const found = matchByName(items, query);
  if (!found.length) return [];
  const qCore = norm(query).split(' ').filter((t) => !PREFIX.has(t)).join(' ');
  const exact = found.filter((x) => core(x.name) === qCore);
  return exact.length ? exact : found;
}

// ─── command ───
const MAX = 40;
const fmt = (x) => `◇ ${x.code}  ${titleCase(x.name)}`;
const more = (n) => (n > MAX ? [`⤷ ...dan ${n - MAX} lainnya`] : []);

export default {
  sec: 'Wilayah & Kendaraan', slow: true, cooldown: 3, name: 'cekkodewilayah', alias: ['kodewilayah', 'kodewil'],
  desc: 'Cek kode wilayah provinsi, kab/kota, kecamatan, kelurahan', usage: '<nama | kota|kecamatan>',
  run: safe(async (ctx) => {
    const p = mainPrefix();
    const input = ctx.text.trim();
    if (!input) return ctx.reply(err(`Tulis nama wilayahnya.\n> Contoh: ${p}cekkodewilayah bogor\n> Contoh: ${p}cekkodewilayah kota bogor|bogor barat`));
    const parts = input.split('|').map((s) => s.trim()).filter(Boolean);
    const regencies = await getAllRegencies();

    if (parts.length >= 2) {
      const regs = bestMatches(regencies, parts[0]);
      if (!regs.length) return ctx.reply(err(`Kabupaten/kota "${parts[0]}" tidak ditemukan.`));
      if (regs.length > 1) return ctx.reply(card('PILIH KAB / KOTA', ['Ada beberapa nama yang mirip, tulis lebih spesifik:', '', ...regs.slice(0, 10).map(fmt)]));
      const reg = regs[0];
      const dis = bestMatches(await getDistricts(reg.code), parts[1]);
      if (!dis.length) return ctx.reply(err(`Kecamatan "${parts[1]}" tidak ditemukan di ${titleCase(reg.name)}.`));
      const villages = await getVillages(dis[0].code);
      if (!villages.length) return ctx.reply(err('Data kelurahan/desa untuk kecamatan ini belum tersedia.'));
      return ctx.reply(card('KELURAHAN / DESA', [`◈ ${titleCase(dis[0].name)}, ${titleCase(reg.name)}`, `◇ Kode kecamatan : ${dis[0].code}`, '', ...villages.slice(0, MAX).map(fmt), ...more(villages.length), '', '> Sumber: data wilayah Kemendagri.']));
    }

    const provHit = bestMatches(await getProvinces(), input).slice(0, 5);
    const regHit = bestMatches(regencies, input);
    if (!provHit.length && !regHit.length) return ctx.reply(err(`Wilayah "${input}" tidak ditemukan.\n> Contoh: ${p}cekkodewilayah jawa barat, ${p}cekkodewilayah kota bandung`));
    const out = [];
    if (provHit.length) out.push('◈ Provinsi', ...provHit.map(fmt), '');
    if (regHit.length) out.push('◈ Kabupaten / Kota', ...regHit.slice(0, MAX).map(fmt), ...more(regHit.length), '');
    if (regHit.length === 1) {
      const districts = await getDistricts(regHit[0].code).catch(() => []);
      if (districts.length) out.push(`◈ Kecamatan di ${titleCase(regHit[0].name)}`, ...districts.slice(0, MAX).map(fmt), ...more(districts.length), '', `> Daftar kelurahan: ${p}cekkodewilayah ${input}|nama kecamatan`, '');
    }
    await ctx.reply(card('KODE WILAYAH', [...out, '> Sumber: data wilayah Kemendagri.']));
  }),
};
