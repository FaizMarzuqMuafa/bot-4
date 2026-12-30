/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .play2 <judul> : cari lagu di Spotify (mesin .spotify, tanpa API key) -> SATU pesan: kolase 10 sampul bernomor + daftar lagu + tombol Pilih Lagu.
// .play2 <judul 1> | <judul 2> | <judul 3> : langsung putar 1-3 lagu (hasil pertama tiap judul) sebagai playlist.
// Lagu yang dipilih / playlist tampil sebagai KARTU RICH scrapbook (foto sampul + lirik), audio lagu penuh disematkan di dalam kartu. Mode musik 'off' (.setmusic mode off) = kartu saja.
// Kartu rich gagal terkirim -> kembali ke cara lama: kartu info + audio MP3. Inti tampilan: Library/Musik/richplay.js.
// Cari lagu + audio MP3 lewat mesin .spotify (token anonim Spotify + sumber MP3 gratis; TANPA API key, TANPA YouTube). Lirik: LRCLIB (berpenanda waktu bila ada). Theresav tidak dipakai lagi di .play2. (.play lama / YouTube tidak diubah.)

// Fitur ini SATU FILE: kode pendukung (dulu lib/play2.js) sudah digabung di bawah.

import { mp3Message } from '../../Library/Audio/mp3.js';
import { card, err, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { sendImageListCard } from '../../Library/Core/listbtn.js';
import { download } from '../../Library/Musik/theresav.js';   // unduh HTTP biasa (sampul)
import { searchSpotify } from '../../Library/Downloader/unduh.js';   // pencarian + sumber MP3 sama dengan .spotify (tanpa API key, tanpa YouTube)
import { lirikUntuk } from './lirik.js';
import S from '../../Library/Core/setting.js';
import { prepareTrack, renderPlayHtml, playMode, playClip, clipBudget, playBg } from '../../Library/Musik/richplay.js';
import { sendRichHtml } from '../../Library/Menu/Rich/richhtml.js';
import { withoutSaluran } from '../../Library/Core/saluran.js';
import config from '../../Library/Core/config.js';
import { sendBigCard } from '../../Library/Menu/Rich/kartu.js';
import crypto from 'crypto';
import { sharp, roundPad } from '../../Library/Media/imgfx.js';

// ─── digabung dari lib/play2.js ───
/* ---------- sesi hasil pencarian (per chat, 15 menit) ---------- */
const SESSIONS = new Map();   // sid -> { jid, tracks, query, at }
const LATEST = new Map();     // jid -> sid terbaru (untuk .play2pick <no> tanpa sid)
const TTL = 15 * 60_000, MAX_SESSIONS = 300;

export function saveSession(jid, query, tracks) {
  const now = Date.now();
  for (const [k, v] of SESSIONS) if (now - v.at > TTL) SESSIONS.delete(k);
  while (SESSIONS.size >= MAX_SESSIONS) SESSIONS.delete(SESSIONS.keys().next().value);
  const sid = Math.random().toString(36).slice(2, 8);
  SESSIONS.set(sid, { jid, query, tracks, at: now });
  LATEST.set(jid, sid);
  return sid;
}
/** sid boleh kosong -> pakai daftar terbaru di chat itu. Return sesi atau null. */
export function getSession(jid, sid) {
  const id = sid || LATEST.get(jid);
  const s = id && SESSIONS.get(id);
  if (!s || s.jid !== jid || Date.now() - s.at > TTL) return null;
  return s;
}
/** Argumen perintah pilih: "<sid> <no>" (dari tombol) atau "<no>" (ketik manual) */
export function parsePick(args = []) {
  const a = args.map(String).filter(Boolean);
  if (a.length >= 2) return { sid: a[0], n: parseInt(a[1], 10) };
  return { sid: '', n: parseInt(a[0], 10) };
}

/* ---------- kolase sampul 5 x 2 (angka digambar sebagai garis, tidak butuh font di server) ---------- */
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function digit(d, x, y, s) {
  const w = 6 * s, h = 10 * s, t = s;
  const R = { a: [t, 0, w - 2 * t, t], b: [w - t, t, t, h / 2 - t], c: [w - t, h / 2, t, h / 2 - t], d: [t, h - t, w - 2 * t, t], e: [0, h / 2, t, h / 2 - t], f: [0, t, t, h / 2 - t], g: [t, h / 2 - t / 2, w - 2 * t, t] };
  return [...SEG[d]].map((k) => `<rect x="${x + R[k][0]}" y="${y + R[k][1]}" width="${R[k][2]}" height="${R[k][3]}" fill="#fff"/>`).join('');
}
function badge(n, cx, cy) {
  const ds = String(n).split(''), s = ds.length > 1 ? 3 : 4;   // angka 2 digit (10) dikecilkan supaya muat di lingkaran
  let x = cx - (ds.length * 6 * s + (ds.length - 1) * s) / 2;
  const y = cy - (10 * s) / 2;
  let out = `<circle cx="${cx}" cy="${cy}" r="31" fill="#1DB954" stroke="#0b0b0b" stroke-width="3"/>`;
  for (const d of ds) { out += digit(d, x, y, s); x += 7 * s; }
  return out;
}

/** covers: Buffer|null[] (null = kotak abu-abu). Return JPEG, atau null kalau sharp tidak ada. */
export async function makeCollage(covers, { cell = 220, cols = 5, gap = 12, pad = 14, radius = 22 } = {}) {
  if (!sharp) return null;
  const n = covers.length, rows = Math.ceil(n / cols);
  const W = pad * 2 + cols * cell + (cols - 1) * gap, H = pad * 2 + rows * cell + (rows - 1) * gap;
  const mask = Buffer.from(`<svg width="${cell}" height="${cell}"><rect width="${cell}" height="${cell}" rx="${radius}" ry="${radius}" fill="#fff"/></svg>`);
  const comps = []; let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">`;
  for (let i = 0; i < n; i++) {
    const x = pad + (i % cols) * (cell + gap), y = pad + Math.floor(i / cols) * (cell + gap);
    let tile = null;
    if (covers[i]) tile = await sharp(covers[i]).resize(cell, cell, { fit: 'cover' }).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer().catch(() => null);
    if (tile) comps.push({ input: tile, left: x, top: y });
    else svg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="${radius}" ry="${radius}" fill="#2a2a2a"/>`;
    svg += badge(i + 1, x + 40, y + 40);
  }
  svg += '</svg>';
  comps.push({ input: Buffer.from(svg), left: 0, top: 0 });
  return sharp({ create: { width: W, height: H, channels: 3, background: '#121212' } }).composite(comps).jpeg({ quality: 82 }).toBuffer();
}

const grabImage = async (url, cap = 3 * 1024 * 1024) => {
  if (!url) return null;
  const d = await download(url, cap).catch(() => null);
  return d?.buffer && String(d.mime).startsWith('image/') ? d.buffer : null;
};

/** Kolase hasil pencarian + padding & sudut membulat gaya Mora. null bila tidak bisa dibuat. */
export async function searchCollage(tracks) {
  if (!sharp) return null;
  const covers = await Promise.all(tracks.slice(0, 10).map((t) => grabImage(t.image)));
  if (!covers.some(Boolean)) return null;
  const raw = await makeCollage(covers);
  return raw ? roundPad(raw, { width: 1280 }) : null;
}

/* ---------- kartu hasil (pesan 1) ---------- */
export const cut = (s, n) => { const t = String(s ?? ''); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
export const cleanName = (s) => String(s || 'lagu').replace(/[\\/:*?"<>|]/g, '_').slice(0, 100);
const LYRICS_MAX = 6000;

/** Teks kartu: tiap baris diberi awalan ">" lewat card(); lirik dipotong bila sangat panjang. */
export function resultLines(track, meta, lyrics, row) {
  const lines = [
    `🎧 ${meta.title || track.title}`,
    row('Pencipta', meta.artist || track.artist || '-'),
    ...(meta.album ? [row('Album', meta.album)] : []),
    row('Durasi', meta.duration || track.duration || '-'),
    ...(track.url ? [row('Sumber', track.url)] : []),
  ];
  if (lyrics) {
    const body = lyrics.length > LYRICS_MAX ? `${lyrics.slice(0, LYRICS_MAX).replace(/\n[^\n]*$/, '')}\n…` : lyrics;
    lines.push('', '◈ Lirik', '', ...body.split('\n').map((l) => l.trimEnd()));
  } else lines.push('', '◈ Lirik', 'Lirik tidak tersedia untuk lagu ini.');
  return lines;
}

/** Thumbnail kecil (jpeg) dengan padding + sudut membulat untuk pratinjau kartu */
export async function thumbOf(cover) {
  if (!cover || !sharp) return cover || null;
  try {
    const sq = await sharp(cover).rotate().resize(300, 300, { fit: 'cover' }).jpeg({ quality: 80 }).toBuffer();
    return await roundPad(sq, { width: 300, side: 0.05, vertical: 0.05, radius: 36 });
  } catch { return null; }
}

/** Canvas lebar 1200x630: latar sampul diburamkan + sampul utuh di tengah. */
export async function canvasLagu(cover) {
  const latar = await sharp(cover).resize(1200, 630, { fit: 'cover' }).blur(28).modulate({ brightness: 0.55 }).toBuffer();
  const depan = await sharp(cover).resize(540, 540, { fit: 'cover' }).png().toBuffer();
  return sharp(latar).composite([{ input: depan, left: 330, top: 45 }]).jpeg({ quality: 88 }).toBuffer();
}

/** Kirim kartu: extendedTextMessage dengan data pratinjau (cara yang sama dengan kartu proses Mora) -> teks tanpa batas 1024 seperti caption gambar. */
export async function sendResultCard(ctx, { text, title, description, url, thumb, cover }) {
  const { sock, jid, m } = ctx;
  if (cover && url && sharp) {
    try {
      await sendBigCard(ctx, { image: await canvasLagu(cover), title: cut(title, 80), description: cut(description, 80), url, text });
      return;
    } catch (e) { console.log('[MUSIK] kartu foto besar gagal, pakai kartu kecil:', e?.message || e); }
  }
  try {
    if (typeof sock.relayMessage !== 'function') throw new Error('relayMessage tidak ada');
    let B = null; try { B = await import('../../Library/Core/wa.js'); } catch { /* id dibuat sendiri di bawah */ }
    const quoted = m?.key && m.message ? { key: m.key, message: m.message } : undefined;
    const msg = {
      extendedTextMessage: {
        text: `${url}\n\n${text}`, matchedText: url, title: cut(title, 80), description: cut(description, 80), previewType: 0,
        ...(Buffer.isBuffer(thumb) ? { jpegThumbnail: thumb } : {}),
        inviteLinkGroupTypeV2: 0,
        ...(quoted ? { contextInfo: { stanzaId: quoted.key.id, participant: quoted.key.participant || quoted.key.remoteJid, quotedMessage: quoted.message } } : {}),
      },
    };
    const id = B?.generateMessageIDV2?.(sock.user?.id) || B?.generateMessageID?.() || `3EB0${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
    await sock.relayMessage(jid, msg, { messageId: id });
  } catch (e) {
    console.log('[PLAY2] kartu pratinjau gagal, kirim teks biasa:', e?.message || e);
    await ctx.reply(`${url}\n\n${text}`);
  }
}

export { grabImage };

/* ---------- kartu rich (1-3 lagu) ---------- */
const fmtSec = (n) => `${Math.floor((n || 0) / 60)}:${String(Math.round((n || 0) % 60)).padStart(2, '0')}`;

/** Cara lama (cadangan bila kartu rich gagal): kartu info + audio MP3 */
async function sendOld(ctx, g) {
  const meta = { title: g.title, artist: g.artist, album: g.album, duration: g.full ? fmtSec(g.full) : '' };
  const text = card('LUCIUS MUSIC', resultLines({ title: g.title, artist: g.artist, duration: meta.duration, url: g.url }, meta, g.lines.map((l) => l[1]).join('\n'), row));
  await sendResultCard(ctx, { text, title: g.title, description: g.artist, url: g.url, thumb: await thumbOf(g.cover), cover: g.cover });
  await ctx.send(await mp3Message(g.raw, cleanName(g.title)), { quoted: ctx.m });
}

/**
 * Kirim 1-3 lagu sebagai SATU kartu rich scrapbook. Mode audio = mode menu rich:
 *   audio disematkan di kartu (mode vn menu rich tidak berlaku di sini) | off: kartu saja.
 */
export async function playRich(ctx, tracks) {
  // Bawaan: kartu RICH. Kalau kartu tidak muncul di WhatsApp, set play2Rich: false (kartu info + MP3 biasa).
  if (!S.bool('layanan.downloader.play2Rich', true)) return playPlain(ctx, tracks);
  return playCard(ctx, tracks);
}

const withTimeout = (promise, ms) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('waktu habis')), ms);
  promise.then(resolve, reject).finally(() => clearTimeout(t));
});

