/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .cekplat <plat> : arti kode wilayah & warna plat nomor kendaraan Indonesia.
import { card, err, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';

const PLAT = {
  BL: 'Aceh', BB: 'Sumatera Utara (Tapanuli: Sibolga, Tarutung, Padangsidimpuan, dll)', BK: 'Sumatera Utara (Medan, Deli Serdang, Binjai, dll)', BA: 'Sumatera Barat', BM: 'Riau', BP: 'Kepulauan Riau', BH: 'Jambi', BG: 'Sumatera Selatan', BD: 'Bengkulu', BE: 'Lampung', BN: 'Kepulauan Bangka Belitung',
  A: 'Banten (Serang, Cilegon, Pandeglang, Lebak)', B: 'DKI Jakarta, Depok, Tangerang, Bekasi', D: 'Jawa Barat (Bandung dan sekitarnya)', E: 'Jawa Barat (Cirebon, Indramayu, Majalengka, Kuningan)', F: 'Jawa Barat (Bogor, Sukabumi, Cianjur)', T: 'Jawa Barat (Karawang, Purwakarta, Subang)', Z: 'Jawa Barat (Garut, Tasikmalaya, Sumedang, Ciamis, Banjar, Pangandaran)',
  G: 'Jawa Tengah (Pekalongan, Tegal, Brebes, Batang, Pemalang)', H: 'Jawa Tengah (Semarang, Kendal, Salatiga, Demak, Ungaran)', K: 'Jawa Tengah (Pati, Kudus, Jepara, Rembang, Blora, Grobogan)', R: 'Jawa Tengah (Banyumas, Cilacap, Purbalingga, Banjarnegara)', AA: 'Jawa Tengah (Kedu: Magelang, Purworejo, Temanggung, Kebumen, Wonosobo)', AD: 'Jawa Tengah (Surakarta, Sukoharjo, Boyolali, Klaten, Karanganyar)', AB: 'DI Yogyakarta',
  L: 'Jawa Timur (Surabaya)', M: 'Jawa Timur (Madura)', N: 'Jawa Timur (Malang, Pasuruan, Probolinggo, Batu, Lumajang)', P: 'Jawa Timur (Besuki: Jember, Banyuwangi, Bondowoso, Situbondo)', S: 'Jawa Timur (Bojonegoro, Tuban, Lamongan, Mojokerto, Jombang)', W: 'Jawa Timur (Sidoarjo, Gresik)', AE: 'Jawa Timur (Madiun, Ngawi, Magetan, Ponorogo, Pacitan)', AG: 'Jawa Timur (Kediri, Blitar, Tulungagung, Nganjuk, Trenggalek)',
  DK: 'Bali', DR: 'Nusa Tenggara Barat (Pulau Lombok)', EA: 'Nusa Tenggara Barat (Pulau Sumbawa)', DH: 'Nusa Tenggara Timur (Kupang dan Timor)', EB: 'Nusa Tenggara Timur (Flores)', ED: 'Nusa Tenggara Timur (Sumba)',
  KB: 'Kalimantan Barat', KH: 'Kalimantan Tengah', DA: 'Kalimantan Selatan', KT: 'Kalimantan Timur', KU: 'Kalimantan Utara',
  DB: 'Sulawesi Utara (Manado dan sekitarnya)', DL: 'Sulawesi Utara (Kepulauan Sangihe dan Talaud)', DM: 'Gorontalo', DN: 'Sulawesi Tengah', DT: 'Sulawesi Tenggara', DD: 'Sulawesi Selatan (Makassar dan sekitarnya)', DP: 'Sulawesi Selatan (Makassar / Ujung Pandang)', DC: 'Sulawesi Barat',
  DE: 'Maluku', DG: 'Maluku Utara', PA: 'Papua', DS: 'Papua', PB: 'Papua Barat',
};
const SPECIAL = { CD: 'Korps Diplomatik (kedutaan besar / perwakilan negara asing)', CC: 'Korps Konsuler (konsulat negara asing)' };
const WARNA = ['Putih, tulisan hitam: kendaraan pribadi', 'Kuning, tulisan hitam: angkutan umum', 'Merah, tulisan putih: kendaraan dinas pemerintah', 'Hijau, tulisan hitam: kawasan perdagangan bebas', 'Dasar hitam, tulisan putih: kendaraan sementara / uji coba'];

/** "bk 1234 abc" / "BK1234ABC" / "CD 12 34" -> { huruf, angka, seri } atau null kalau bentuknya bukan plat */
export function parsePlat(text) {
  const m = String(text || '').toUpperCase().trim().match(/^([A-Z]{1,2})\s*(\d{1,4})(?:[\s-]+(\d{1,4}))?\s*([A-Z]{0,3})$/);
  return m ? { huruf: m[1], angka: m[3] ? `${m[2]} ${m[3]}` : m[2], seri: m[4] } : null;
}
export const wilayahPlat = (kode) => SPECIAL[kode] || PLAT[kode] || null;

export default {
  sec: 'Wilayah & Kendaraan', cooldown: 3, name: 'cekplat', alias: ['plat'],
  desc: 'Cek asal wilayah & warna plat nomor kendaraan', usage: '<plat>',
  async run(ctx) {
    const p = mainPrefix();
    if (!ctx.text.trim()) return ctx.reply(err(`Tulis plat nomornya.\n> Contoh: ${p}cekplat BK 1234 ABC`));
    const pl = parsePlat(ctx.text);
    if (!pl) return ctx.reply(err(`Bentuk plat tidak dikenali. Harus 1-2 huruf kode wilayah, angka, lalu huruf seri.\n> Contoh: ${p}cekplat B 1234 XYZ`));
    const info = wilayahPlat(pl.huruf);
    if (!info) return ctx.reply(err(`Kode wilayah ${pl.huruf} tidak ada di data.\n> Periksa lagi hurufnya. Contoh: B 1234 XYZ, DK 5678 AB`));
    const khusus = !!SPECIAL[pl.huruf];
    await ctx.reply(card('CEK PLAT NOMOR', [
      row('Plat', `${pl.huruf} ${pl.angka}${pl.seri ? ' ' + pl.seri : ''}`), row('Kode', pl.huruf), row('Wilayah', info),
      ...(pl.seri && !khusus ? [row('Huruf akhir', `${pl.seri} (kode seri, bukan penentu wilayah pasti)`)] : []),
      '', '◈ Warna plat', ...WARNA.map((w) => `◇ ${w}`), '', '> Kode wilayah menunjukkan tempat registrasi awal kendaraan, bukan lokasi pemilik saat ini.',
    ]));
  },
};
