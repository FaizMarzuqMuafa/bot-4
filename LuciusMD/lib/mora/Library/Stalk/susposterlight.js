/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Renderer poster .stalksus — tema "Editorial" terang: judul besar, garis tegas, tanpa kartu
// bulat/bayangan, tanpa avatar (foto profil tidak dikirim server game). SATU desain ini dipakai
// untuk KEDUA sumber data (lihat Plugins/Stalk/stalksus.js):
//   - source 'game' (protokol TCP langsung): rank, musim, skin, peran, match, affinitas.
//   - source 'web'  (endpoint web top-up, fallback kalau 'game' gagal): trofi, gender, status
//     akun (ban/blacklist/whitelist/dewasa/webpay), limit pembelian.
// Blok yang datanya tidak ada untuk source yang sedang dipakai otomatis disembunyikan — tidak ada
// field yang dikarang.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const FONT_DIRS = [path.resolve(DIR, '../../Assets/Fonts'), '/usr/share/fonts/truetype/google-fonts', '/usr/share/fonts/truetype/poppins'];
const W = 1000, M = 60;
const FAM = { Reg: 'SusEReg', Med: 'SusEMed', Bold: 'SusEBold', Title: 'SusETitle' };
let fontOk = false;
function daftarFont() {
  if (fontOk) return; fontOk = true;
  const coba = [
    ['Poppins-Regular.ttf', FAM.Reg], ['Poppins-Medium.ttf', FAM.Med], ['Poppins-Bold.ttf', FAM.Bold],
    ['BigShouldersDisplay-Bold.ttf', FAM.Title], ['BigShoulders-Bold.ttf', FAM.Title], ['Poppins-Bold.ttf', FAM.Title],
  ];
  for (const [file, nama] of coba) {
    for (const d of FONT_DIRS) {
      const f = path.join(d, file);
      if (fs.existsSync(f)) { try { GlobalFonts.registerFromPath(f, nama); } catch { /* font sistem */ } break; }
    }
  }
}
const F = (size, w = 'Reg') => `${size}px ${FAM[w]}, "Noto Sans CJK SC", "DejaVu Sans", sans-serif`;
const C = { bg: '#ffffff', ink: '#14161f', sub: '#96999f', line1: '#14161f', line2: '#e1e1e6', win: '#1e8c50', lose: '#c33c3c', accentTop: '#b4820f' };

function T(ctx, text, x, y, { size = 20, w = 'Reg', color = C.ink, align = 'left' } = {}) {
  ctx.save(); ctx.font = F(size, w); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(text ?? '', x, y); ctx.restore();
}
function fitText(ctx, text, maxW, size, w = 'Title', min = 20) {
  let s = size; ctx.font = F(s, w);
  let t = String(text ?? '');
  while (s > min && ctx.measureText(t).width > maxW) { s -= 1; ctx.font = F(s, w); }
  while (t.length > 1 && ctx.measureText(t).width > maxW) t = t.slice(0, -1);
  return { text: t.length < String(text ?? '').length ? `${t.slice(0, -1)}…` : t, size: s };
}
function hline(ctx, x0, x1, y, weight = 1, color = C.line2) { ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = weight; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.restore(); }
const wibStr = (iso) => { const d = iso ? new Date(iso) : new Date(); return `${new Date(d.getTime() + 7 * 3600e3).toISOString().replace('T', ' ').slice(0, 16)} WIB`; };
const ada = (v) => v !== null && v !== undefined && v !== '';
const yn = (v, ya, tidak) => (v === null || v === undefined ? '-' : v ? ya : tidak);

/**
 * data: hasil normalizeStalkModel() di Plugins/Stalk/stalksus.js (sumber 'game' atau 'web').
 * Kembali { buffer, width, height }.
 */
