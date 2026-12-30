/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Ambil audio / VN / video (atau dokumen audio) dari pesan perintah atau pesan yang di-reply, dengan batas ukuran.
import { mediaOf } from '../Media/media.js';
import { FriendlyError } from '../Core/Jaringan/netutil.js';
import { MAX_AUDIO_BYTES } from './audiofx.js';

/** return { buffer, mimetype, kind, node } | null */
export async function getAudio(ctx) {
  const med = await mediaOf(ctx, ['audio', 'video', 'document']);
  if (!med) return null;
  if (med.kind === 'document' && !/^(audio|video)\//i.test(med.mimetype || '')) return null;
  if (!med.buffer?.length) throw new FriendlyError('Gagal mengunduh audionya. Coba kirim ulang.');
  if (med.buffer.length > MAX_AUDIO_BYTES) throw new FriendlyError(`File terlalu besar (maks ${Math.round(MAX_AUDIO_BYTES / 1048576)} MB).`);
  return med;
}
