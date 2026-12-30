/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Menu/capfit.js — membagi kartu teks jadi caption gambar (muat di batas WhatsApp) + sisa teks.
// Dipakai poster stalk (.stalkml, .stalkgng, .stalksus): semua teks tetap ikut di caption, kelebihannya dikirim sebagai pesan lanjutan.
import { card } from './ui.js';

export const CAPTION_MAX = 1000;   // batas aman caption gambar WhatsApp (batas asli 1024)

/** Kembali { caption, sisa }. sisa = kartu lanjutan (string) atau null kalau semua baris muat di caption. */
export function bagiCaption(title, lines, max = CAPTION_MAX) {
  if (card(title, lines).length <= max) return { caption: card(title, lines), sisa: null };
  const muat = [];
  let i = 0;
  for (; i < lines.length; i += 1) {
    if (card(title, [...muat, lines[i], '…']).length > max) break;
    muat.push(lines[i]);
  }
  while (muat.length && muat[muat.length - 1] === '') muat.pop();   // jangan berhenti di baris kosong
  const sisa = lines.slice(i);
  while (sisa.length && sisa[0] === '') sisa.shift();
  return { caption: card(title, [...muat, '…']), sisa: sisa.length ? card(`${title} · LANJUTAN`, sisa) : null };
}

/** Kirim gambar + semua teks: caption berisi kartu, sisanya (jika ada) menyusul sebagai pesan teks. */
export async function kirimPoster(ctx, buffer, title, lines) {
  const { caption, sisa } = bagiCaption(title, lines);
  await ctx.sendImage(buffer, caption);
  if (sisa) await ctx.reply(sisa);
}

export default { bagiCaption, kirimPoster, CAPTION_MAX };
