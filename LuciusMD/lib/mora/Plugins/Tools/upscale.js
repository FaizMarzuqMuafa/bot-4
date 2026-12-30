/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .upscale / .hd [2|4] : perbesar & pertajam gambar dengan AI (2x atau 4x, bawaan 2x). Tanpa API key (iLoveIMG).
// Kirim / reply gambar. Hasil dikirim sebagai file supaya kualitasnya tidak dikompres WhatsApp.
// Kalau yang dikirim VIDEO: dipakai upscale video AI (penyedia A unblurimage -> cadangan B Wink), hasil dikirim sebagai video.
import { denganCadangan, cloudPdf, cloudFoto } from '../../Library/Tools/cadangan.js';
import {
  ConvErr, IMAGE_TYPES, pickFile, sniff, decodeImage, getSharp, nameOfType, baseOr, usage, guarded, sendDocument, MIME,
} from '../../Library/Konversi/convertkit.js';
import { upscale, UpscaleError } from '../../Library/Tools/iloveimg-upscale.js';
import { enhance as enhanzoEnhance } from '../../Library/Tools/enhanzo.js';
import { upscaleVideo, VideoUpscaleError, extOf } from '../../Library/Tools/upscalevideo.js';
import { q } from '../../Library/Menu/ui.js';

const MAX_VIDEO_DETIK = 60;           // video lebih panjang ditolak (penyedia membatasi & prosesnya lama)
const MAX_VIDEO_INLINE = 60 * 1024 * 1024;   // hasil lebih besar dikirim sebagai dokumen
const isVideo = (m) => m.kind === 'video' || (m.kind === 'document' && /^video\//i.test(m.mimetype || ''));

const MAX_SISI = { 2: 2000, 4: 1000 };   // sisi terpanjang gambar masuk (hasil = x skala) supaya cepat dan tidak ditolak server

/** "4", "4x", "x4", "2x" -> 2 | 4 (bawaan 2). Angka lain -> ConvErr. */
function skalaDari(text) {
  const t = String(text || '').trim().toLowerCase();
  if (!t) return 2;
  const m = t.match(/^x?\s*(\d+)\s*x?$/);
  if (!m || ![2, 4].includes(Number(m[1]))) throw new ConvErr('Skala hanya boleh 2 atau 4. Contoh: .upscale 4  atau  .hd 2');
  return Number(m[1]);
}

export default {
  name: 'upscale', alias: ['hd'], sec: 'Gambar', slow: true, cooldown: 20,
  desc: 'Perbesar & pertajam gambar (2x / 4x) atau video dengan AI', usage: '[2|4] (kirim / reply gambar atau video)',
  run: (ctx) => guarded(ctx, 'upscale', async () => {
    const skala = skalaDari(ctx.text);
    const m = await pickFile(ctx, ['image', 'video', 'document', 'sticker']);
    if (!m) return usage(ctx, 'upscale', 'UPSCALE / HD', ['Kirim atau reply gambar / video, lalu diperbesar dan dipertajam dengan AI.', `◇ Video: maks ${MAX_VIDEO_DETIK} detik, prosesnya bisa 2-6 menit.`, '◇ Pilih skala: .upscale 2 (bawaan) atau .upscale 4. Alias: .hd', '◇ Hasil dikirim sebagai file supaya kualitas tetap utuh.']);
    if (isVideo(m)) {
      const detik = Number(m.node?.seconds) || 0;
      if (detik > MAX_VIDEO_DETIK) throw new ConvErr(`Videonya ${detik} detik, maksimal ${MAX_VIDEO_DETIK} detik. Potong dulu ya.`);
      // Kartu proses di-EDIT terus (1%, 2%, ... sampai selesai). Pesan ⏳ pertama TIDAK menutup kartu jadi "Berhasil":
      // kartu baru jadi berhasil setelah videonya benar-benar terkirim, dan jadi gagal kalau semua penyedia gagal.
      let pct = 0, label = 'Menyiapkan', terakhir = 0, kirimLagi = false, mengedit = false;
      const bar = (p) => `${'▰'.repeat(Math.round(p / 10))}${'▱'.repeat(10 - Math.round(p / 10))}`;
      const teks = () => q([`⏳ Upscale video AI… ${pct}%`, `${bar(pct)}`, `${label}`, 'Bisa 2-6 menit, tunggu ya.']);
      const tampil = async (paksa = false) => {
        if (mengedit || (!paksa && Date.now() - terakhir < 3000)) { kirimLagi = true; return; }
        mengedit = true; terakhir = Date.now(); kirimLagi = false;
        try { if (ctx.proc) await ctx.proc.edit(teks()); } catch { /* edit gagal tidak boleh menggagalkan upscale */ }
        mengedit = false;
      };
      if (ctx.proc) await tampil(true); else await ctx.reply(teks());
      const tick = setInterval(() => { if (kirimLagi) tampil(); }, 1500);
      let hv;
      try {
        hv = await upscaleVideo(m.buffer, {
          name: `video${extOf(m.fileName)}`,
          onProvider: (k) => { label = k === 'L' ? 'Server AI gagal, pakai upscale lokal' : 'Menyambung ke server AI'; },
          onStep: (p, t) => { if (p > pct) { pct = p; label = t; tampil(); } else if (t !== label) { label = t; } },
        });
      } catch (e) { if (e instanceof VideoUpscaleError) throw new ConvErr(e.message); throw e; }
      finally { clearInterval(tick); }
      pct = 100;
      const cap = hv.ai
        ? `✅ Upscale video selesai (AI, penyedia ${hv.provider}).`
        : '✅ Upscale video selesai (lokal, bukan AI: server AI lagi gagal, jadi video diperbesar 2x dan ditajamkan).';
      if (hv.buffer.length > MAX_VIDEO_INLINE) await sendDocument(ctx, hv.buffer, `${baseOr(m, 'video')}-hd.mp4`, 'video/mp4', cap);
      else await ctx.send({ video: hv.buffer, mimetype: 'video/mp4', caption: cap }, { quoted: ctx.m });
      // hasil SUDAH terkirim -> baru kartu ditutup jadi berhasil
      await ctx.proc?.finish(q([`✅ Berhasil — upscale video 100%`, `${bar(100)}`, hv.ai ? `Selesai lewat AI (${hv.provider}), videonya dikirim di bawah.` : 'Selesai (upscale lokal), videonya dikirim di bawah.']));
      return;
    }
    const type = await sniff(m.buffer);
    if (!IMAGE_TYPES.has(type)) throw new ConvErr(`File yang kamu kirim bukan gambar${type === 'unknown' ? ' (formatnya tidak dikenal atau file rusak)' : ` (terdeteksi: ${nameOfType(type)})`}. Kirim gambar PNG, JPG, WEBP, dll.`);
    const sharp = await getSharp();
    let masuk, mime, ext, w0, h0;
    try {
      const dasar = sharp(await decodeImage(m.buffer, type), { failOn: 'none' }).rotate().resize({ width: MAX_SISI[skala], height: MAX_SISI[skala], fit: 'inside', withoutEnlargement: true });
      const meta = await sharp(await dasar.clone().png().toBuffer()).metadata();
      w0 = meta.width; h0 = meta.height;
      if (meta.hasAlpha) { masuk = await dasar.png().toBuffer(); mime = MIME.png; ext = 'png'; } else { masuk = await dasar.jpeg({ quality: 95 }).toBuffer(); mime = MIME.jpg; ext = 'jpg'; }
    } catch (e) { if (e instanceof ConvErr) throw e; throw new ConvErr('Gambar tidak bisa dibaca atau rusak.'); }
    let hasil;
    try { hasil = { buffer: await enhanzoEnhance(masuk, { scale: skala, face: false, mime, name: `image.${ext}` }) }; }   // utama: Enhanzo (real-esrgan)
    catch (e) { console.log('[UPSCALE] enhanzo gagal, pakai iLoveIMG:', e?.message || e); hasil = null; }
    if (!hasil) try { hasil = await denganCadangan('upscale', () => upscale(masuk, { skala, nama: `image.${ext}`, mime }), async () => ({ buffer: await cloudFoto('upscaleImage', masuk, ext) })); } catch (e) {
      if (e instanceof UpscaleError) throw new ConvErr(e.message);
      throw e;
    }
    let meta;
    try { meta = await sharp(hasil.buffer).metadata(); } catch { throw new ConvErr('Hasil upscale tidak valid. Coba lagi.'); }
    const png = meta.format === 'png', out = png ? 'png' : 'jpg';
    return sendDocument(ctx, hasil.buffer, `${baseOr(m, 'gambar')}-${skala}x.${out}`, png ? MIME.png : MIME.jpg, `✅ Upscale ${skala}x selesai (${w0}×${h0} → ${meta.width}×${meta.height}).`);
  }),
};
