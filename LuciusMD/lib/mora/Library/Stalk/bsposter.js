/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Renderer poster .stalkbs (Blood Strike, Canvas). Tema taktis: hitam-merah, strip hazard, bidikan, lubang peluru, tetesan darah (semua vektor).
// Data publik Blood Strike hanya nickname + UID + info pembelian, jadi blok yang datanya kosong disembunyikan. Tiap blok punya bounding box -> cekTabrakan().

import { createCanvas } from '@napi-rs/canvas';
import { cekTabrakan } from './mlposter.js';
import { daftarFont, F, T, rr, glass, fitText, chip, rng, nf, ada, wibStr, namaAman } from './posterkit.js';

export { cekTabrakan };
const W = 1080, M = 28, IW = W - M * 2;
const C = { red: '#e1182d', red2: '#7a0b16', hot: '#ff4b5c', yel: '#ffd400', steel: '#9aa3ad', txt: '#f4f4f6', dim: '#a7a9b3', ok: '#5cf5a6' };

function negara(kode) {
  const k = String(kode || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(k)) return '';
  try { return new Intl.DisplayNames(['id'], { type: 'region' }).of(k) || k; } catch { return k; }
}
function platform(channel) {
  const c = String(channel || '').split('@')[1] || '';
  const peta = { google_play: 'Google Play', appstore: 'App Store', app_store: 'App Store', huawei: 'Huawei AppGallery', taptap: 'TapTap', pc: 'PC' };
  return peta[c.toLowerCase()] || (c ? c.replace(/_/g, ' ') : '');
}
const idBarang = (g) => String(g || '-').replace(/^g83[a-z]*[._]/i, '').replace(/^naxx1ena[._]?/i, '').slice(0, 30) || String(g);

