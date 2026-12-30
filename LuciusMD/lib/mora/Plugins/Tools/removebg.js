/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .removebg / .rbg : hapus latar belakang gambar -> PNG transparan (dikirim sebagai file supaya transparansinya utuh).
// Mesin utama: Enhanzo (background-remover, Replicate proxy). Endpoint tidak resmi, bisa berubah / mati.
// Mesin CADANGAN: U2-Net lokal (port removebg Reze MD, butuh onnxruntime-node). Keduanya tanpa apikey.
import { denganCadangan, cloudPdf, cloudFoto } from '../../Library/Tools/cadangan.js';
import {
  ConvErr, IMAGE_TYPES, pickFile, sniff, decodeImage, getSharp, nameOfType, baseOr, usage, guarded, sendDocument, MIME,
} from '../../Library/Konversi/convertkit.js';
import { removeBg as enhanzoRemoveBg } from '../../Library/Tools/enhanzo.js';
import { removeBgLokal } from '../../Library/Tools/removebglokal.js';

const MAX_SIDE = 2048;   // sisi terpanjang dikirim ke mesin (lebih cepat); hasil ikut ukuran ini

async function viaEnhanzo(png) {
  try { return await enhanzoRemoveBg(png); }
  catch (e) { console.log('[REMOVEBG] enhanzo gagal:', e?.message || e); throw new ConvErr(`Enhanzo gagal (${String(e?.message || e).slice(0, 80)}).`); }
}

async function viaLokal(png) {
  try { return await removeBgLokal(png); }
  catch (e) { console.log('[REMOVEBG] lokal gagal:', e?.message || e); throw new ConvErr(`Mesin cadangan juga gagal (${String(e?.message || e).slice(0, 80)}).`); }
}

export default {
  name: 'removebg', alias: ['rbg'], sec: 'Gambar', slow: true, cooldown: 15,
  desc: 'Hapus latar belakang gambar jadi PNG transparan', usage: '(kirim / reply gambar)',
  run: (ctx) => guarded(ctx, 'removebg', async () => {
    const m = await pickFile(ctx, ['image', 'document', 'sticker']);
    if (!m) return usage(ctx, 'removebg', 'HAPUS LATAR', ['Kirim atau reply gambar, latarnya dihapus dan hasilnya PNG transparan.', '◇ Hasil dikirim sebagai file supaya transparansi tidak hilang. Paling bagus untuk foto dengan objek utama yang jelas.']);
    const type = await sniff(m.buffer);
    if (!IMAGE_TYPES.has(type)) throw new ConvErr(`File yang kamu kirim bukan gambar${type === 'unknown' ? ' (formatnya tidak dikenal atau file rusak)' : ` (terdeteksi: ${nameOfType(type)})`}. Kirim gambar PNG, JPG, WEBP, dll.`);
    const sharp = await getSharp();
    let png;
    try { png = await sharp(await decodeImage(m.buffer, type), { failOn: 'none' }).rotate().resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true }).png().toBuffer(); }
    catch (e) { if (e instanceof ConvErr) throw e; throw new ConvErr('Gambar tidak bisa dibaca atau rusak.'); }
    let out;
    try { out = await viaEnhanzo(png); }
    catch (e1) {
      console.log('[REMOVEBG] pindah ke mesin cadangan (lokal)');
      try { out = await denganCadangan('removebg', () => viaLokal(png), () => cloudFoto('removeBackground', png)); }
      catch (e2) { throw new ConvErr(`${e1.message} ${e2.message}`); }
    }
    if (!out?.length) throw new ConvErr('Gagal menghapus latar. Coba lagi.');
    let meta; try { meta = await sharp(out).metadata(); } catch { throw new ConvErr('Hasil dari mesin penghapus latar tidak valid. Coba lagi.'); }
    if (meta.format !== 'png') out = await sharp(out).png().toBuffer();
    return sendDocument(ctx, out, `${baseOr(m, 'gambar')}-nobg.png`, MIME.png, `✅ Latar belakang dihapus (${meta.width}×${meta.height}, PNG transparan).`);
  }),
};
