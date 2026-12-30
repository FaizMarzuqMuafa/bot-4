/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Cache metadata grup (10 menit) supaya tidak menembak server di setiap pesan. Perubahan anggota / pengaturan grup datang lewat event
// (group-participants.update -> dropMeta, groups.update -> patchMeta), jadi cache tetap segar.
// Metadata dengan subject kosong dianggap rusak/parsial: diambil ulang, dan tidak pernah dikembalikan dari cache.
const cache = new Map();
const hasSubject = (m) => !!(m && String(m.subject || '').trim());

async function fetchFull(sock, jid) {
  let meta = await sock.groupMetadata(jid);
  if (!hasSubject(meta)) {                       // update parsial / balasan tanpa nama -> ambil ulang sekali
    const again = await sock.groupMetadata(jid).catch(() => null);
    if (hasSubject(again)) meta = again;
  }
  return meta;
}

export async function getMeta(sock, jid, force = false) {
  const c = cache.get(jid);
  if (!force && c && hasSubject(c.meta) && Date.now() - c.t < 10 * 60_000) return c.meta;
  try {
    const meta = await fetchFull(sock, jid);
    if (meta) cache.set(jid, { t: Date.now(), meta });
    return meta;
  } catch (e) {
    if (c && hasSubject(c.meta)) return c.meta;
    throw e;
  }
}
export const dropMeta = (jid) => cache.delete(jid);
/** untuk cachedGroupMetadata milik socket: metadata tanpa nama tidak ikut dipakai */
export const cachedMeta = (jid) => { const m = cache.get(jid)?.meta; return hasSubject(m) ? m : undefined; };

/** event groups.update: gabungkan perubahan ke cache (nilai kosong/undefined tidak menimpa). Tanpa cache -> tidak melakukan apa pun. */
export function patchMeta(jid, update = {}) {
  const c = cache.get(jid); if (!c) return false;
  const next = { ...c.meta };
  for (const [k, v] of Object.entries(update)) {
    if (v === undefined || v === null || k === 'id') continue;
    if (k === 'subject' && !String(v).trim()) continue;
    next[k] = v;
  }
  cache.set(jid, { t: c.t, meta: next });
  return true;
}