export function renderSusLightPoster(data, opt = {}) {
  daftarFont();
  const wm = opt.watermark === undefined ? 'ZammsDev · MoraMD' : opt.watermark;
  const name = data.name || 'Tanpa nama';
  const rankNow = data.rankNow?.name ?? null;
  const rankTop = data.rankTop?.name ?? null;
  const musim = data.rankNow?.season ? `Musim ${data.rankNow.season}` : null;
  const skinTotal = ada(data.skin?.total) ? data.skin.total : null;
  const roleCount = ada(data.roles?.count) ? data.roles.count : null;
  const matches = data.matches || [];
  const pasangan = data.partnerName || null;
  const limits = data.buyLimits || [];
  const punyaRank = data.source === 'game';
  const punyaWeb = data.source === 'web';

  const ringkasBagian = [musim, ada(data.popularity) ? `Popularitas ${Number(data.popularity).toLocaleString('id-ID')}` : null, ada(data.fans) ? `Fans ${Number(data.fans).toLocaleString('id-ID')}` : null, ada(data.trophies) ? `Trofi ${Number(data.trophies).toLocaleString('id-ID')}` : null, data.gender ? `Gender ${data.gender}` : null].filter(Boolean);
  const ringkas = ringkasBagian.join(' · ');

  const sections = []; // tiap item: { h, draw(ctx, y) }
  const pushLine = (h, draw) => sections.push({ h, draw });

  // judul + space id
  const mctx = createCanvas(10, 10).getContext('2d');
  const titleFit = fitText(mctx, name, W - M * 2, 46, 'Title', 24);
  const titleH = titleFit.size * 0.9 + 40 + 12 + 20 + 24;
  pushLine(titleH, (ctx, y0) => {
    ctx.font = F(titleFit.size, 'Title'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(titleFit.text, M, y0 + titleFit.size * 0.72);
    T(ctx, `SPACE ID ${data.spaceId ?? '-'}`, M, y0 + titleFit.size * 0.9 + 40, { size: 16, w: 'Med', color: C.sub });
    hline(ctx, M, W - M, y0 + titleFit.size * 0.9 + 60, 3, C.line1);
  });

  // rank sekarang / tertinggi (hanya source game)
  if (punyaRank) {
    pushLine(136, (ctx, y0) => {
      T(ctx, 'RANK SEKARANG', M, y0, { size: 13, w: 'Reg', color: C.sub });
      ctx.font = F(32, 'Title'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.fillText(rankNow ?? '-', M, y0 + 42);
      T(ctx, 'RANK TERTINGGI', W / 2 + 30, y0, { size: 13, w: 'Reg', color: C.sub });
      ctx.font = F(32, 'Title'); ctx.fillStyle = C.accentTop; ctx.fillText(rankTop ?? '-', W / 2 + 30, y0 + 42);
      if (ringkas) T(ctx, ringkas, M, y0 + 78, { size: 14, w: 'Reg', color: C.sub });
      hline(ctx, M, W - M, y0 + 100, 1, C.line2);
    });
  } else if (ringkas) {
    pushLine(56, (ctx, y0) => { T(ctx, ringkas, M, y0, { size: 15, w: 'Med' }); hline(ctx, M, W - M, y0 + 22, 1, C.line2); });
  }

  // koleksi + bio (hanya source game)
  if (punyaRank) {
    const bio = data.bio ? `"${String(data.bio).slice(0, 90)}${data.bio.length > 90 ? '…' : ''}"` : null;
    pushLine(bio ? 96 : 60, (ctx, y0) => {
      T(ctx, `KOLEKSI — ${ada(skinTotal) ? `${skinTotal} SKIN` : 'TOTAL SKIN TIDAK TERBACA'}${ada(roleCount) ? ` · ${roleCount} PERAN TERBUKA` : ''}`, M, y0, { size: 18, w: 'Med' });
      if (bio) T(ctx, bio, M, y0 + 24, { size: 14, w: 'Reg', color: C.sub });
      hline(ctx, M, W - M, y0 + (bio ? 36 : 22), 1, C.line2);
    });
  }

  // status akun (hanya source web)
  if (punyaWeb) {
    pushLine(132, (ctx, y0) => {
      T(ctx, 'STATUS AKUN', M, y0, { size: 18, w: 'Med' });
      const baris = [
        ['Ban', yn(data.webStatus?.ban, 'YA (banned)', 'tidak')],
        ['Blacklist', yn(data.webStatus?.blacklist, 'masuk blacklist', 'bersih')],
        ['Whitelist', yn(data.webStatus?.whitelist, 'terdaftar', 'tidak')],
        ['Web pay', yn(data.webStatus?.webPayDisabled === null || data.webStatus?.webPayDisabled === undefined ? null : !data.webStatus.webPayDisabled, 'aktif', 'dimatikan')],
      ];
      baris.forEach(([l, v], i) => {
        const col = i % 2, rowy = y0 + 32 + Math.floor(i / 2) * 26;
        T(ctx, `${l}: `, M + col * 300, rowy, { size: 14, w: 'Reg', color: C.sub });
        ctx.font = F(14, 'Med'); const wdt = ctx.measureText(`${l}: `).width;
        T(ctx, v, M + col * 300 + wdt, rowy, { size: 14, w: 'Med' });
      });
      hline(ctx, M, W - M, y0 + 110, 1, C.line2);
    });
  }

  // match (hanya source game)
  if (punyaRank) {
    const rows = matches.length ? matches : [null];
    const rowH = 42;
    const h = 40 + rows.length * rowH - (matches.length ? 20 : 12) + 30;
    pushLine(h, (ctx, y0) => {
      T(ctx, `${matches.length || 0} PERTANDINGAN TERAKHIR`, M, y0, { size: 18, w: 'Med' });
      if (!matches.length) {
        T(ctx, 'Belum ada data pertandingan dari protokol.', M, y0 + 40, { size: 15, w: 'Reg', color: C.sub });
      } else {
        matches.forEach((mm, i) => {
          const ry = y0 + 40 + i * rowH;
          T(ctx, mm.roomName || '-', M, ry, { size: 17, w: 'Reg' });
          T(ctx, `${mm.scoreA ?? '-'} , ${mm.scoreB ?? '-'}`, M + 420, ry, { size: 15, w: 'Reg', color: C.sub });
          T(ctx, ada(mm.resultCode) ? `kode ${mm.resultCode}` : '-', W - M, ry, { size: 15, w: 'Med', color: C.ink, align: 'right' });
        });
      }
      hline(ctx, M, W - M, y0 + 40 + rows.length * rowH - (matches.length ? 20 : 12), 2, C.line1);
    });
  }

  // affinitas (hanya source game)
  if (punyaRank) {
    pushLine(108, (ctx, y0) => {
      T(ctx, 'AFFINITAS', M, y0 + 10, { size: 18, w: 'Med' });
      T(ctx, `Pasangan: ${pasangan || 'kosong'}`, M, y0 + 42, { size: 15, w: 'Reg', color: C.sub });
      T(ctx, 'Partner / Saudara / Sahabat: belum ada data dari protokol', M, y0 + 66, { size: 13, w: 'Reg', color: C.sub });
    });
  }

  // limit pembelian (hanya source web)
  if (punyaWeb) {
    const rows = limits.length ? limits.slice(0, 8) : [null];
    const rowH = 34;
    const h = 40 + rows.length * rowH + (limits.length > 8 ? 26 : 0) + 10;
    pushLine(h, (ctx, y0) => {
      T(ctx, `LIMIT PEMBELIAN${limits.length ? ` (${limits.length})` : ''}`, M, y0, { size: 18, w: 'Med' });
      if (!limits.length) {
        T(ctx, 'Tidak ada catatan limit pembelian.', M, y0 + 32, { size: 14, w: 'Reg', color: C.sub });
      } else {
        rows.forEach((l, i) => {
          const ry = y0 + 32 + i * rowH;
          const hitung = [l.current != null ? `${l.current}${l.max ? `/${l.max}` : ''}` : null, l.daily != null ? `harian ${l.daily}${l.dailyMax ? `/${l.dailyMax}` : ''}` : null].filter(Boolean).join(' · ');
          T(ctx, `#${l.buyId ?? '-'}`, M, ry, { size: 14, w: 'Reg' });
          T(ctx, `${hitung || '-'}${l.blocked ? ' · diblokir' : ''}${l.muxMaxed ? ' · maks' : ''}`, W - M, ry, { size: 13, w: 'Reg', color: C.sub, align: 'right' });
        });
        if (limits.length > 8) T(ctx, `… +${limits.length - 8} produk lain`, M, y0 + 32 + rows.length * rowH, { size: 13, w: 'Reg', color: C.sub });
      }
    });
  }

  // footer
  pushLine(40, (ctx, y0) => {
    const label = punyaRank ? 'Super Sus (protokol game)' : 'Super Sus (endpoint web)';
    T(ctx, `${label} · dicek ${wibStr(data.checkedAt)}`, M, y0 + 20, { size: 13, w: 'Reg', color: C.sub });
    if (wm) T(ctx, wm, W - M, y0 + 20, { size: 13, w: 'Med', color: C.sub, align: 'right' });
  });

  let H = 60;
  for (const s of sections) H += s.h;
  H = Math.ceil(H + 20);

  const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  let y = 60;
  for (const s of sections) { s.draw(ctx, y); y += s.h; }

  return { buffer: canvas.toBuffer('image/jpeg', 92), width: W, height: H };
}

export default { renderSusLightPoster };
