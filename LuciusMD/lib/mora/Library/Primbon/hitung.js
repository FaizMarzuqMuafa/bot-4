/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Hitungan primbon LOKAL (tanpa API, tanpa internet): weton, neptu, kecocokan weton, zodiak, shio.
// File murni (tanpa import) supaya mudah dites. Dipakai Plugins/Primbon/primbon.js.

export const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const PASARAN = ['Legi', 'Pahing', 'Pon', 'Wage', 'Kliwon'];
export const NEPTU_HARI = { Minggu: 5, Senin: 4, Selasa: 3, Rabu: 7, Kamis: 8, Jumat: 6, Sabtu: 9 };
export const NEPTU_PASARAN = { Legi: 5, Pahing: 9, Pon: 7, Wage: 4, Kliwon: 8 };
export const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const BULAN_ALIAS = {
  jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3, apr: 4, april: 4,
  mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7, agu: 8, agt: 8, agus: 8, agustus: 8, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12,
};

const valid = (d, m, y) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };

/** "17-08-2005" | "17/8/2005" | "2005-08-17" | "17 agustus 2005" -> { d, m, y } atau null. Tahun wajib 4 digit (1900-2200). */
export function parseTanggal(teks) {
  const t = String(teks || '').toLowerCase().replace(/[\/.,\-_|]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const p = t.split(' ').map((x) => (BULAN_ALIAS[x] ? String(BULAN_ALIAS[x]) : x));
  if (p.length !== 3 || p.some((x) => !/^\d+$/.test(x))) return null;
  let [a, b, c] = p.map(Number);
  let d, m, y;
  if (p[0].length === 4) { y = a; m = b; d = c; } else { d = a; m = b; y = c; }
  if (String(y).length !== 4 || y < 1900 || y > 2200 || !valid(d, m, y)) return null;
  return { d, m, y };
}

/** Hari + pasaran + neptu untuk satu tanggal. Acuan: 1 Januari 1970 = Kamis Wage. */
export function weton({ d, m, y }) {
  const hari = HARI[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const dasar = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  const pasaran = PASARAN[(((dasar % 5) + 5) % 5 + 3) % 5];
  const nh = NEPTU_HARI[hari], np = NEPTU_PASARAN[pasaran];
  return { hari, pasaran, nh, np, neptu: nh + np };
}

export const WATAK_HARI = {
  Minggu: 'berjiwa pemimpin, percaya diri, suka jadi pusat perhatian',
  Senin: 'lembut, perasa, mudah berempati, tapi gampang berubah suasana hati',
  Selasa: 'berani, tegas, penuh semangat, kadang cepat tersulut emosi',
  Rabu: 'tenang, pandai menimbang, pintar bergaul dan berpikir',
  Kamis: 'bijaksana, menjaga nilai, disegani, suka menolong',
  Jumat: 'ramah, menarik, pandai bergaul, menyukai keindahan',
  Sabtu: 'tekun, serius, sabar, cenderung tertutup dan pemikir',
};
export const WATAK_PASARAN = {
  Legi: 'sabar, pemurah, berhati bersih, kadang kurang tegas',
  Pahing: 'ambisius, pekerja keras, mandiri, agak keras kepala',
  Pon: 'tertutup, setia, kuat pendirian, pandai berkelit kata',
  Wage: 'teguh, pendiam, tak mudah menyerah, suka menyendiri',
  Kliwon: 'berwibawa, banyak akal, peka secara batin, mudah curiga',
};

/** Kecocokan 2 weton: jumlah neptu dibagi 5 -> Pegat/Ratu/Jodoh/Topo/Tinari. */
export const KECOCOKAN = {
  1: ['Pegat', 'Rawan berselisih dan salah paham. Butuh banyak mengalah dan komunikasi terbuka.'],
  2: ['Ratu', 'Disegani dan dihormati lingkungan. Pasangan yang berwibawa dan saling menghargai.'],
  3: ['Jodoh', 'Saling melengkapi dan cocok. Hubungan cenderung rukun dan mudah sejalan.'],
  4: ['Topo', 'Awalnya penuh ujian dan perjuangan, tetapi kalau bertahan berakhir bahagia.'],
  0: ['Tinari', 'Dipenuhi kemudahan rezeki dan kebahagiaan. Hubungan hangat dan penuh berkah.'],
};
export function kecocokan(w1, w2) {
  const jumlah = w1.neptu + w2.neptu, sisa = jumlah % 5;
  const [nama, arti] = KECOCOKAN[sisa];
  return { jumlah, sisa, nama, arti };
}

const ZODIAK = [
  // [nama, simbol, dari [bln, tgl], elemen, planet, sifat]
  ['Capricorn', '♑', [12, 22], 'Tanah', 'Saturnus', 'disiplin, ambisius, bertanggung jawab, realistis'],
  ['Aquarius', '♒', [1, 20], 'Udara', 'Uranus', 'mandiri, kreatif, unik, suka kebebasan'],
  ['Pisces', '♓', [2, 19], 'Air', 'Neptunus', 'intuitif, penyayang, imajinatif, perasa'],
  ['Aries', '♈', [3, 21], 'Api', 'Mars', 'berani, energik, kompetitif, spontan'],
  ['Taurus', '♉', [4, 20], 'Tanah', 'Venus', 'setia, sabar, stabil, menyukai kenyamanan'],
  ['Gemini', '♊', [5, 21], 'Udara', 'Merkurius', 'cerdas, komunikatif, adaptif, penasaran'],
  ['Cancer', '♋', [6, 21], 'Air', 'Bulan', 'penyayang, protektif, perasa, cinta keluarga'],
  ['Leo', '♌', [7, 23], 'Api', 'Matahari', 'percaya diri, hangat, dermawan, suka memimpin'],
  ['Virgo', '♍', [8, 23], 'Tanah', 'Merkurius', 'teliti, analitis, rapi, suka membantu'],
  ['Libra', '♎', [9, 23], 'Udara', 'Venus', 'adil, diplomatis, romantis, menjaga keseimbangan'],
  ['Scorpio', '♏', [10, 23], 'Air', 'Pluto & Mars', 'intens, gigih, misterius, loyal'],
  ['Sagitarius', '♐', [11, 22], 'Api', 'Yupiter', 'optimis, petualang, jujur, mencintai kebebasan'],
];
export const daftarZodiak = () => ZODIAK.map((z) => ({ nama: z[0], simbol: z[1], dari: z[2], elemen: z[3], planet: z[4], sifat: z[5] }));

export function zodiakDariTanggal(d, m) {
  let hit = ZODIAK[0];
  if ((m === 12 && d >= 22) || (m === 1 && d <= 19)) return { nama: hit[0], simbol: hit[1], elemen: hit[3], planet: hit[4], sifat: hit[5], dari: hit[2] };
  for (const z of ZODIAK.slice(1)) { const [zm, zd] = z[2]; if (m > zm || (m === zm && d >= zd)) hit = z; }
  return { nama: hit[0], simbol: hit[1], elemen: hit[3], planet: hit[4], sifat: hit[5], dari: hit[2] };
}
export function zodiakDariNama(nama) {
  const n = String(nama || '').toLowerCase().trim().replace('sagittarius', 'sagitarius');
  const z = ZODIAK.find((x) => x[0].toLowerCase() === n);
  return z ? { nama: z[0], simbol: z[1], elemen: z[3], planet: z[4], sifat: z[5], dari: z[2] } : null;
}
/** "17-08" / "17/8" -> { d, m } atau null (hari-bulan tanpa tahun; 29 Feb boleh). */
export function parseHariBulan(teks) {
  const t = String(teks || '').toLowerCase().replace(/[\/.,\-_|]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ').map((x) => (BULAN_ALIAS[x] ? String(BULAN_ALIAS[x]) : x));
  if (t.length !== 2 || t.some((x) => !/^\d{1,2}$/.test(x))) return null;
  const [d, m] = t.map(Number);
  return valid(d, m, 2000) ? { d, m } : null;   // 2000 = tahun kabisat
}

const SHIO = [
  ['Tikus', '🐭', 'cerdik, lincah, pandai melihat peluang, hemat'],
  ['Kerbau', '🐂', 'pekerja keras, sabar, teguh, dapat diandalkan'],
  ['Macan', '🐯', 'berani, karismatik, suka tantangan, pemimpin alami'],
  ['Kelinci', '🐰', 'lembut, ramah, penuh pertimbangan, cinta damai'],
  ['Naga', '🐲', 'penuh semangat, percaya diri, beruntung, ambisius'],
  ['Ular', '🐍', 'bijak, tenang, intuitif, penuh perhitungan'],
  ['Kuda', '🐴', 'bebas, enerjik, ramah, suka bergerak'],
  ['Kambing', '🐐', 'lembut, kreatif, penyayang, cinta ketenangan'],
  ['Monyet', '🐵', 'cerdas, jenaka, lincah, pandai memecahkan masalah'],
  ['Ayam', '🐔', 'teliti, rajin, jujur, suka tampil rapi'],
  ['Anjing', '🐶', 'setia, jujur, adil, melindungi orang tersayang'],
  ['Babi', '🐷', 'murah hati, tulus, suka bersenang-senang, tekun'],
];
const ELEMEN_SHIO = ['Logam', 'Logam', 'Air', 'Air', 'Kayu', 'Kayu', 'Api', 'Api', 'Tanah', 'Tanah'];
export function shio(tahun) {
  const y = Number(tahun);
  if (!Number.isInteger(y) || y < 1900 || y > 2200) return null;
  const [nama, emoji, sifat] = SHIO[(((y - 4) % 12) + 12) % 12];
  return { tahun: y, nama, emoji, sifat, elemen: ELEMEN_SHIO[y % 10], yinyang: y % 2 === 0 ? 'Yang' : 'Yin' };
}
