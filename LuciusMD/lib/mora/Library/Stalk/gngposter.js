/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Renderer poster .stalkgng (Gold and Glory, Canvas). Tinggi poster mengikuti isi; blok yang datanya kosong disembunyikan.
// Tiap blok punya bounding box -> cekTabrakan() (dipakai bersama poster ML). Watermark teks di footer.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { cekTabrakan, bersihNama } from './mlposter.js';

export { cekTabrakan };
const DIR = path.dirname(fileURLToPath(import.meta.url));
const FONT_DIRS = [path.resolve(DIR, '../../Assets/Fonts'), '/usr/share/fonts/truetype/google-fonts', '/usr/share/fonts/truetype/poppins'];
const W = 1080, M = 28, IW = W - M * 2;
const GOLD = '#f4d27a', GOLD2 = '#e6a93a', INK = '#2a0c12';

const FAM = { Reg: 'GngPReg', Med: 'GngPMed', Bold: 'GngPBold' };
let fontOk = false;
function daftarFont() {
  if (fontOk) return; fontOk = true;
  for (const [file, nama] of [['Poppins-Regular.ttf', FAM.Reg], ['Poppins-Medium.ttf', FAM.Med], ['Poppins-Bold.ttf', FAM.Bold]]) {
    for (const d of FONT_DIRS) { const f = path.join(d, file); if (fs.existsSync(f)) { try { GlobalFonts.registerFromPath(f, nama); } catch { /* font sistem */ } break; } }
  }
}
const F = (size, w = 'Bold') => `${size}px ${FAM[w]}, "Noto Sans CJK SC", "DejaVu Sans", sans-serif`;
const nf = (v) => Number(v).toLocaleString('id-ID');
const ada = (v) => v !== null && v !== undefined && v !== '' && !Number.isNaN(Number(v));
const kompak = (v) => { const n = Number(v); if (n >= 1e9) return `${(n / 1e9).toFixed(1).replace('.', ',').replace(',0', '')}M`; if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace('.', ',').replace(',0', '')}jt`; if (n >= 1e4) return `${(n / 1e3).toFixed(0)}k`; return nf(n); };
const durasi = (sec) => { const s = Math.floor(Number(sec) || 0); if (!s) return '-'; const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h >= 100 ? `${nf(h)} jam` : h ? `${h}j ${m}m` : `${m}m`; };
const wibStr = (d) => new Date(d.getTime() + 7 * 3600e3).toISOString().replace('T', ' ').slice(0, 16);

function fitText(ctx, text, maxW, size, w = 'Bold', min = 14) {
  let s = size; ctx.font = F(s, w);
  while (s > min && ctx.measureText(text).width > maxW) { s -= 1; ctx.font = F(s, w); }
  let t = String(text);
  while (t.length > 1 && ctx.measureText(t).width > maxW) t = t.slice(0, -1);
  if (t.length < String(text).length) t = `${t.slice(0, -1)}…`;
  return { text: t, size: s };
}
function T(ctx, text, x, y, { size = 22, w = 'Reg', color = '#fff', align = 'left', alpha = 1 } = {}) {
  ctx.save(); ctx.font = F(size, w); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = alpha; ctx.fillText(text, x, y); ctx.restore();
}
function rr(ctx, x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + k, y); ctx.arcTo(x + w, y, x + w, y + h, k); ctx.arcTo(x + w, y + h, x, y + h, k); ctx.arcTo(x, y + h, x, y, k); ctx.arcTo(x, y, x + w, y, k); ctx.closePath();
}
function glass(ctx, x, y, w, h, { r = 18, fill = 'rgba(52,14,22,0.80)', stroke = 'rgba(244,210,122,0.5)' } = {}) {
  ctx.save(); rr(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h * 0.5); g.addColorStop(0, 'rgba(255,230,170,0.10)'); g.addColorStop(1, 'rgba(255,230,170,0)');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = stroke; ctx.stroke(); ctx.restore();
}
function cover(ctx, img, x, y, w, h) { const s = Math.max(w / img.width, h / img.height), dw = img.width * s, dh = img.height * s; ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); }
function contain(ctx, img, x, y, w, h) { const s = Math.min(w / img.width, h / img.height), dw = img.width * s, dh = img.height * s; ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); }

function crown(ctx, cx, cy, s, color = GOLD) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  const g = ctx.createLinearGradient(0, -1, 0, 1); g.addColorStop(0, '#fff1c0'); g.addColorStop(0.5, color); g.addColorStop(1, '#a8741c');
  ctx.beginPath(); ctx.moveTo(-1, 0.7); ctx.lineTo(-1, -0.5); ctx.lineTo(-0.5, 0); ctx.lineTo(0, -0.8); ctx.lineTo(0.5, 0); ctx.lineTo(1, -0.5); ctx.lineTo(1, 0.7); ctx.closePath();
  ctx.fillStyle = g; ctx.shadowColor = '#ffb83a'; ctx.shadowBlur = 18 / s; ctx.fill(); ctx.shadowBlur = 0; ctx.lineWidth = 0.07; ctx.strokeStyle = '#fff1c0'; ctx.stroke();
  for (const x of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.arc(x, 0.38, 0.11, 0, 7); ctx.fillStyle = '#b3202e'; ctx.fill(); }
  ctx.restore();
}
function avatar(ctx, img, cx, cy, r) {
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  if (img) cover(ctx, img, cx - r, cy - r, r * 2, r * 2);
  else { const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r); g.addColorStop(0, '#7a1626'); g.addColorStop(1, '#2a0c12'); ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2); crown(ctx, cx, cy + r * 0.05, r * 0.5); }
  ctx.restore(); ctx.lineWidth = 5; ctx.strokeStyle = GOLD; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(cx, cy, r + 7, 0, 7); ctx.stroke();
}
function gem(ctx, cx, cy, s, c1 = '#ff6b8a', c2 = '#b3202e') {
  const pts = [[0, -1], [0.95, -0.25], [0.55, 0.95], [0, 0.6], [-0.55, 0.95], [-0.95, -0.25]];
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  const g = ctx.createLinearGradient(-1, -1, 1, 1); g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
  ctx.fillStyle = g; ctx.shadowColor = c1; ctx.shadowBlur = 20 / s; ctx.fill(); ctx.shadowBlur = 0; ctx.lineWidth = 0.06; ctx.strokeStyle = '#ffe9b0'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(0.95, -0.25); ctx.lineTo(0, 0.1); ctx.closePath(); ctx.fill(); ctx.restore();
}
function coin(ctx, cx, cy, r) {
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r); g.addColorStop(0, '#fff1c0'); g.addColorStop(1, '#c98a1c');
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#8a5410'; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.62, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(138,84,16,0.7)'; ctx.stroke(); ctx.restore();
}
function chest(ctx, cx, cy, s) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  const g = ctx.createLinearGradient(0, -1, 0, 1); g.addColorStop(0, '#d98a3a'); g.addColorStop(1, '#7a3d12');
  rr(ctx, -1, -0.2, 2, 1.1, 0.12); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 0.07; ctx.strokeStyle = '#ffd98a'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-1, -0.2); ctx.quadraticCurveTo(0, -1.1, 1, -0.2); ctx.closePath(); ctx.fillStyle = '#e6a93a'; ctx.fill(); ctx.stroke();
  rr(ctx, -0.14, 0.05, 0.28, 0.34, 0.05); ctx.fillStyle = '#fff1c0'; ctx.fill(); ctx.restore();
}
function tent(ctx, cx, cy, s) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(-1, 0.8); ctx.lineTo(0, -0.9); ctx.lineTo(1, 0.8); ctx.closePath(); const g = ctx.createLinearGradient(0, -1, 0, 1); g.addColorStop(0, '#e8833a'); g.addColorStop(1, '#8a3a12'); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 0.07; ctx.strokeStyle = '#ffd98a'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.28, 0.8); ctx.lineTo(0, 0.1); ctx.lineTo(0.28, 0.8); ctx.closePath(); ctx.fillStyle = '#2a0c12'; ctx.fill(); ctx.restore();
}

function drawBg(ctx, H, data) {
  const base = ctx.createLinearGradient(0, 0, 0, H); base.addColorStop(0, '#2a0c14'); base.addColorStop(0.5, '#1c0810'); base.addColorStop(1, '#12050a');
  ctx.fillStyle = base; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = 0.06; ctx.fillStyle = GOLD;
  for (let y = 16; y < H; y += 40) for (let x = (y / 40) % 2 ? 16 : 36; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x + 4, y); ctx.lineTo(x, y + 4); ctx.lineTo(x - 4, y); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  const topH = Math.min(H, 560);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, topH); ctx.clip();
  if (data.bgArt) {
    const a = data.bgArt, lay = createCanvas(W, topH), lc = lay.getContext('2d');
    const sc = Math.max(topH / a.height, W / a.width) * 1.06;
    try { lc.filter = 'blur(7px)'; } catch { /* tanpa filter */ }
    lc.drawImage(a, (W - a.width * sc) / 2 - 12, -12, a.width * sc + 24, a.height * sc + 24); lc.filter = 'none';
    lc.globalCompositeOperation = 'destination-out';
    const m = lc.createLinearGradient(0, topH - 260, 0, topH); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)'); lc.fillStyle = m; lc.fillRect(0, 0, W, topH);
    ctx.globalAlpha = 0.9; ctx.drawImage(lay, 0, 0); ctx.globalAlpha = 1;
  }
  for (const [cx, cy, r, col] of [[W * 0.85, topH * 0.12, 520, 'rgba(255,190,80,0.34)'], [W * 0.1, topH * 0.5, 420, 'rgba(190,40,60,0.30)']]) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, topH);
  }
  const dark = ctx.createLinearGradient(0, 0, W, 0); dark.addColorStop(0, 'rgba(24,6,12,0.66)'); dark.addColorStop(1, 'rgba(24,6,12,0.30)'); ctx.fillStyle = dark; ctx.fillRect(0, 0, W, topH);
  ctx.restore();
}

/**
 * data: { nickname, accountId, level, exp, region, lastLoginAt(detik), rank:{rank,points,max}, nilai:{koleksi,koin,gudang,camp,koinSimpan},
 *         life, season: {matchCount,wins,kills,totalNewItemsValue,maxNewItemsValue,totalSurvivalTime},
 *         items:[{id,name,count,gearScore,icon}], badges:[{id,count}], classes:[{id,times}], avatar, bgArt }.
 * Kembali { buffer, width, height, boxes }.
 */
export function renderGngPoster(data, opt = {}) {
  daftarFont();
  const probe = createCanvas(10, 10).getContext('2d');
  const wm = opt.watermark === undefined ? 'ZammsDev - LuciusMD' : opt.watermark;
  const ops = [], boxes = []; let cur = M; let y = 0;   // cur = kursor layout, y = posisi blok yang sedang digambar (dipasang per blok lewat add)
  const add = (n, x, yy, w, h, fn, deco = false) => { boxes.push({ n, x, y: yy, w, h, deco }); ops.push((c) => { y = yy; fn(c); }); };
  const nama = bersihNama(data.nickname, 'Pemain');

  // 1. header
  const hh = 224;
  add('header', M, cur, IW, hh, (c) => {
    glass(c, M, y, IW, hh);
    avatar(c, data.avatar, M + 118, y + hh / 2, 78);
    const tx = M + 226, tw = IW - 226 - 230;
    const n = fitText(c, nama, tw, 54, 'Bold', 26); T(c, n.text, tx, y + 76, { size: n.size, w: 'Bold', color: '#fff' });
    T(c, `ID ${data.accountId ?? '-'}${data.region ? ` · Region ${data.region}` : ''}`, tx, y + 114, { size: 24, w: 'Med', color: '#ffd9a0' });
    let cx = tx;
    const chip = (txt, col) => { c.font = F(22, 'Bold'); const w = c.measureText(txt).width + 32; glass(c, cx, y + 138, w, 42, { r: 21, fill: col, stroke: 'rgba(255,230,170,0.6)' }); T(c, txt, cx + 16, y + 168, { size: 22, w: 'Bold', color: '#fff6dd' }); cx += w + 10; };
    if (ada(data.level)) chip(`Lv.${data.level}`, 'rgba(179,32,46,0.85)');
    if (ada(data.exp)) chip(`EXP ${nf(data.exp)}`, 'rgba(110,60,20,0.85)');
    if (data.lastLoginAt) T(c, `Login terakhir ${wibStr(new Date(data.lastLoginAt * 1000))} WIB`, tx, y + 206, { size: 19, w: 'Reg', color: '#d9b9a0' });
    // rank
    const rk = data.rank || {};
    if (ada(rk.rank) || ada(rk.max)) {
      const rx = W - M - 112;
      crown(c, rx, y + 80, 46);
      T(c, 'RANK', rx, y + 148, { size: 18, w: 'Med', color: '#ffd9a0', align: 'center' });
      T(c, ada(rk.rank) ? String(rk.rank) : '-', rx, y + 186, { size: 40, w: 'Bold', color: GOLD, align: 'center' });
      if (ada(rk.max)) T(c, `Tertinggi ${rk.max}`, rx, y + 210, { size: 17, w: 'Reg', color: '#e8c9a8', align: 'center' });
    }
  });
  cur += hh + 14;

  // 2. nilai (2x2)
  const n = data.nilai || {};
  const tiles = [['Nilai Koleksi', n.koleksi, (c, x, yy) => gem(c, x, yy, 30)], ['Nilai Koin', n.koin, (c, x, yy) => coin(c, x, yy, 28)], ['Nilai Gudang', n.gudang, (c, x, yy) => chest(c, x, yy, 30)], ['Nilai Camp', n.camp, (c, x, yy) => tent(c, x, yy, 30)]].filter((t) => ada(t[1]));
  if (tiles.length) {
    const g = 14, tw = (IW - g) / 2, th = 118;
    tiles.forEach(([label, val, icon], i) => {
      const x = M + (i % 2) * (tw + g), yy = cur + Math.floor(i / 2) * (th + g);
      add(`nilai${i}`, x, yy, tw, th, (c) => {
        glass(c, x, yy, tw, th, { r: 16 }); icon(c, x + 52, yy + th / 2);
        T(c, label.toUpperCase(), x + 100, yy + 42, { size: 18, w: 'Med', color: '#ffd9a0' });
        const f = fitText(c, nf(val), tw - 120, 46, 'Bold', 24); T(c, f.text, x + 100, yy + 94, { size: f.size, w: 'Bold', color: GOLD });
      });
    });
    cur += Math.ceil(tiles.length / 2) * (th + g) + 4;
  }
  if (ada(n.koinSimpan) && Number(n.koinSimpan) > 0) {
    add('koinSimpan', M, cur, IW, 64, (c) => { glass(c, M, y, IW, 64, { r: 14 }); coin(c, M + 40, y + 32, 18); T(c, 'KOIN TERSIMPAN', M + 76, y + 40, { size: 20, w: 'Med', color: '#ffd9a0' }); T(c, nf(n.koinSimpan), W - M - 24, y + 42, { size: 30, w: 'Bold', color: GOLD, align: 'right' }); });
    cur += 78;
  }

  // 3. statistik
  const kolom = [['Seumur Hidup', data.life], ['Musim Ini', data.season]];
  const ada1 = kolom.some(([, s]) => s?.matchCount > 0);
  if (ada1) {
    const g = 14, cw = (IW - g) / 2, ch = 292;
    kolom.forEach(([judul, s], i) => {
      const x = M + i * (cw + g);
      add(`stat${i}`, x, cur, cw, ch, (c) => {
        glass(c, x, y, cw, ch, { r: 16 });
        T(c, judul.toUpperCase(), x + 22, y + 38, { size: 20, w: 'Bold', color: GOLD });
        if (!s?.matchCount) { T(c, 'Belum ada match', x + 22, y + 140, { size: 24, w: 'Med', color: '#c9a98f' }); return; }
        const wr = ((s.wins || 0) / s.matchCount) * 100;
        T(c, nf(s.matchCount), x + 22, y + 94, { size: 50, w: 'Bold', color: '#fff' });
        c.font = F(50, 'Bold'); const mw = c.measureText(nf(s.matchCount)).width; T(c, 'match', x + 32 + mw, y + 94, { size: 20, w: 'Reg', color: '#d9b9a0' });
        rr(c, x + 22, y + 112, cw - 44, 14, 7); c.fillStyle = 'rgba(255,255,255,0.14)'; c.fill();
        rr(c, x + 22, y + 112, Math.max(14, (cw - 44) * Math.min(1, wr / 100)), 14, 7); const bg = c.createLinearGradient(x, 0, x + cw, 0); bg.addColorStop(0, '#ff8a4a'); bg.addColorStop(1, '#ffd966'); c.fillStyle = bg; c.fill();
        T(c, `${nf(s.wins || 0)} menang · ${wr.toFixed(wr % 1 ? 1 : 0)}%`, x + 22, y + 152, { size: 20, w: 'Med', color: wr >= 50 ? '#7df0b6' : '#ffd966' });
        const rows = [['Kill', nf(s.kills || 0)], ['Total loot', kompak(s.totalNewItemsValue || 0)], ['Loot terbesar', kompak(s.maxNewItemsValue || 0)], ['Waktu bertahan', durasi(s.totalSurvivalTime)]];
        rows.forEach(([a, b], k) => { const ry = y + 190 + k * 25; T(c, a, x + 22, ry, { size: 19, w: 'Reg', color: '#d9b9a0' }); T(c, b, x + cw - 22, ry, { size: 19, w: 'Bold', color: '#fff', align: 'right' }); });
      });
    });
    cur += ch + 16;
  } else {
    add('statKosong', M, cur, IW, 92, (c) => { glass(c, M, y, IW, 92, { r: 16 }); T(c, 'Statistik belum tersedia', M + 26, y + 40, { size: 24, w: 'Bold', color: GOLD }); T(c, 'Target belum punya match atau personal show dimatikan.', M + 26, y + 70, { size: 19, w: 'Reg', color: '#d9b9a0' }); });
    cur += 108;
  }

  // 4. item tersimpan
  const items = (data.items || []).slice(0, 8);
  if (items.length) {
    add('itemJudul', M, cur, IW, 44, (c) => { T(c, 'ITEM TERSIMPAN', M + 4, y + 32, { size: 26, w: 'Bold', color: GOLD }); T(c, `${data.items.length} item`, W - M - 4, y + 32, { size: 20, w: 'Med', color: '#ffd9a0', align: 'right' }); });
    cur += 54;
    const g = 12, cols = 4, tw = (IW - g * (cols - 1)) / cols, th = 214;
    items.forEach((it, i) => {
      const x = M + (i % cols) * (tw + g), yy = cur + Math.floor(i / cols) * (th + g);
      add(`item${i}`, x, yy, tw, th, (c) => {
        glass(c, x, yy, tw, th, { r: 14 });
        const rg = c.createRadialGradient(x + tw / 2, yy + 84, 4, x + tw / 2, yy + 84, 84); rg.addColorStop(0, 'rgba(255,200,100,0.30)'); rg.addColorStop(1, 'rgba(255,200,100,0)'); c.fillStyle = rg; c.fillRect(x, yy, tw, 168);
        if (it.icon) contain(c, it.icon, x + 14, yy + 12, tw - 28, 140); else { gem(c, x + tw / 2, yy + 84, 46); }
        const nm = fitText(c, bersihNama(it.name || `Item #${it.id}`, `Item #${it.id}`), tw - 16, 20, 'Bold', 12); T(c, nm.text, x + tw / 2, yy + 182, { size: nm.size, w: 'Bold', color: '#fff', align: 'center' });
        const sub = [it.count > 1 ? `×${nf(it.count)}` : '', it.gearScore ? `GS ${nf(it.gearScore)}` : ''].filter(Boolean).join(' · ') || `ID ${it.id}`;
        T(c, sub, x + tw / 2, yy + 204, { size: 15, w: 'Reg', color: '#d9b9a0', align: 'center' });
      });
    });
    cur += Math.ceil(items.length / cols) * (th + g) + 4;
  }

  // 5. chip (badge + class)
  const chipRows = (judul, list, col, key) => {
    if (!list?.length) return;
    add(`${key}Judul`, M, cur, IW, 40, (c) => { T(c, judul, M + 4, y + 30, { size: 24, w: 'Bold', color: GOLD }); T(c, `${list.length}`, W - M - 4, y + 30, { size: 20, w: 'Med', color: '#ffd9a0', align: 'right' }); });
    cur += 48;
    let cx = M, cy = cur; const hh2 = 44, gp = 10; const placed = [];
    for (const [i, label] of list.slice(0, 14).entries()) {
      probe.font = F(21, 'Bold'); const w = Math.ceil(probe.measureText(label).width) + 32;
      if (cx + w > M + IW) { cx = M; cy += hh2 + gp; }
      placed.push([i, label, cx, cy, w]); cx += w + gp;
    }
    const total = cy + hh2 - cur;
    add(`${key}Chips`, M, cur, IW, total, (c) => { for (const [, label, x, yy, w] of placed) { glass(c, x, yy, w, hh2, { r: 22, fill: col, stroke: 'rgba(255,230,170,0.5)' }); T(c, label, x + 16, yy + 30, { size: 21, w: 'Bold', color: '#fff6dd' }); } });
    cur += total + 14;
  };
  chipRows('BADGE', (data.badges || []).map((b) => `🏅 #${b.id}${b.count > 1 ? ` ×${b.count}` : ''}`.replace('🏅 ', '')), 'rgba(110,40,30,0.85)', 'badge');
  chipRows('CLASS DIPAKAI', (data.classes || []).map((k) => `Class ${k.id}${k.times ? ` · ${nf(k.times)}×` : ''}`), 'rgba(60,24,70,0.85)', 'class');

  // 6. footer
  const wib = wibStr(opt.now || new Date());
  const fy = cur, fh = 54;
  add('footer', M, fy, IW, fh, (c) => { T(c, `Gold and Glory · ${wib} WIB`, M, fy + 30, { size: 22, w: 'Reg', color: '#d9b9a0' }); if (wm) T(c, wm, W - M, fy + 30, { size: 24, w: 'Bold', color: '#ffe9a0', align: 'right' }); });
  cur += fh + 12;

  const H = Math.ceil(cur);
  const cv = createCanvas(W, H), ctx = cv.getContext('2d');
  drawBg(ctx, H, data);
  for (const fn of ops) fn(ctx);
  return { buffer: cv.toBuffer('image/jpeg', 90), width: W, height: H, boxes };
}