/* ---------- gambar vektor ---------- */
function bidikan(ctx, cx, cy, r, { color = C.red, w = 5, alpha = 1 } = {}) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.58, 0, 7); ctx.lineWidth = w * 0.5; ctx.stroke(); ctx.lineWidth = w;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.beginPath(); ctx.moveTo(cx + dx * r * 0.28, cy + dy * r * 0.28); ctx.lineTo(cx + dx * r * 1.22, cy + dy * r * 1.22); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(cx, cy, w * 0.9, 0, 7); ctx.fillStyle = color; ctx.fill(); ctx.restore();
}
function lubang(ctx, x, y, r) {
  ctx.save(); const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2); g.addColorStop(0, 'rgba(0,0,0,0.95)'); g.addColorStop(0.35, 'rgba(0,0,0,0.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r * 1.15, 0, 7); ctx.stroke();
  for (let i = 0; i < 7; i += 1) { const a = (i * Math.PI * 2) / 7 + (x % 7), l = r * (1.8 + ((i * 37) % 10) / 6); ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke(); }
  ctx.restore();
}
/** Tetesan darah menggantung dari garis y0 antara x0..x1 (dekorasi). */
function tetes(ctx, x0, x1, y0, seed, { maks = 70, warna = C.red } = {}) {
  const r = rng(seed); ctx.save();
  const g = ctx.createLinearGradient(0, y0, 0, y0 + maks); g.addColorStop(0, warna); g.addColorStop(1, '#5a0710'); ctx.fillStyle = g;
  for (let x = x0 + 18; x < x1 - 18; x += 26 + r() * 60) {
    const w = 7 + r() * 9, l = 14 + r() * maks;
    ctx.beginPath(); ctx.moveTo(x - w, y0 - 2); ctx.lineTo(x - w * 0.45, y0 + l * 0.6); ctx.quadraticCurveTo(x - w * 0.9, y0 + l, x, y0 + l + w * 0.3); ctx.quadraticCurveTo(x + w * 0.9, y0 + l, x + w * 0.45, y0 + l * 0.6); ctx.lineTo(x + w, y0 - 2); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function hazard(ctx, x, y, w, h, r = 14) {
  ctx.save(); rr(ctx, x, y, w, h, r); ctx.clip(); ctx.fillStyle = '#0c0c0e'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = C.yel; for (let i = -h; i < w + h; i += 46) { ctx.beginPath(); ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + 22, y + h); ctx.lineTo(x + i + 22 + h, y); ctx.lineTo(x + i + h, y); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
function peluru(ctx, cx, cy, s, rot = 0) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(s, s);
  const g = ctx.createLinearGradient(-0.3, 0, 0.3, 0); g.addColorStop(0, '#9b6a2a'); g.addColorStop(0.5, '#f1c46b'); g.addColorStop(1, '#8a5a20');
  rr(ctx, -0.26, -0.1, 0.52, 1.0, 0.04); ctx.fillStyle = g; ctx.fill();
  const t = ctx.createLinearGradient(-0.3, 0, 0.3, 0); t.addColorStop(0, '#b0521f'); t.addColorStop(0.5, '#f08a4a'); t.addColorStop(1, '#8a3a12');
  ctx.beginPath(); ctx.moveTo(-0.26, -0.1); ctx.quadraticCurveTo(-0.26, -0.75, 0, -0.95); ctx.quadraticCurveTo(0.26, -0.75, 0.26, -0.1); ctx.closePath(); ctx.fillStyle = t; ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-0.26, 0.2, 0.52, 0.05); ctx.restore();
}
function ikon(ctx, jenis, cx, cy, r, color) {
  ctx.save(); ctx.translate(cx, cy); ctx.lineWidth = r * 0.17; ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (jenis === 'uid') { rr(ctx, -r * 0.7, -r * 0.5, r * 1.4, r, r * 0.14); ctx.stroke(); ctx.beginPath(); ctx.arc(-r * 0.28, -r * 0.08, r * 0.17, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(-r * 0.52, r * 0.3); ctx.quadraticCurveTo(-r * 0.28, r * 0.02, -r * 0.04, r * 0.3); ctx.stroke(); ctx.beginPath(); ctx.moveTo(r * 0.12, -r * 0.12); ctx.lineTo(r * 0.5, -r * 0.12); ctx.moveTo(r * 0.12, r * 0.14); ctx.lineTo(r * 0.42, r * 0.14); ctx.stroke(); }
  else if (jenis === 'globe') { ctx.beginPath(); ctx.arc(0, 0, r * 0.66, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.3, r * 0.66, 0, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-r * 0.66, 0); ctx.lineTo(r * 0.66, 0); ctx.stroke(); }
  else if (jenis === 'phone') { rr(ctx, -r * 0.36, -r * 0.66, r * 0.72, r * 1.32, r * 0.14); ctx.stroke(); ctx.beginPath(); ctx.arc(0, r * 0.44, r * 0.05, 0, 7); ctx.fill(); }
  else if (jenis === 'server') { for (const k of [-0.42, 0.06]) { rr(ctx, -r * 0.66, r * k, r * 1.32, r * 0.36, r * 0.1); ctx.stroke(); ctx.beginPath(); ctx.arc(-r * 0.42, r * (k + 0.18), r * 0.05, 0, 7); ctx.fill(); } }
  else if (jenis === 'star') { ctx.beginPath(); for (let i = 0; i < 10; i += 1) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? r * 0.3 : r * 0.7; ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); } ctx.closePath(); ctx.stroke(); }
  ctx.restore();
}

