// Library/Tools/cadangan.js — mesin cadangan: dipakai hanya kalau mesin utama gagal.
import ilovepdf from './ilovepdf.mjs';
import ezmaker from './ezmaker.mjs';

export { ilovepdf };
const LIMA_MENIT = { timeoutMs: 300_000 };

export async function denganCadangan(label, utama, cadangan) {
  try { return await utama(); }
  catch (e1) {
    console.log(`[CADANGAN] ${label}: mesin utama gagal: ${e1?.message || e1}`);
    try { return await cadangan(); }
    catch (e2) { console.log(`[CADANGAN] ${label}: cadangan gagal: ${e2?.message || e2}`); throw e1; }
  }
}

/** Jalankan satu fungsi iLovePDF untuk 1 file atau lebih. Return Buffer hasil. */
export async function cloudPdf(fn, buffers, { ext = 'pdf', ...options } = {}) {
  const files = [].concat(buffers).map((data, i) => ({ name: `file-${i + 1}.${ext}`, data }));
  const r = await ilovepdf[fn](files.length === 1 ? files[0] : files, { ...LIMA_MENIT, ...options });
  return r.data;
}

/** EzMaker hanya menerima URL publik: foto diunggah ke host SEMENTARA (uguu.se, terhapus otomatis). */
export async function cloudFoto(fn, buffer, ext = 'png') {
  const form = new FormData();
  form.append('files[]', new Blob([buffer]), `foto.${ext}`);
  const up = await fetch('https://uguu.se/upload', { method: 'POST', body: form, signal: AbortSignal.timeout(60_000) });
  const url = (await up.json()).files?.[0]?.url;
  if (!url) throw new Error('unggah sementara gagal');
  const r = await ezmaker[fn](url);
  if (!r?.resultUrl) throw new Error(`ezmaker: ${r?.statusName || 'tanpa hasil'}`);
  const res = await fetch(r.resultUrl, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
