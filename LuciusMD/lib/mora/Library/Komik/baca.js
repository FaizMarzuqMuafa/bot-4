// Unduh halaman chapter lalu kirim sebagai PDF atau album gambar.
import { api, hatsu, sesi, FriendlyError, cut } from './inti.js';
import { ambilGambar } from './kanvas.js';
import { card } from '../Menu/ui.js';
import { sharp } from '../Media/imgfx.js';
import { sendAlbum } from '../Core/album.js';
import { sendButtons } from '../Core/listbtn.js';
import { batasUnduhMB } from '../Downloader/batasunduh.js';

let aktif = 0;
const MAKS_HALAMAN = 250, PER_KIRIM = 90;   // satu kali tekan = semua halaman (album 30-an); di atas 90 baru ada tombol lanjut

async function kerjakan(fn) {
  if (aktif >= 2) throw new FriendlyError('Bot sedang menyiapkan komik untuk orang lain. Coba lagi sebentar.');
  aktif++;
  try { return await fn(); } finally { aktif--; }
}
async function chapterDari(s, n) {
  const i = Number(n);
  if (!Number.isInteger(i) || i < 1 || i > s.ch.length) throw new FriendlyError(`Tulis nomor urut 1-${s.ch.length}.`);
  const c = await api(hatsu.chapter(s.info.slug, s.ch[i - 1]));
  if (c.isAdult === true) throw new FriendlyError('Chapter ini berlabel dewasa, tidak ditampilkan.');
  if (!c.pages.length) throw new FriendlyError('Chapter ini belum punya halaman gambar.');
  return { i, c };
}
/** Unduh 4 sekaligus, urutan tetap; yang gagal = null. */
async function unduh(pages, olah) {
  const out = new Array(pages.length).fill(null);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, pages.length) }, async () => {
    while (next < pages.length) {
      const k = next++;
      // gagal sekali dicoba lagi, supaya halaman tidak diam-diam hilang
      const b = await ambilGambar(pages[k].image, 12 * 1048576) || await ambilGambar(pages[k].image, 12 * 1048576);
      if (b) out[k] = await olah(b).catch(() => null);
    }
  }));
  return out;
}
/** Gambar -> satu / beberapa JPEG (strip webtoon yang sangat panjang dipotong). */
async function keJpeg(buf) {
  if (!sharp) throw new Error('sharp belum terpasang');
  const { data, info } = await sharp(buf).flatten({ background: '#fff' }).resize({ width: 1200, withoutEnlargement: true }).jpeg({ quality: 78 }).toBuffer({ resolveWithObject: true });
  const maks = info.width * 3;
  if (info.height <= maks) return [{ data, w: info.width, h: info.height }];
  const potong = [];
  for (let y = 0; y < info.height; y += maks) {
    const h = Math.min(maks, info.height - y);
    potong.push({ data: await sharp(data).extract({ left: 0, top: y, width: info.width, height: h }).jpeg({ quality: 82 }).toBuffer(), w: info.width, h });
  }
  return potong;
}

export async function kirimPdf(ctx, sid, n) {
  const s = sesi(sid);
  await kerjakan(async () => {
    const { i, c } = await chapterDari(s, n);
    if (c.pages.length > MAKS_HALAMAN) throw new FriendlyError(`Chapter ini ${c.pages.length} halaman, terlalu besar untuk PDF. Pakai mode gambar.`);
    const { PDFDocument } = await import('pdf-lib');
    const hasil = await unduh(c.pages, keJpeg);
    const gagal = hasil.filter((x) => !x).length;
    if (gagal === hasil.length) throw new FriendlyError('Semua halaman gagal diunduh. Coba lagi sebentar.');
    const pdf = await PDFDocument.create();
    for (const p of hasil.filter(Boolean).flat()) {
      const img = await pdf.embedJpg(p.data);
      pdf.addPage([p.w, p.h]).drawImage(img, { x: 0, y: 0, width: p.w, height: p.h });
    }
    const file = Buffer.from(await pdf.save());
    if (file.length > batasUnduhMB() * 1048576) throw new FriendlyError('File PDF melebihi batas unduhan bot. Pakai mode gambar.');
    const nama = `${s.info.title} - Chapter ${c.number}`.replace(/[\\/:*?"<>|]/g, '_').slice(0, 100);
    await ctx.send({ document: file, mimetype: 'application/pdf', fileName: `${nama}.pdf`, caption: card('KOMIK', [`📖 ${cut(s.info.title, 56)}`, `Chapter ${c.number} · ${c.pages.length - gagal} halaman`, ...(gagal ? [`${gagal} halaman gagal diunduh.`] : [])]) }, { quoted: ctx.m });
    if (i < s.ch.length) await sendButtons(ctx, { text: `Lanjut ke chapter ${s.ch[i]}?`, buttons: [{ text: `Ch.${s.ch[i]} ➡️`, id: `cmd:komikch ${sid} ${i + 1}` }] });
  });
}

export async function kirimGambar(ctx, sid, n, mulai) {
  const s = sesi(sid);
  await kerjakan(async () => {
    const { i, c } = await chapterDari(s, n);
    const awal = Math.min(c.pages.length, Math.max(1, Number(mulai) || 1));
    const bagian = c.pages.slice(awal - 1, awal - 1 + PER_KIRIM), akhir = awal + bagian.length - 1;
    const hasil = await unduh(bagian, keJpeg);
    const hilang = hasil.map((x, k) => (x ? null : awal + k)).filter(Boolean);
    const gambar = hasil.filter(Boolean).flat().map((p) => p.data);
    if (!gambar.length) throw new FriendlyError('Halaman gagal diunduh. Coba lagi sebentar.');
    await sendAlbum(ctx.sock, ctx.jid, gambar, { caption: `📖 ${cut(s.info.title, 60)} — Ch.${c.number} (hal ${awal}-${akhir}/${c.pages.length})${hilang.length ? `\nGagal diunduh: hal ${hilang.join(', ')}` : ''}`, quoted: ctx.m });
    const buttons = [];
    if (akhir < c.pages.length) buttons.push({ text: `Hal ${akhir + 1} ➡️`, id: `cmd:komikgambar ${sid} ${i} ${akhir + 1}` });
    else if (i < s.ch.length) buttons.push({ text: `Ch.${s.ch[i]} ➡️`, id: `cmd:komikch ${sid} ${i + 1}` });
    buttons.push({ text: '🔙 Chapter', id: `cmd:komikchhal ${sid} ${Math.ceil(i / 25)}` });
    await sendButtons(ctx, { text: akhir < c.pages.length ? `Sisa ${c.pages.length - akhir} halaman lagi.` : 'Chapter selesai.', buttons });
  });
}
