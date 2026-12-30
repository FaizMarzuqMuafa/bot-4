/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Catat id pesan yang dikirim bot sendiri supaya tidak diproses ulang sebagai perintah.
const ids = new Set();
export const markSent = (id) => { if (!id) return; ids.add(id); if (ids.size > 800) ids.delete(ids.values().next().value); };
export const isSent = (id) => ids.has(id);