/** Hasil stalk() (Library/Stalk/goldandglory.js) -> data poster. icons: { [itemId]: Image } (opsional). */
export function dariGng(r, extra = {}) {
  const a = r.account || {}, rk = a.rank || {};
  return {
    nickname: a.nickname, accountId: a.accountId, level: a.level, exp: a.exp, region: a.lockRegion, lastLoginAt: a.lastLoginAt,
    rank: { rank: rk.rank, points: rk.rankPoints, max: r.maxRank || rk.maxRank },
    nilai: { koleksi: r.collectionValue, koin: r.coinsValue, gudang: r.warehouseValue, camp: r.campValue, koinSimpan: r.savedCoins },
    life: r.lifeStats, season: r.seasonStats,
    items: (r.savedItems || []).map((s) => ({ id: s.item?.id, name: extra.names?.[s.item?.id], count: s.item?.count, gearScore: s.item?.gearScore, icon: extra.icons?.[s.item?.id] || null })),
    badges: (r.badges || []).map((b) => ({ id: b.badgeId, count: b.count })),
    classes: (r.account?.usedClassGroups || []).map((k) => ({ id: k.classGroupId, times: k.times })),
    avatar: extra.avatar || null, bgArt: extra.bgArt || null,
  };
}

export default { renderGngPoster, dariGng, cekTabrakan };
