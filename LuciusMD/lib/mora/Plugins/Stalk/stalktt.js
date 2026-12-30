/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .stalktt <username / link> : profil TikTok lengkap (foto, bio, statistik, info akun) + TOMBOL: Video Terbaru · Salin Username · Buka Profil.
// .stalkttvid <username> : daftar video terbaru (pilih lewat tombol -> diunduh lewat .tt).
// Tanpa API key. Inti: Library/Stalk/ttstalk.js.
import { card, err, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { sendBelow, sendListCard, btnCmd, btnCopy, btnUrl } from '../../Library/Core/listbtn.js';
import { tiktok } from '../../Library/Stalk/ttstalk.js';
import { Blocked } from '../../Library/Stalk/stalkutil.js';
import { cleanUser } from './stalk.js';
import { safeFetch } from '../../Library/Core/Jaringan/safefetch.js';
const cut = (t, n) => { const v = String(t ?? ''); return v.length > n ? `${v.slice(0, n - 1)}…` : v; };
const grabImage = async (url) => { try { const r = await safeFetch(url, { timeout: 15000, maxBytes: 6 * 1024 * 1024 }); return r.status >= 200 && r.status < 300 ? r.buffer : null; } catch { return null; } };

const T = 'TIKTOK STALK';
const CAP = 1000;
const nf = (n) => (n == null ? '-' : n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : String(n)).replace('.0', '');
const full = (n) => (n == null ? '-' : Number(n).toLocaleString('id-ID'));
const tgl = (s) => (s ? new Date(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }) : '-');
const yn = (b) => (b ? 'Ya' : 'Tidak');
const CACHE = new Map();   // username -> { at, data } (10 menit) supaya tombol "Video Terbaru" tidak mengambil ulang

async function ambil(uname) {
  const k = uname.toLowerCase(), c = CACHE.get(k);
  if (c && Date.now() - c.at < 10 * 60_000) return c.data;
  let data;
  try { data = await tiktok({ username: uname }); } catch (e) {
    if (e instanceof FriendlyError) throw e;
    console.log('[STALKTT]', e?.message || e);
    throw new FriendlyError(e instanceof Blocked ? 'TikTok sedang menolak permintaan dari server ini. Coba lagi beberapa menit lagi.' : `Gagal mengambil data: ${String(e?.message || 'tidak diketahui').slice(0, 100)}`);
  }
  while (CACHE.size > 100) CACHE.delete(CACHE.keys().next().value);
  CACHE.set(k, { at: Date.now(), data });
  return data;
}
const parse = (t) => { const u = cleanUser(t, ['tiktok.com', 'vt.tiktok.com']); return u && /^[\w.]{1,60}$/.test(u) ? u : ''; };

function profilLines(d) {
  const L = [`🎵 ${d.nickname || d.uniqueId}${d.verified ? ' ✔' : ''}`, row('Username', `@${d.uniqueId}`), '',
    row('Followers', `${nf(d.followerCount)} (${full(d.followerCount)})`), row('Following', full(d.followingCount)), row('Total like', `${nf(d.heartCount)} (${full(d.heartCount)})`), row('Video', full(d.videoCount))];
  if (d.friendCount != null) L.push(row('Teman', full(d.friendCount)));
  L.push('', row('Terverifikasi', yn(d.verified)), row('Akun privat', yn(d.privateAccount)));
  if (d.region) L.push(row('Wilayah', d.region));
  if (d.language) L.push(row('Bahasa', d.language));
  L.push(row('Dibuat', tgl(d.createdIso)));
  if (d.usernameChangedAt) L.push(row('Ganti username', tgl(d.usernameChangedAt)));
  if (d.isLive) L.push(row('Status', '🔴 Sedang live'));
  if (d.category) L.push(row('Kategori', d.category));
  if (d.isSeller) L.push(row('TikTok Shop', 'Penjual'));
  if (d.bioLink) L.push(row('Link bio', cut(d.bioLink, 70)));
  if (d.signature) L.push('', '◈ Bio', `⤷ ${cut(d.signature, 300)}`);
  L.push('', row('Profil', `https://tiktok.com/@${d.uniqueId}`));
  return L;
}
function muat(lines) {   // potong di batas baris supaya caption tidak lewat batas WhatsApp
  if (card(T, lines).length <= CAP) return card(T, lines);
  const out = [];
  for (const l of lines) { out.push(l); if (card(T, [...out, '…']).length > CAP) { out.pop(); break; } }
  return card(T, [...out, '…']);
}

