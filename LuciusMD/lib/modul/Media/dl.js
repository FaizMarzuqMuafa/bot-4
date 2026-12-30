/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Satu pintu untuk unduh media WhatsApp. Dipisah supaya tes bisa menggantinya (media palsu tidak bisa diunduh sungguhan).
import { downloadMediaMessage, downloadContentFromMessage } from '../Core/wa.js';
export const hooks = { download: downloadMediaMessage, stream: downloadContentFromMessage };
