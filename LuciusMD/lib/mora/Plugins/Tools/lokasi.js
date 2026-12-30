/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 */
// .lokasi <tempat> : cari negara / kota / tempat lalu kirim sharelok + alamatnya. Data: OpenStreetMap (Nominatim).
// Tanpa prefix: "Mor Afghanistan tu dimana si", "mor sharelok gedung sate".
import { err, info } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { fetchJSON, cached } from '../../Library/Core/Jaringan/netutil.js';
import S from '../../Library/Core/setting.js';

const cari = (q) => cached(`lokasi:${q.toLowerCase()}`, 6 * 3600_000, () => fetchJSON(`${S.url('layanan.nominatim.base')}/search?format=jsonv2&limit=1&addressdetails=1&accept-language=id&q=${encodeURIComponent(q)}`, { timeout: 12_000 }));

export default {
  sec: 'Web', name: 'lokasi', alias: ['dimana', 'carilokasi'], cooldown: 3,
  desc: 'Cari tempat / kota / negara lalu kirim sharelok', usage: '<nama tempat>',
  async run(ctx) {
    const q = ctx.text.trim().slice(0, 120);
    if (!q) return ctx.reply(info(`Tempat apa? Contoh: ${mainPrefix()}lokasi Afghanistan`));
    let hit;
    try { [hit] = await cari(q); } catch (e) { console.log('[LOKASI]', e?.message || e); return ctx.reply(err('Peta lagi susah diakses, coba lagi sebentar ya.')); }
    if (!hit) return ctx.reply(err(`Aku belum nemu "${q}". Coba tulis lebih lengkap, misalnya tambah nama kotanya.`));
    const nama = hit.name || String(hit.display_name).split(',')[0];
    const lat = Number(hit.lat), lon = Number(hit.lon);
    await ctx.send({ location: { degreesLatitude: lat, degreesLongitude: lon, name: nama, address: hit.display_name } }, { quoted: ctx.m });
    await ctx.reply(`Di sini nih 📍 *${nama}*\n${hit.display_name}\nhttps://maps.google.com/?q=${lat},${lon}`);
  },
};
