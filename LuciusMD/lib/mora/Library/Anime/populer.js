// 300 anime terpopuler dari AniList untuk .menu anime. Disimpan di Database/animelist.json, diperbarui tiap 7 hari.
import fs from 'node:fs';
import { FriendlyError } from '../Core/Jaringan/netutil.js';

const CACHE = new URL('../../../Database/animelist.json', import.meta.url);
const jeda = (ms) => new Promise((r) => setTimeout(r, ms));
export const anilist = async (query, variables) => {
  const r = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new FriendlyError(r.status === 429 ? 'AniList lagi membatasi request. Coba 1 menit lagi.' : `AniList error ${r.status}.`);
  return (await r.json()).data.Page;
};
export const judulDasar = (t) => String(t).replace(/\s*(:| - ).*$/, '').replace(/\s*\(.*?\)/g, '').replace(/\s+((\d+(st|nd|rd|th)|final|second|third)\s+season|season\s*\d+|part\s*\d+|movie.*|shipp[uū]den|[IVX]{2,}|\d+)$/i, '').trim();

async function ambil300() {
  try { const c = JSON.parse(fs.readFileSync(CACHE, 'utf8')); if (Date.now() - c.waktu < 7 * 864e5) return c.judul; } catch { /* belum ada cache */ }
  const unik = new Map();
  for (let page = 1; page <= 20 && unik.size < 300; page++) {
    const d = await anilist('query($page:Int){Page(page:$page,perPage:50){media(type:ANIME,sort:POPULARITY_DESC,isAdult:false){title{english romaji}}}}', { page });
    for (const m of d.media) { const j = judulDasar(m.title.english || m.title.romaji); if (j && unik.size < 300 && !unik.has(j.toLowerCase())) unik.set(j.toLowerCase(), j); }
    await jeda(800);
  }
  const judul = [...unik.values()];
  fs.writeFileSync(CACHE, JSON.stringify({ waktu: Date.now(), judul }));
  return judul;
}


let memuat = null;
const perbarui = () => { memuat ||= ambil300().catch((e) => console.log('[ANIME] gagal ambil daftar:', e?.message || e)).finally(() => { memuat = null; }); };

/** Sinkron untuk menu: kembalikan daftar yang tersimpan, sambil memperbarui di belakang. */
export function daftarAnime() {
  perbarui();
  try { return JSON.parse(fs.readFileSync(CACHE, 'utf8')).judul; } catch { return []; }
}
perbarui();
