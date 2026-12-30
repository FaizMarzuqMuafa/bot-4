/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .enhance [1-4] [noface] : perbaiki foto buram / pecah dengan AI (real-esrgan via Enhanzo). Wajah dipertajam otomatis; "noface" untuk mematikannya.
// Kirim / reply gambar. Hasil dikirim sebagai file supaya kualitasnya tidak dikompres WhatsApp.
import { denganCadangan, cloudPdf, cloudFoto } from '../../Library/Tools/cadangan.js';
import {
  ConvErr, IMAGE_TYPES, pickFile, sniff, decodeImage, getSharp, nameOfType, baseOr, usage, guarded, sendDocument, MIME,
} from '../../Library/Konversi/convertkit.js';
import { enhance, EnhanzoError } from '../../Library/Tools/enhanzo.js';

const MAX_SISI = { 1: 2400, 2: 2000, 3: 1400, 4: 1000 };

export default {
  name: 'enhance', alias: ['enhancer', 'perjelas', 'jernih', 'remini'], sec: 'Gambar', slow: true, cooldown: 20,
  desc: 'Perbaiki & pertajam foto buram dengan AI', usage: '[1-4] [noface] (kirim / reply gambar)',
  run: (ctx) => guarded(ctx, 'enhance', async () => {
    const t = String(ctx.text || '').toLowerCase();
    const face = !/\b(noface|tanpawajah|nowajah)\b/.test(t);
    const sk = t.match(/\bx?([1-4])x?\b/);
    const skala = sk ? Number(sk[1]) : 2;
    const m = await pickFile(ctx, ['image', 'document', 'sticker']);
    if (!m) return usage(ctx, 'enhance', 'ENHANCE FOTO', ['Kirim atau reply gambar, lalu foto diperjelas dan dipertajam dengan AI.', '◇ Pilih skala: .enhance 2 (bawaan) sampai .enhance 4', '◇ Matikan pertajam wajah: .enhance 2 noface', '◇ Hasil dikirim sebagai file supaya kualitas tetap utuh.']);
    const type = await sniff(m.buffer);
    if (!IMAGE_TYPES.has(type)) throw new ConvErr(`File yang kamu kirim bukan gambar${type === 'unknown' ? ' (formatnya tidak dikenal atau file rusak)' : ` (terdeteksi: ${nameOfType(type)})`}. Kirim gambar PNG, JPG, WEBP, dll.`);
    const sharp = await getSharp();
    let masuk, w0, h0;
    try {
      const dasar = sharp(await decodeImage(m.buffer, type), { failOn: 'none' }).rotate().resize({ width: MAX_SISI[skala], height: MAX_SISI[skala], fit: 'inside', withoutEnlargement: true });
      masuk = await dasar.jpeg({ quality: 95 }).toBuffer();
      const meta = await sharp(masuk).metadata(); w0 = meta.width; h0 = meta.height;
    } catch (e) { if (e instanceof ConvErr) throw e; throw new ConvErr('Gambar tidak bisa dibaca atau rusak.'); }
    let hasil;
    try { hasil = await denganCadangan('enhance', () => enhance(masuk, { scale: skala, face, mime: MIME.jpg, name: 'image.jpg' }), () => cloudFoto('enhancePhoto', masuk, 'jpg')); }
    catch (e) { if (e instanceof EnhanzoError) throw new ConvErr(`Enhance gagal: ${e.message}. Coba lagi nanti.`); throw e; }
    let meta;
    try { meta = await sharp(hasil).metadata(); } catch { throw new ConvErr('Hasil enhance tidak valid. Coba lagi.'); }
    const png = meta.format === 'png';
    return sendDocument(ctx, hasil, `${baseOr(m, 'gambar')}-enhance.${png ? 'png' : 'jpg'}`, png ? MIME.png : MIME.jpg, `✅ Enhance ${skala}x selesai (${w0}×${h0} → ${meta.width}×${meta.height}).`);
  }),
};
