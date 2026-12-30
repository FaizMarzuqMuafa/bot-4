/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Penyimpanan pesan di memori untuk SEMUA pesan masuk (dan pesan keluar bot).
// Dipakai: getMessage di socket (dekripsi polling / retry), dan .rvo (salinan asli yang masih punya mediaKey).
const store = new Map();
export const STORE_LIMIT = 5000;

export function storeMessage(m) {
  const id = m?.key?.id;
  if (!id || !m.message) return false;
  store.delete(id);            // supaya urutan "terlama" tetap benar bila id dicatat ulang
  store.set(id, m);
  while (store.size > STORE_LIMIT) store.delete(store.keys().next().value);
  return true;
}
export const getStored = (id) => (id ? store.get(id) || null : null);
export const storeSize = () => store.size;
export const clearStore = () => store.clear();
/** Semua pesan di memori (urutan masuk, terlama dulu). Dipakai .img2pdf untuk mengumpulkan album / beberapa gambar terakhir. */
export const storedMessages = () => [...store.values()];
/** Gambar / stiker / video terbaru di chat ini dari pengirim tertentu (maks `maxAgeSec` detik lalu). Dipakai Mora untuk "liat ini" tanpa reply. */
export function lastMediaFrom(jid, senderKey, maxAgeSec = 180) {
  const now = Date.now() / 1000;
  const all = [...store.values()];
  for (let i = all.length - 1; i >= 0; i--) {
    const m = all[i];
    if (m.key?.remoteJid !== jid || m.key?.fromMe) continue;
    const ts = Number(m.messageTimestamp?.low ?? m.messageTimestamp ?? 0);
    if (ts && now - ts > maxAgeSec) continue;
    const c = m.message?.viewOnceMessage?.message || m.message?.viewOnceMessageV2?.message || m.message?.ephemeralMessage?.message || m.message;
    if (!(c?.imageMessage || c?.stickerMessage || c?.videoMessage)) continue;
    const who = String(m.key.participant || m.key.remoteJid || '').split('@')[0].split(':')[0];
    if (senderKey && who && who !== senderKey) continue;
    return m;
  }
  return null;
}
