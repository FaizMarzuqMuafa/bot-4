/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .hitungjarak <asal | tujuan> : jarak antar dua tempat (rute jalan lewat OSRM bila bisa, kalau tidak garis lurus + perkiraan). Alias lama: .jarak
import { card, err, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { fetchJSON, sleep, safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import S from '../../Library/Core/setting.js';

/** Jarak garis lurus (km) antara dua koordinat — rumus haversine */
export function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371, rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
export function fmtJam(jam) {
  const mnt = Math.max(1, Math.round(jam * 60));
  const h = Math.floor(mnt / 60), m = mnt % 60;
  return h ? `${h} jam ${m} menit` : `${m} menit`;
}
const km = (n) => `${n >= 100 ? Math.round(n).toLocaleString('id-ID') : n.toFixed(1).replace('.', ',')} km`;

async function geocode(q) {
  const d = await fetchJSON(`${S.url('layanan.nominatim.base')}/search?format=json&limit=1&accept-language=id&q=${encodeURIComponent(q)}`, { timeout: 12_000 });
  const x = Array.isArray(d) ? d[0] : null;
  if (!x) return null;
  return { lat: parseFloat(x.lat), lon: parseFloat(x.lon), name: String(x.display_name || q).split(',').slice(0, 2).map((s) => s.trim()).join(', ') };
}
async function rute(a, b) {
  try {
    const d = await fetchJSON(`${S.url('layanan.osrm.base')}/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false`, { timeout: 10_000 });
    const rt = d?.routes?.[0];
    return rt ? { km: rt.distance / 1000, jam: rt.duration / 3600 } : null;
  } catch { return null; }
}

export default {
  sec: 'Hitung', slow: true, cooldown: 5, name: 'hitungjarak', alias: ['jarak', 'cekjarak'],
  desc: 'Hitung jarak & perkiraan waktu tempuh antar dua tempat', usage: '<asal | tujuan>',
  run: safe(async (ctx) => {
    const p = mainPrefix();
    const parts = ctx.text.split('|').map((s) => s.trim()).filter(Boolean);
    if (parts.length !== 2) return ctx.reply(card('HITUNG JARAK', ['Format: asal | tujuan', '', '◈ Contoh', `◇ ${p}hitungjarak Jakarta | Bandung`, `◇ ${p}hitungjarak Surabaya | Yogyakarta`, '', '> Untuk tempat yang namanya umum, tambahkan kota / negara.']));
    if (parts.some((s) => s.length > 80)) return ctx.reply(err('Nama tempat kepanjangan.'));
    let a, b;
    try { a = await geocode(parts[0]); await sleep(1100); b = await geocode(parts[1]); }   // Nominatim membatasi 1 permintaan per detik
    catch { throw new FriendlyError('Layanan peta sedang tidak bisa dihubungi. Coba lagi nanti.'); }
    if (!a || !b) return ctx.reply(err(`${!a ? `"${parts[0]}"` : `"${parts[1]}"`} tidak ditemukan di peta. Coba tulis lebih lengkap.`));
    const lurus = haversine(a.lat, a.lon, b.lat, b.lon);
    const jalan = await rute(a, b);
    const body = [row('Asal', a.name), row('Tujuan', b.name), '', row('Garis lurus', km(lurus))];
    if (jalan) body.push(row('Lewat jalan', km(jalan.km)), row('Waktu tempuh', `${fmtJam(jalan.jam)} (mobil, tanpa macet)`));
    else body.push(row('Perkiraan jalan', `± ${km(lurus * 1.3)}`), row('Waktu tempuh', `± ${fmtJam((lurus * 1.3) / 50)} (mobil, rata-rata 50 km/jam)`), '', '> Rute jalan sungguhan tidak tersedia, angka di atas hanya perkiraan.');
    body.push('', '> Waktu tempuh belum termasuk macet, istirahat, atau penyeberangan laut.');
    await ctx.reply(card('HITUNG JARAK', body));
  }),
};