function drawBg(ctx, H, data) {
  const base = ctx.createLinearGradient(0, 0, 0, H); base.addColorStop(0, '#190709'); base.addColorStop(0.45, '#0e0b0d'); base.addColorStop(1, '#070708');
  ctx.fillStyle = base; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = 0.05; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; for (let i = -H; i < W; i += 34) { ctx.beginPath(); ctx.moveTo(i, H); ctx.lineTo(i + H, 0); ctx.stroke(); } ctx.restore();   // serat diagonal
  for (const [cx, cy, r, col] of [[W * 0.85, 140, 560, 'rgba(225,24,45,0.34)'], [W * 0.05, H * 0.5, 520, 'rgba(225,24,45,0.16)'], [W * 0.7, H * 0.92, 560, 'rgba(255,100,40,0.14)']]) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  bidikan(ctx, W - 150, 360, 300, { color: '#fff', w: 3, alpha: 0.05 });
  const rnd = rng(Number(String(data.uid).slice(-9)) || 9);
  for (let i = 0, n = Math.round(H / 330) + 2; i < n; i += 1) lubang(ctx, 40 + rnd() * (W - 80), 380 + rnd() * (H - 460), 6 + rnd() * 8);
  const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

/**
 * data: { nickname, uid, country, hostId, channel, level, limits:{ products:[{goodsid,buy_num,limit_num}], whitelist:[], period:[{goodsid,limit_num:{weekly},buy_num:{weekly}}] }, checkedAt }.
 * Kembali { buffer, width, height, boxes }.
 */
export function renderBsPoster(data, opt = {}) {
  daftarFont();
  const wm = opt.watermark === undefined ? 'ZammsDev - LuciusMD' : opt.watermark;
  const ops = [], boxes = []; let cur = M; let y = 0;
  const add = (n, x, yy, w, h, fn, deco = false) => { boxes.push({ n, x, y: yy, w, h, deco }); ops.push((c) => { y = yy; fn(c); }); };
  const nama = namaAman(data.nickname, 'Tanpa nama');
  const lim = data.limits || {};
  const prod = lim.products || [], wl = lim.whitelist || [], per = lim.period || [];

  // 1. strip hazard
  add('strip', M, cur, IW, 52, (c) => {
    hazard(c, M, y, IW, 52, 14);
    c.font = F(26, 'Bold'); const t = 'BLOOD STRIKE  ·  UID LOOKUP', w = c.measureText(t).width + 56;
    glass(c, W / 2 - w / 2, y + 7, w, 38, { r: 19, fill: '#0b0b0d', stroke: C.yel }); T(c, t, W / 2, y + 34, { size: 24, w: 'Bold', color: C.yel, align: 'center' });
  });
  cur += 52 + 12;

  // 2. header
  const hh = 262;
  add('header', M, cur, IW, hh, (c) => {
    glass(c, M, y, IW, hh, { fill: 'rgba(18,10,12,0.86)', stroke: 'rgba(225,24,45,0.8)', glow: 'rgba(225,24,45,0.35)', hi: 'rgba(255,90,100,0.10)' });
    c.save(); rr(c, M, y, IW, hh, 18); c.clip(); tetes(c, M, W - M, y, Number(String(data.uid).slice(-6)) || 5, { maks: 58 }); c.restore();
    // emblem bidikan
    const ex = M + 130, ey = y + hh / 2 + 10;
    const g = c.createRadialGradient(ex, ey, 0, ex, ey, 100); g.addColorStop(0, 'rgba(225,24,45,0.35)'); g.addColorStop(1, 'rgba(225,24,45,0)'); c.fillStyle = g; c.beginPath(); c.arc(ex, ey, 100, 0, 7); c.fill();
    bidikan(c, ex, ey, 62, { color: C.red, w: 6 }); peluru(c, ex + 70, ey + 52, 34, 0.6);
    // teks
    const tx = M + 268, tw = IW - 268 - 28;
    T(c, 'CALLSIGN', tx, y + 82, { size: 18, w: 'Bold', color: C.hot });
    const n = fitText(c, nama, tw, 58, 'Bold', 26); T(c, n.text, tx, y + 134, { size: n.size, w: 'Bold', color: '#fff' });
    let cx = tx; const cy = y + 158;
    cx += chip(c, `UID  ${data.uid ?? '-'}`, cx, cy, { size: 24, h: 48, fill: 'rgba(225,24,45,0.22)', stroke: C.red, color: '#ffd9dd' }) + 12;
    const neg = negara(data.country);
    if (data.country) { const lbl = neg && neg.length <= 22 ? `${data.country}  ·  ${neg}` : String(data.country); chip(c, lbl, cx, cy, { size: 22, h: 48, fill: 'rgba(255,255,255,0.07)', stroke: 'rgba(255,255,255,0.35)', color: '#e9e9ee' }); }
    T(c, 'Data publik NetEase · tanpa data login akun', tx, y + 232, { size: 19, w: 'Reg', color: C.dim });
  });
  cur += hh + 14;

  // 3. petak info
  const tiles = [['UID', 'uid', String(data.uid ?? '-')], ['Negara', 'globe', data.country ? (negara(data.country) || data.country) : ''], ['Platform', 'phone', platform(data.channel)], ['Server', 'server', ada(data.hostId) ? `Global · host ${data.hostId}` : '']];
  if (ada(data.level)) tiles.push(['Level', 'star', String(data.level)]);
  const ada1 = tiles.filter((t) => t[2]);
  {
    const g = 14, tw = (IW - g) / 2, th = 100;
    ada1.forEach(([label, jenis, val], i) => {
      const x = M + (i % 2) * (tw + g), yy = cur + Math.floor(i / 2) * (th + g);
      add(`info${i}`, x, yy, tw, th, (c) => {
        glass(c, x, yy, tw, th, { fill: 'rgba(16,12,14,0.86)', stroke: 'rgba(255,255,255,0.22)' });
        c.beginPath(); c.arc(x + 50, yy + th / 2, 30, 0, 7); c.fillStyle = 'rgba(225,24,45,0.16)'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = C.red; c.stroke(); ikon(c, jenis, x + 50, yy + th / 2, 30, C.hot);
        T(c, label.toUpperCase(), x + 98, yy + 40, { size: 18, w: 'Med', color: C.dim });
        const v = fitText(c, val, tw - 98 - 18, 32, 'Bold', 16); T(c, v.text, x + 98, yy + 80, { size: v.size, w: 'Bold', color: '#fff' });
      });
    });
    cur += Math.ceil(ada1.length / 2) * (th + g) + 2;
  }

  // 4. limit pembelian
  if (prod.length || wl.length || per.length) {
    add('limitJudul', M, cur, IW, 44, (c) => { T(c, 'LIMIT PEMBELIAN', M + 4, y + 32, { size: 26, w: 'Bold', color: C.hot }); T(c, 'toko web NetEase', W - M - 4, y + 32, { size: 19, w: 'Med', color: C.dim, align: 'right' }); });
    cur += 54;
    const g = 14, sw = (IW - g * 2) / 3, sh = 112;
    [['Produk dibatasi', prod.length], ['Whitelist', wl.length], ['Limit periode', per.length]].forEach(([lbl, n], i) => {
      const x = M + i * (sw + g);
      add(`stat${i}`, x, cur, sw, sh, (c) => {
        glass(c, x, y, sw, sh, { fill: 'rgba(16,12,14,0.86)', stroke: 'rgba(255,212,0,0.45)' });
        T(c, nf(n), x + sw / 2, y + 66, { size: 52, w: 'Bold', color: C.yel, align: 'center' });
        T(c, lbl.toUpperCase(), x + sw / 2, y + 96, { size: 16, w: 'Med', color: C.dim, align: 'center' });
      });
    });
    cur += sh + 14;
    const baris = [...prod.map((p) => ({ id: p.goodsid, pakai: p.buy_num, maks: p.limit_num, label: '' })), ...per.map((p) => ({ id: p.goodsid, pakai: p.buy_num?.weekly ?? p.buy_num?.daily ?? p.buy_num?.monthly, maks: p.limit_num?.weekly ?? p.limit_num?.daily ?? p.limit_num?.monthly, label: p.limit_num?.weekly != null ? 'mingguan' : p.limit_num?.daily != null ? 'harian' : p.limit_num?.monthly != null ? 'bulanan' : 'periode' }))].slice(0, 5);
    const total = prod.length + per.length;
    baris.forEach((b, i) => {
      const rh = 76, yy = cur + i * (rh + 10);
      add(`limit${i}`, M, yy, IW, rh, (c) => {
        glass(c, M, yy, IW, rh, { r: 14, fill: 'rgba(16,12,14,0.86)', stroke: 'rgba(255,255,255,0.18)' });
        c.fillStyle = C.red; rr(c, M + 14, yy + 14, 6, rh - 28, 3); c.fill();
        const nm = fitText(c, idBarang(b.id), IW - 330, 22, 'Bold', 14); T(c, nm.text, M + 36, yy + 34, { size: nm.size, w: 'Bold', color: '#fff' });
        const p = ada(b.pakai) ? Number(b.pakai) : null, m = ada(b.maks) && Number(b.maks) > 0 ? Number(b.maks) : null;
        T(c, `${b.label ? `${b.label} · ` : 'seumur akun · '}${p !== null ? nf(p) : '-'}${m ? ` / ${nf(m)}` : ''}`, M + 36, yy + 60, { size: 17, w: 'Reg', color: C.dim });
        const bw = 220, bx = W - M - 24 - bw, f = m && p !== null ? Math.min(1, p / m) : 0;
        rr(c, bx, yy + rh / 2 - 6, bw, 12, 6); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fill();
        if (f > 0) { rr(c, bx, yy + rh / 2 - 6, Math.max(12, bw * f), 12, 6); c.fillStyle = f >= 1 ? C.yel : C.red; c.fill(); }
      });
    });
    cur += baris.length * 86;
    if (total > baris.length) { add('limitSisa', M, cur, IW, 30, (c) => T(c, `… +${total - baris.length} item lain`, M + 6, y + 22, { size: 19, w: 'Med', color: C.dim })); cur += 34; }
    cur += 6;
  } else {
    add('limitKosong', M, cur, IW, 92, (c) => { glass(c, M, y, IW, 92, { fill: 'rgba(16,12,14,0.86)' }); T(c, 'Tidak ada catatan limit pembelian', M + 26, y + 40, { size: 24, w: 'Bold', color: C.hot }); T(c, 'Statistik match dan level tidak dibuka server secara publik.', M + 26, y + 70, { size: 19, w: 'Reg', color: C.dim }); });
    cur += 106;
  }

  // 5. footer
  const wib = wibStr(data.checkedAt ? new Date(data.checkedAt) : (opt.now || new Date()));
  const fy = cur, fh = 54;
  add('footer', M, fy, IW, fh, (c) => { T(c, `Blood Strike · dicek ${wib} WIB`, M, fy + 30, { size: 22, w: 'Reg', color: C.dim }); if (wm) T(c, wm, W - M, fy + 30, { size: 24, w: 'Bold', color: C.hot, align: 'right' }); });
  cur += fh + 12;

  const H = Math.ceil(cur);
  const cv = createCanvas(W, H), ctx = cv.getContext('2d');
  drawBg(ctx, H, data);
  for (const fn of ops) fn(ctx);
  return { buffer: cv.toBuffer('image/jpeg', 92), width: W, height: H, boxes };
}

/** Hasil resolveRole() (Library/Stalk/bloodstrike.js) -> data poster. */
export function dariBs(r, extra = {}) {
  return { nickname: r.nickname, uid: r.uid, country: r.country, hostId: r.hostId, channel: r.channel, level: r.level, limits: r.limits || {}, checkedAt: extra.checkedAt || new Date().toISOString() };
}

export default { renderBsPoster, dariBs, cekTabrakan };