/** Satu per satu: lagu yang sudah jadi langsung terkirim, yang gagal tidak menahan yang lain. */
async function playPlain(ctx, tracks) {
  const failed = [];
  for (const t of tracks) {
    try { await sendOld(ctx, await withTimeout(prepareTrack(t, { embed: false }), 300_000)); }
    catch (e) { console.log('[PLAY2]', t.title, e?.message || e); failed.push(`${cut(t.title, 30)}: ${cut(e?.message || 'gagal', 100)}`); }
  }
  if (failed.length === tracks.length) throw new FriendlyError(`Play2 gagal.\n> ${failed.join('\n> ')}`);
  if (failed.length) await ctx.reply(card('LUCIUS MUSIC', ['Lagu yang gagal:', ...failed]));
}

async function playCard(ctx, tracks) {
  // Audio 1-3 lagu SELALU disatukan di kartu rich (lagu penuh, bitrate rendah). Mode 'off' = kartu saja tanpa audio.
  const mode = playMode() === 'off' ? 'off' : 'embed', clip = playClip(tracks.length), kb = clipBudget(tracks.length);
  const got = await Promise.allSettled(tracks.map((t) => prepareTrack(t, { embed: mode === 'embed', kb, clip })));
  const good = got.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  if (!good.length) {
    const why = got.find((r) => r.status === 'rejected')?.reason;
    if (why instanceof FriendlyError) throw why;
    console.log('[PLAY2] rich gagal:', why?.stack || why);
    throw new FriendlyError(`Play2 gagal: ${String(why?.message || 'tidak diketahui').slice(0, 120)}`);
  }
  const failed = got.length - good.length;
  try {
    const html = renderPlayHtml({ tracks: good, theme: config.menu?.rich?.theme, bg: await playBg() });   // latar gambar Mora seperti menu rich
    console.log(`[PLAY2] kartu rich ${Math.round(html.length / 1024)} KB (${good.length} lagu, mode ${mode})`);
    const fallback = good.map((g) => `🎵 ${g.title}${g.artist ? ` — ${g.artist}` : ''}${g.url ? `\n${g.url}` : ''}`).join('\n');
    await withoutSaluran(() => sendRichHtml(ctx.sock, ctx.jid, html, { type: 'foa', fallback }));
  } catch (e) {
    console.log('[PLAY2] kartu rich gagal, kirim cara lama:', e?.message || e);
    for (const g of good) await sendOld(ctx, g);
    return;
  }
  // lagu penuh kualitas asli selalu dikirim terpisah (tetap bisa diputar walau kartunya tidak tampil)
  for (const g of good) {
    if (mode === 'embed') await ctx.send(await mp3Message(g.raw, cleanName(g.title)), { quoted: ctx.m });
  }
  if (failed) await ctx.reply(card('LUCIUS MUSIC', [`${failed} lagu gagal diambil, sisanya sudah diputar.`]));
}

