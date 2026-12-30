/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .pinrich <kata kunci>   : galeri Pinterest 50 gambar (kartu rich, ketuk = layar penuh, geser) + tombol genre / hasil lain / cari lagi.
// .pinrich                : kartu bantuan + mode "tinggal ketik" (kata kunci berikutnya langsung dicari, 3 menit).
// .pinsave <link pinimg>  : kirim gambar HD dari link yang disalin di galeri (tombol ⬇️).
import { err, ok } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { runPinrich, sendHelp, parseInput, isPinimg, toOriginal } from '../../Library/Cari/pinrich.js';

const UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';
const busy = new Set();

async function pullHD(url) {
  const tries = [...new Set([toOriginal(url), String(url).replace(/\/(?:originals|\d+x(?:\d+)?)\//, '/736x/'), url])];
  for (const u of tries) {
    try {
      const r = await fetch(u, { headers: { 'user-agent': UA, referer: 'https://www.pinterest.com/' }, signal: AbortSignal.timeout(30_000) });
      if (!r.ok || !String(r.headers.get('content-type') || '').startsWith('image/')) continue;
      const b = Buffer.from(await r.arrayBuffer());
      if (b.length > 3000 && b.length < 20 * 1024 * 1024) return b;
    } catch { /* coba ukuran lain */ }
  }
  return null;
}

export default [
  {
    sec: 'Gambar', slow: true, cooldown: 6, card: (ctx) => !!(ctx.text || '').trim(), name: 'pinrich', alias: ['pinr', 'pinrichsearch'],
    desc: 'Galeri Pinterest 50 gambar (kartu rich) + genre klik & cari lagi', usage: '<kata kunci>',
    run: safe(async (ctx) => {
      const p = mainPrefix();
      const input = (ctx.text || '').trim();
      if (!input) return sendHelp(ctx);

      const { query, more, random } = parseInput(input);
      if (!query) return ctx.reply(err(`Kata kunci kosong.\n> Contoh: ${p}pinrich hutao`));

      const key = `${ctx.jid}:${query.toLowerCase()}`;
      if (busy.has(key)) throw new FriendlyError('Pencarian yang sama masih diproses, tunggu sebentar.');
      busy.add(key);
      try {
        if (random) await ctx.reply(ok(`Genre acak: ${query}`));
        await runPinrich(ctx, query, { more });
      } finally { busy.delete(key); }
    }),
  },
  {
    sec: 'Gambar', slow: true, cooldown: 5, name: 'pinsave', alias: ['pinhd'],
    desc: 'Simpan gambar HD dari link pinimg (tombol ⬇️ di galeri .pinrich)', usage: '<link pinimg>',
    run: safe(async (ctx) => {
      const p = mainPrefix();
      const url = (String(ctx.text || ctx.quoted?.text || '').match(/https?:\/\/\S+/) || [])[0];
      if (!url || !isPinimg(url)) {
        return ctx.reply(err(`Kirim link gambar pinimg.\n> Contoh: ${p}pinsave https://i.pinimg.com/originals/xx/xx/xx.jpg\n> Link disalin dari tombol ⬇️ di galeri ${p}pinrich`));
      }
      const buf = await pullHD(url);
      if (!buf) throw new FriendlyError('Gagal mengunduh gambar (link kedaluwarsa atau bukan gambar).');
      await ctx.send({ image: buf, caption: ok('Pinterest · Lucius MD') }, { quoted: ctx.m });
    }),
  },
];
