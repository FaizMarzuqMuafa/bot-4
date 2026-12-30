/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .auralys <judul / link> : cari lagu di YouTube Music (10 pilihan bergambar) -> pilih -> kartu lagu dengan TOMBOL: Kirim Audio · Lirik · Buka.
// .auralysdl <judul / link / id> : langsung kirim MP3 · .auralyslirik <judul / link / id> : lirik.
// Tanpa API key. Inti: Library/Musik/auralys.js.
import { mp3Message } from '../../Library/Audio/mp3.js';
import { card, err, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { sendImageListCard, sendBelow, sendButtons, btnCmd, btnUrl } from '../../Library/Core/listbtn.js';
import { cari, detail, unduh, lirik, idDari, fmtDur } from '../../Library/Musik/auralys.js';
import { searchCollage, grabImage, thumbOf, cut, cleanName } from './play2.js';

const T = 'AURALYS';
const SESS = new Map(), META = new Map();   // sesi hasil cari (15 menit) · info lagu terakhir (30 menit)
const TTL = 15 * 60_000;
const nomorId = () => Math.random().toString(36).slice(2, 8);
function simpanSesi(jid, query, tracks) {
  const now = Date.now();
  for (const [k, v] of SESS) if (now - v.at > TTL) SESS.delete(k);
  while (SESS.size > 200) SESS.delete(SESS.keys().next().value);
  const sid = nomorId(); SESS.set(sid, { jid, query, tracks, at: now }); return sid;
}
function simpanMeta(d) {
  const now = Date.now();
  for (const [k, v] of META) if (now - v.at > 30 * 60_000) META.delete(k);
  while (META.size > 300) META.delete(META.keys().next().value);
  META.set(d.videoId, { at: now, title: d.title, artist: d.artist, durationSec: d.durationSec, image: d.image });
}
const LIRIK_MAX = 5500;

/** Kartu lagu + tombol. t = hasil cari / detail (minimal videoId, title, artist). */
async function kirimKartu(ctx, t) {
  simpanMeta(t);
  const url = `https://music.youtube.com/watch?v=${t.videoId}`;
  const lines = [`🎧 ${t.title}`, row('Pencipta', t.artist || '-'), row('Durasi', t.durationSec ? fmtDur(t.durationSec) : t.duration || '-'), '', '◈ Tekan tombol di bawah'];
  const text = card(T, lines);
  const image = await grabImage(t.image).then((b) => thumbOf(b).then((x) => x || b)).catch(() => null);
  const ok = await sendBelow(ctx.sock, ctx.jid, {
    text, footer: 'Auralys · YouTube Music', quoted: ctx.m, image: image || undefined, flow: true,
    buttons: [btnCmd('🎧 Kirim Audio', `auralysdl ${t.videoId}`), btnCmd('📝 Lirik', `auralyslirik ${t.videoId}`), btnUrl('🔗 Buka di YT Music', url)],
  });
  if (!ok) {
    const p = mainPrefix();
    await ctx.reply(`${text}\n> ${p}auralysdl ${t.videoId}\n> ${p}auralyslirik ${t.videoId}\n> ${url}`);
  }
}

async function kirimAudio(ctx, input) {
  const p = mainPrefix();
  if (!input) return ctx.reply(card(T, ['Tulis judul lagu atau tempel link YouTube Music.', '', '◈ Contoh', `◇ ${p}auralysdl golden brown`, `◇ ${p}auralysdl https://music.youtube.com/watch?v=BTnM71u_v2I`]));
  ctx.react('🕐');
  const d = await detail(input);
  simpanMeta(d);
  const raw = await unduh(d);
  const mime = d.audio.mime || 'audio/mp4';
  await ctx.send(await mp3Message(raw, cleanName(`${d.title}${d.artist ? ` - ${d.artist}` : ''}`), { mime, ext: mime.includes('webm') ? 'webm' : 'm4a' }), { quoted: ctx.m });
  ctx.react('✅');
  await sendButtons(ctx, { text: card(T, [`✅ ${cut(d.title, 50)}`, row('Ukuran', `${(raw.length / 1048576).toFixed(2)} MB`)]), footer: 'Mau lanjut?', buttons: [{ text: '📝 Lirik', id: `cmd:auralyslirik ${d.videoId}` }, { text: '🔎 Cari lagu lain', id: `cmd:auralys ${cut(d.artist || d.title, 30)}` }] }).catch(() => {});
}

async function kirimLirik(ctx, input) {
  const p = mainPrefix();
  if (!input) return ctx.reply(card(T, ['Tulis judul lagu atau tempel link YouTube Music.', '', '◈ Contoh', `◇ ${p}auralyslirik golden brown`]));
  ctx.react('🕐');
  const id = idDari(input);
  let m = id && META.get(id);
  if (!m) { const d = await detail(input); simpanMeta(d); m = META.get(d.videoId); }
  const txt = await lirik(m.title, m.artist, m.durationSec);
  if (!txt) { ctx.react('❌'); throw new FriendlyError(`Lirik "${cut(m.title, 40)}" tidak ditemukan.`); }
  const body = txt.length > LIRIK_MAX ? `${txt.slice(0, LIRIK_MAX).replace(/\n[^\n]*$/, '')}\n…` : txt;
  await ctx.reply(card('LIRIK', [`🎧 ${m.title}`, row('Pencipta', m.artist || '-'), '', ...body.split('\n').map((l) => l.trimEnd())]));
  ctx.react('✅');
}

export default [
  {
    sec: 'Auralys', slow: true, card: false, cooldown: 5, name: 'auralys', alias: ['aur', 'ytm', 'ytmusic', 'auralyscari'],
    desc: 'Cari lagu YouTube Music: 10 pilihan bergambar, lalu tombol Kirim Audio / Lirik', usage: '<judul lagu / link>',
    example: ['.auralys golden brown', '.auralys https://music.youtube.com/watch?v=BTnM71u_v2I'],
    run: safe(async (ctx) => {
      const p = mainPrefix(), input = (ctx.text || '').trim();
      if (!input) return ctx.reply(card(T, ['Ketik judul lagu, muncul 10 pilihan bergambar.', 'Pilih satu, lalu tekan tombol Kirim Audio atau Lirik.', '', '◈ Contoh', `◇ ${p}auralys golden brown`, '', '◈ Pintasan', `◇ ${p}auralysdl <judul> (langsung MP3)`, `◇ ${p}auralyslirik <judul> (lirik)`]));
      if (input.length > 120) throw new FriendlyError('Judulnya kepanjangan, maksimal 120 huruf.');
      ctx.react('🕐');
      const id = idDari(input);
      if (id) { const d = await detail(id); ctx.react('✅'); return kirimKartu(ctx, d); }
      const tracks = await cari(input, 10);
      if (!tracks.length) { ctx.react('❌'); throw new FriendlyError(`Lagu "${cut(input, 40)}" tidak ditemukan. Coba judul / nama artis lain.`); }
      const sid = simpanSesi(ctx.jid, input, tracks);
      const caption = card(T, [`🔎 YouTube Music: ${cut(input, 40)}`, '', ...tracks.map((t, i) => `${i + 1}. ${cut(t.title, 34)}${t.artist ? ` — ${cut(t.artist, 22)}` : ''}`), '', `Pilih lewat tombol, atau ketik ${p}auralyspick <nomor>`]);
      const collage = await searchCollage(tracks).catch(() => null);
      const rows = tracks.map((t, i) => ({ header: '', title: cut(`${i + 1}. ${t.title}`, 24), description: cut([t.artist, t.duration].filter(Boolean).join(' · '), 72), id: `cmd:auralyspick ${sid} ${i + 1}` }));
      await sendImageListCard(ctx, { image: collage, text: caption, title: 'Pilih lagu', rows, buttonTitle: '🎵 Pilih Lagu', footer: 'Tekan tombol, lalu pilih nomor lagunya' });
      ctx.react('✅');
    }),
  },
  {
    sec: 'Auralys', slow: true, cooldown: 3, hide: true, name: 'auralyspick', alias: ['aurpick'],
    desc: 'Pilih lagu dari hasil .auralys (dipakai tombol Pilih Lagu)', usage: '<nomor 1-10>',
    run: safe(async (ctx) => {
      const p = mainPrefix(), a = (ctx.args || []).map(String).filter(Boolean);
      const sid = a.length >= 2 ? a[0] : [...SESS].reverse().find(([, v]) => v.jid === ctx.jid)?.[0], n = parseInt(a.length >= 2 ? a[1] : a[0], 10);
      if (!Number.isInteger(n) || n < 1 || n > 10) return ctx.reply(err(`Tulis nomor lagunya 1-10.\n> Contoh: ${p}auralyspick 3`));
      const s = sid && SESS.get(sid);
      if (!s || s.jid !== ctx.jid || Date.now() - s.at > TTL) throw new FriendlyError(`Daftar lagunya sudah kedaluwarsa. Cari lagi pakai ${p}auralys <judul>.`);
      const t = s.tracks[n - 1];
      if (!t) throw new FriendlyError(`Nomor ${n} tidak ada di daftar (hanya 1-${s.tracks.length}).`);
      await kirimKartu(ctx, t);
    }),
  },
  {
    sec: 'Auralys', slow: true, cooldown: 10, name: 'auralysdl', alias: ['auraudio', 'ytmdl', 'putarytm'],
    desc: 'Langsung kirim MP3 dari YouTube Music (judul / link / id)', usage: '<judul / link>', example: ['.auralysdl golden brown'],
    run: safe(async (ctx) => kirimAudio(ctx, (ctx.text || '').trim())),
  },
  {
    sec: 'Auralys', slow: true, cooldown: 5, name: 'auralyslirik', alias: ['auralirik', 'ytmlirik'],
    desc: 'Lirik lagu lewat YouTube Music (judul / link / id)', usage: '<judul / link>', example: ['.auralyslirik golden brown'],
    run: safe(async (ctx) => kirimLirik(ctx, (ctx.text || '').trim())),
  },
];