// ─── command ───
export default [
  {
    sec: 'Putar & Download', slow: true, card: false, cooldown: 5, name: 'play2', alias: ['putar2'],
    desc: 'Cari lagu Spotify (10 pilihan bergambar) atau putar 1-3 lagu langsung dengan tanda |. Tiap lagu tampil di kartu rich + link sumber Spotify', usage: '<judul lagu> | <judul 2> | <judul 3>',
    example: ['.play2 dinda', '.play2 sedia aku sebelum hujan | perfect | senja'],
    run: safe(async (ctx) => {
      const p = mainPrefix();
      const input = (ctx.text || '').trim();
      if (!input) return ctx.reply(card('LUCIUS MUSIC', ['Ketik judul lagu, nanti muncul 10 pilihan bergambar.', 'Atau putar 1-3 lagu langsung (pisahkan dengan |).', '', '◈ Contoh', `◇ ${p}play2 Dinda`, `◇ ${p}play2 sedia aku sebelum hujan | perfect | senja`]));
      // ~3 <kata kunci> (dipakai Mora): putar 1-3 hasil teratas satu pencarian sebagai playlist
      const top = input.match(/^~\s*([1-3])?\s*([\s\S]+)$/);
      if (top) {
        const q = top[2].trim().slice(0, 100), n = Number(top[1]) || 3;
        const list = (await searchSpotify(q)).slice(0, n);
        if (!list.length) throw new FriendlyError(`Lagu "${cut(q, 40)}" tidak ditemukan. Coba judul / nama artis lain.`);
        return playRich(ctx, list);
      }
      const titles = input.split('|').map((x) => x.trim()).filter(Boolean);
      if (!titles.length) throw new FriendlyError(`Tulis judul lagunya. Contoh: ${p}play2 perfect | senja`);
      if (titles.length > 3) throw new FriendlyError(`Maksimal 3 lagu sekali putar, pisahkan dengan |.\n> Contoh: ${p}play2 sedia aku sebelum hujan | perfect | senja`);
      if (titles.some((x) => x.length > 100)) throw new FriendlyError('Judulnya kepanjangan, maksimal 100 huruf.');
      // pakai tanda | (1-3 lagu) -> langsung putar hasil pertama tiap judul sebagai playlist
      if (titles.length > 1 || input.includes('|')) {
        const found = await Promise.allSettled(titles.map(async (q) => (await searchSpotify(q))[0] || null));
        const tracks = [], miss = [];
        found.forEach((r, i) => { const t = r.status === 'fulfilled' ? r.value : null; if (t) tracks.push(t); else miss.push(titles[i]); });
        if (!tracks.length) {
          const why = found.find((r) => r.status === 'rejected')?.reason;
          if (why instanceof FriendlyError) throw why;
          throw new FriendlyError(`Lagu tidak ditemukan: ${miss.map((x) => cut(x, 30)).join(', ')}. Coba judul / nama artis lain.`);
        }
        await playRich(ctx, tracks);
        if (miss.length) await ctx.reply(card('LUCIUS MUSIC', [`Tidak ditemukan: ${miss.map((x) => cut(x, 30)).join(', ')}`]));
        return;
      }
      let tracks;
      try { tracks = await searchSpotify(input); } catch (e) {
        if (e instanceof FriendlyError) throw e;
        console.log('[PLAY2] cari gagal:', e?.stack || e);
        throw new FriendlyError(`Pencarian gagal: ${String(e?.message || 'tidak diketahui').slice(0, 120)}`);
      }
      if (!tracks.length) throw new FriendlyError(`Lagu "${cut(input, 40)}" tidak ditemukan. Coba judul / nama artis lain.`);

      const sid = saveSession(ctx.jid, input, tracks);
      const caption = card('LUCIUS MUSIC', [
        `🔎 Hasil Spotify: ${cut(input, 40)}`, '',
        ...tracks.map((t, i) => `${i + 1}. ${cut(t.title, 34)}${t.artist ? ` — ${cut(t.artist, 22)}` : ''}`),
        '', `Pilih lewat tombol di bawah, atau ketik ${p}play2pick <nomor>`,
      ]);
      const collage = await searchCollage(tracks).catch((e) => { console.log('[PLAY2] kolase gagal:', e?.message || e); return null; });
      const rows = tracks.map((t, i) => ({
        header: '', title: cut(`${i + 1}. ${t.title}`, 24), description: cut([t.artist, t.duration].filter(Boolean).join(' · '), 72), id: `cmd:play2pick ${sid} ${i + 1}`,
      }));
      // SATU pesan: kolase sampul bernomor di atas + daftar lagu + tombol "Pilih Lagu"
      await sendImageListCard(ctx, { image: collage, text: caption, title: 'Pilih lagu', rows, buttonTitle: '🎵 Pilih Lagu', footer: 'Tekan tombol, lalu pilih nomor lagunya' });
    }),
  },
  {
    slow: true, cooldown: 3, hide: true, name: 'play2pick', alias: ['pilihlagu2'],
    desc: 'Pilih lagu dari hasil .play2 (dipakai tombol Pilih Lagu)', usage: '<nomor 1-10>',
    run: safe(async (ctx) => {
      const p = mainPrefix();
      const { sid, n } = parsePick(ctx.args);
      if (!Number.isInteger(n) || n < 1 || n > 10) return ctx.reply(err(`Tulis nomor lagunya 1-10.\n> Contoh: ${p}play2pick 3`));
      const s = getSession(ctx.jid, sid);
      if (!s) throw new FriendlyError(`Daftar lagunya sudah kedaluwarsa. Cari lagi pakai ${p}play2 <judul>.`);
      const track = s.tracks[n - 1];
      if (!track) throw new FriendlyError(`Nomor ${n} tidak ada di daftar (hanya 1-${s.tracks.length}).`);
      try {
        await playRich(ctx, [track]);
      } catch (e) {
        if (e instanceof FriendlyError) throw e;
        console.log('[PLAY2]', e?.stack || e);
        throw new FriendlyError(`Play2 gagal: ${String(e?.message || 'tidak diketahui').slice(0, 120)}`);
      }
    }),
  },
];
