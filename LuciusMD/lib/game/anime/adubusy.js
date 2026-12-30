/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Penanda game Adu Anime yang sedang jalan di sebuah grup. .budgetanime dan .buatanime sama-sama membaca kata biasa
// ("join", "mulai", angka) di grup, jadi di satu grup hanya boleh ada SATU dari keduanya pada waktu yang sama.
const probes = new Map();   // nama game -> (jid grup) => boolean
export const registerProbe = (name, fn) => probes.set(name, fn);
export const GAME_LABEL = { budgetanime: 'Adu Anime (.budgetanime)', buatanime: 'Buat Anime (.buatanime)' };
/** Nama game Adu Anime LAIN yang aktif di grup ini ('' = tidak ada). */
export function otherActive(jid, self) {
  for (const [name, fn] of probes) if (name !== self && fn(jid)) return name;
  return '';
}