export default [
  {
    sec: 'Media Sosial', slow: true, cooldown: 8, name: 'stalktt', alias: ['ttstalk', 'tiktokstalk'],
    desc: 'Stalk profil TikTok lengkap: foto, bio, statistik, info akun, tombol video terbaru', usage: '<username / link profil>', example: ['.stalktt username', '.stalktt https://tiktok.com/@username'],
    run: safe(async (ctx) => {
      const p = mainPrefix(), u = (ctx.text || '').trim() ? parse(ctx.text) : '';
      if (!u) return ctx.reply(err(`Tulis username TikTok-nya.\n> Contoh: ${p}stalktt username`));
      ctx.react('🕐');
      const d = await ambil(u);
      const text = muat(profilLines(d));
      const image = await grabImage(d.avatarLarger, 6 * 1048576).catch(() => null);
      const buttons = [...(d.videos.length ? [btnCmd(`🎬 Video Terbaru (${d.videos.length})`, `stalkttvid ${d.uniqueId}`)] : []), btnCopy('📋 Salin Username', `@${d.uniqueId}`), btnUrl('🔗 Buka Profil', `https://www.tiktok.com/@${d.uniqueId}`)];
      const ok = await sendBelow(ctx.sock, ctx.jid, { text, footer: 'TikTok Stalk · Lucius', quoted: ctx.m, image: image || undefined, buttons, flow: true });
      if (!ok) { if (image) await ctx.sendImage(image, text).catch(() => ctx.reply(text)); else await ctx.reply(text); }
      ctx.react('✅');
    }),
  },
  {
    sec: 'Media Sosial', slow: true, cooldown: 6, name: 'stalkttvid', alias: ['ttvideos', 'ttterbaru'],
    desc: 'Daftar video terbaru akun TikTok (pilih lewat tombol untuk mengunduh)', usage: '<username>', example: ['.stalkttvid username'],
    run: safe(async (ctx) => {
      const p = mainPrefix(), u = (ctx.text || '').trim() ? parse(ctx.text) : '';
      if (!u) return ctx.reply(err(`Tulis username TikTok-nya.\n> Contoh: ${p}stalkttvid username`));
      ctx.react('🕐');
      const d = await ambil(u);
      if (!d.videos.length) { ctx.react('❌'); throw new FriendlyError(`Video @${d.uniqueId} tidak bisa dibaca (akun privat, kosong, atau TikTok menyembunyikan daftar video dari server ini).`); }
      const vids = d.videos.slice(0, 10);
      const text = card('VIDEO TIKTOK', [`🎵 @${d.uniqueId}`, '', ...vids.flatMap((v, i) => [`${i + 1}. ${cut(v.desc || '(tanpa deskripsi)', 46)}${v.pinned ? ' 📌' : ''}`, `   ▶ ${nf(v.plays)} · ❤ ${nf(v.likes)} · 💬 ${nf(v.comments)}`]), '', `Pilih video lewat tombol untuk mengunduh`]);
      const rows = vids.map((v, i) => ({ header: '', title: cut(`${i + 1}. ${v.desc || 'Video'}`, 24), description: cut(`▶ ${nf(v.plays)} · ❤ ${nf(v.likes)} · ${v.durasi ? `${v.durasi}d` : v.foto ? 'foto' : ''}`, 72), id: `cmd:tt ${v.url}` }));
      await sendListCard(ctx, { title: 'Video terbaru', text, rows, buttonTitle: '🎬 Pilih Video', footer: 'Video dikirim lewat .tt' });
      ctx.react('✅');
    }),
  },
];
