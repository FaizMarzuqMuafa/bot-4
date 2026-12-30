/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Pembaca Database/assetsml/assetsml.js (link gambar rank & kolektor Mobile Legends). Dibaca ulang otomatis bila file diedit (tanpa restart).
// Sengaja TIDAK mengimpor Core/assets.js (assets.js yang mengimpor file ini untuk daftar unduhan).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DATA_DIR } from '../Core/paths.js';

export const FILE_ASSETSML = path.join(DATA_DIR, 'assetsml', 'assetsml.js');
export const DIR_RANK = 'ML/Rank', DIR_KOLEKTOR = 'ML/Kolektor';

let cache = { mtime: -1, data: { rank: {}, kolektor: {} } };
const ALIAS = { ML_MYTHIC_IMORTAL: 'ML_MYTHIC_IMMORTAL' };   // salah ketik yang umum
const bersih = (o, alias = true) => {
  const out = {};
  for (const [k, v] of Object.entries(o || {})) {
    const u = typeof v === 'string' ? v.trim() : '';
    const key = alias ? (ALIAS[k] || k) : k;
    if (/^[A-Z0-9_]{3,40}$/.test(key) && /^https?:\/\/\S+$/i.test(u)) out[key] = u;
  }
  return out;
};

/** Baca (atau baca ulang bila berubah) assetsml.js -> { rank: { ML_X: url }, kolektor: { ML_KOLEKTOR_LV_5: url } }. Hanya entri ber-link valid. */
export async function muatAssetML() {
  try {
    const st = fs.statSync(FILE_ASSETSML);
    if (st.mtimeMs !== cache.mtime) {
      const m = await import(`${pathToFileURL(FILE_ASSETSML).href}?v=${st.mtimeMs}`);
      cache = { mtime: st.mtimeMs, data: { rank: bersih(m.ML_RANK || m.default?.rank), kolektor: bersih(m.ML_KOLEKTOR || m.default?.kolektor) } };
    }
  } catch (e) {
    if (e?.code !== 'ENOENT') console.log('[ASSETSML] gagal baca assetsml.js:', e?.message || e);
    if (cache.mtime !== -2) cache = { mtime: -2, data: { rank: {}, kolektor: {} } };
  }
  return cache.data;
}
/** Versi sinkron: hasil baca terakhir (dipakai assetPlan). */
export const lihatAssetML = () => cache.data;

/** { name: 'Mythical Glory', sub } | 'Mythical Glory' -> 'ML_MYTHIC_GLORY'. Tidak dikenal -> ''. */
export function kunciRank(r) {
  const n = String(typeof r === 'string' ? r : r?.name || '').toLowerCase();
  if (!n) return '';
  if (n.includes('immortal')) return 'ML_MYTHIC_IMMORTAL';
  if (n.includes('glory')) return 'ML_MYTHIC_GLORY';
  if (n.includes('honor')) return 'ML_MYTHIC_HONOR';
  if (n.includes('mythic')) return 'ML_MYTHIC';
  for (const k of ['grandmaster', 'master', 'legend', 'epic', 'elite', 'warrior']) if (n.includes(k)) return `ML_${k.toUpperCase()}`;
  return '';
}

/** Tier kolektor MLBB: nama + batas bawah Collection Points (urut naik). key = slot di assetsml.js. */
export const TIER_KOLEKTOR = [
  { key: 'ML_KOLEKTOR_AMATEUR', nama: 'Amateur Collector', min: 1000 }, { key: 'ML_KOLEKTOR_JUNIOR', nama: 'Junior Collector', min: 4000 }, { key: 'ML_KOLEKTOR_SENIOR', nama: 'Senior Collector', min: 10000 },
  { key: 'ML_KOLEKTOR_EXPERT', nama: 'Expert Collector', min: 22000 }, { key: 'ML_KOLEKTOR_RENOWNED', nama: 'Renowned Collector', min: 44000 },
  { key: 'ML_KOLEKTOR_EXALTED', nama: 'Exalted Collector', min: 84000 }, { key: 'ML_KOLEKTOR_MEGA', nama: 'Mega Collector', min: 160000 },
  { key: 'ML_KOLEKTOR_WORLD', nama: 'World Collector', min: 280000 }, { key: 'ML_KOLEKTOR_GALAXY', nama: 'Galaxy Collector', min: 500000 },
];
/** Collection Points -> tier tertinggi yang tercapai ({ key, nama, min }) | null bila di bawah Junior. */
export function tierKolektor(points) {
  const p = Number(points); if (!Number.isFinite(p)) return null;
  let hit = null; for (const t of TIER_KOLEKTOR) if (p >= t.min) hit = t;
  return hit;
}

export default { muatAssetML, lihatAssetML, kunciRank, tierKolektor, TIER_KOLEKTOR, FILE_ASSETSML, DIR_RANK, DIR_KOLEKTOR };
