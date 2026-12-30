/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Renderer poster .stalkhok (Honor of Kings, Canvas). Tema kerajaan: biru malam + emas, pola berlian, lambang honor vektor.
// Tinggi poster mengikuti isi; blok yang datanya kosong disembunyikan. Tiap blok punya bounding box -> cekTabrakan().

import { createCanvas } from '@napi-rs/canvas';
import { cekTabrakan } from './mlposter.js';
import { daftarFont, F, T, rr, glass, fitText, cover, contain, chip, rng, nf, ada, wibStr, namaAman } from './posterkit.js';

export { cekTabrakan };
const W = 1080, M = 28, IW = W - M * 2;
const C = { gold: '#f6d27a', gold2: '#d89a2b', blue: '#5aa8ff', navy: '#0a1230', txt: '#f3f6ff', dim: '#a6b4d8', ok: '#6ff0b4', pink: '#ff7fb0' };

const tglID = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10); };
const potong = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

/* ---------- gambar vektor ---------- */
function berlian(ctx, cx, cy, r, color, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.66, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.66, cy); ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.restore();
}
/** Lambang honor: perisai emas dengan mahkota, angka peringkat di tengah. */
function lambang(ctx, cx, cy, s, teks) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  const g = ctx.createLinearGradient(0, -1, 0, 1); g.addColorStop(0, '#fff2c0'); g.addColorStop(0.5, '#f1bd4a'); g.addColorStop(1, '#a8701a');
  ctx.shadowColor = '#ffbe3a'; ctx.shadowBlur = 26 / s;
  ctx.beginPath(); ctx.moveTo(0, -0.92); ctx.bezierCurveTo(0.6, -0.78, 0.82, -0.7, 0.9, -0.62); ctx.lineTo(0.9, 0.1); ctx.bezierCurveTo(0.9, 0.55, 0.4, 0.8, 0, 0.98); ctx.bezierCurveTo(-0.4, 0.8, -0.9, 0.55, -0.9, 0.1); ctx.lineTo(-0.9, -0.62); ctx.bezierCurveTo(-0.82, -0.7, -0.6, -0.78, 0, -0.92); ctx.closePath();
  ctx.fillStyle = g; ctx.fill(); ctx.shadowBlur = 0; ctx.lineWidth = 0.05; ctx.strokeStyle = '#fff2c0'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -0.74); ctx.bezierCurveTo(0.5, -0.64, 0.7, -0.58, 0.74, -0.52); ctx.lineTo(0.74, 0.06); ctx.bezierCurveTo(0.74, 0.44, 0.34, 0.64, 0, 0.8); ctx.bezierCurveTo(-0.34, 0.64, -0.74, 0.44, -0.74, 0.06); ctx.lineTo(-0.74, -0.52); ctx.bezierCurveTo(-0.7, -0.58, -0.5, -0.64, 0, -0.74); ctx.closePath();
  const n = ctx.createLinearGradient(0, -0.7, 0, 0.8); n.addColorStop(0, '#16275e'); n.addColorStop(1, '#0a1230'); ctx.fillStyle = n; ctx.fill(); ctx.lineWidth = 0.035; ctx.strokeStyle = '#d89a2b'; ctx.stroke();
  // mahkota
  ctx.beginPath(); ctx.moveTo(-0.44, -0.62); ctx.lineTo(-0.5, -1.02); ctx.lineTo(-0.22, -0.84); ctx.lineTo(0, -1.12); ctx.lineTo(0.22, -0.84); ctx.lineTo(0.5, -1.02); ctx.lineTo(0.44, -0.62); ctx.closePath(); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 0.03; ctx.strokeStyle = '#fff2c0'; ctx.stroke();
  ctx.restore();
  if (teks) { const f = fitText(ctx, teks, s * 1.28, Math.round(s * 0.5), 'Bold', 16); T(ctx, f.text, cx, cy + s * 0.2, { size: f.size, w: 'Bold', color: C.gold, align: 'center' }); }
}
function pedang(ctx, cx, cy, s, rot, color) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(s, s); ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(0.1, -0.78); ctx.lineTo(0.1, 0.5); ctx.lineTo(-0.1, 0.5); ctx.lineTo(-0.1, -0.78); ctx.closePath(); ctx.fill();
  rr(ctx, -0.3, 0.5, 0.6, 0.1, 0.04); ctx.fill(); rr(ctx, -0.05, 0.6, 0.1, 0.3, 0.04); ctx.fill(); ctx.restore();
}
function ikon(ctx, jenis, cx, cy, r, color) {
  ctx.save(); ctx.translate(cx, cy); ctx.lineWidth = r * 0.17; ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (jenis === 'lane') { ctx.beginPath(); ctx.moveTo(-r * 0.6, r * 0.6); ctx.lineTo(r * 0.6, -r * 0.6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(r * 0.2, -r * 0.6); ctx.lineTo(r * 0.6, -r * 0.6); ctx.lineTo(r * 0.6, -r * 0.2); ctx.stroke(); }
  else if (jenis === 'pin') { ctx.beginPath(); ctx.arc(0, -r * 0.12, r * 0.42, Math.PI * 0.85, Math.PI * 0.15); ctx.lineTo(0, r * 0.7); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -r * 0.12, r * 0.14, 0, 7); ctx.fill(); }
  else if (jenis === 'hero') { ctx.beginPath(); ctx.arc(0, -r * 0.22, r * 0.3, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-r * 0.56, r * 0.58); ctx.quadraticCurveTo(0, -r * 0.1, r * 0.56, r * 0.58); ctx.stroke(); }
  else if (jenis === 'id') { rr(ctx, -r * 0.66, -r * 0.46, r * 1.32, r * 0.92, r * 0.14); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-r * 0.36, -r * 0.1); ctx.lineTo(r * 0.36, -r * 0.1); ctx.moveTo(-r * 0.36, r * 0.18); ctx.lineTo(r * 0.14, r * 0.18); ctx.stroke(); }
  else if (jenis === 'clan') { for (const [x, k] of [[-0.42, 0.7], [0.42, 0.7], [0, 1]]) { ctx.beginPath(); ctx.arc(r * x, -r * 0.12 * k, r * 0.2 * k, 0, 7); ctx.stroke(); } }
  ctx.restore();
}

function drawBg(ctx, H, data) {
  const base = ctx.createLinearGradient(0, 0, 0, H); base.addColorStop(0, '#0c1642'); base.addColorStop(0.5, '#0a1033'); base.addColorStop(1, '#060a20');
  ctx.fillStyle = base; ctx.fillRect(0, 0, W, H);
  const topH = Math.min(H, 620);
  if (data.avatar) {   // avatar diperbesar + blur sebagai latar atas
    const lay = createCanvas(W, topH), lc = lay.getContext('2d');
    try { lc.filter = 'blur(26px)'; } catch { /* tanpa filter */ }
    const a = data.avatar, sc = Math.max(topH / a.height, W / a.width) * 1.3; lc.drawImage(a, (W - a.width * sc) / 2, (topH - a.height * sc) / 2, a.width * sc, a.height * sc); lc.filter = 'none';
    lc.globalCompositeOperation = 'destination-out'; const m = lc.createLinearGradient(0, topH - 300, 0, topH); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)'); lc.fillStyle = m; lc.fillRect(0, 0, W, topH);
    ctx.globalAlpha = 0.5; ctx.drawImage(lay, 0, 0); ctx.globalAlpha = 1;
  }
  for (const [cx, cy, r, col] of [[W * 0.9, 130, 560, 'rgba(246,190,80,0.30)'], [W * 0.05, 460, 520, 'rgba(70,110,255,0.30)'], [W * 0.8, H * 0.7, 560, 'rgba(130,70,255,0.16)']]) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  ctx.save(); ctx.globalAlpha = 0.045; ctx.fillStyle = C.gold;   // pola berlian
  for (let y = 18; y < H; y += 60) for (let x = (y / 60) % 2 ? 18 : 48; x < W; x += 60) berlian(ctx, x, y, 6, C.gold);
  ctx.restore();
  const rnd = rng(Number(String(data.openid).slice(-9)) || 3);
  for (let i = 0; i < Math.round(H / 12); i += 1) { ctx.globalAlpha = 0.2 + rnd() * 0.5; ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H, rnd() * 1.4 + 0.3, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  pedang(ctx, W - 54, H * 0.46, 150, 0.35, 'rgba(246,210,122,0.07)'); pedang(ctx, 44, H * 0.72, 120, -0.4, 'rgba(246,210,122,0.06)');
}

/**
 * data: { openid, nickname, characName, roleJobName, avatar(Image|null), regionIcon(Image|null),
 *         honor:{ honorTitle, rank, rankTitle, lane, location, heroId } | null,
 *         clans:[{ name, prefix, memberCount, maxMemberCount, location, isCertificated }],
 *         posts:[{ createdAt, likes, comments, shares, text }], checkedAt }.
 * Kembali { buffer, width, height, boxes }.
 */
export function renderHokPoster(data, opt = {}) {
  daftarFont();
  const wm = opt.watermark === undefined ? 'ZammsDev - LuciusMD' : opt.watermark;
  const ops = [], boxes = []; let cur = M; let y = 0;
  const add = (n, x, yy, w, h, fn, deco = false) => { boxes.push({ n, x, y: yy, w, h, deco }); ops.push((c) => { y = yy; fn(c); }); };
  const nama = namaAman(data.nickname, 'Tanpa nama');
  const hon = data.honor || null, clans = (data.clans || []).slice(0, 3), posts = data.posts || [];
  const GL = { fill: 'rgba(12,20,58,0.82)', stroke: 'rgba(246,210,122,0.42)', hi: 'rgba(246,210,122,0.09)' };

  // 1. strip
  add('strip', M, cur, IW, 54, (c) => {
    glass(c, M, y, IW, 54, { r: 27, fill: 'rgba(246,210,122,0.12)', stroke: 'rgba(246,210,122,0.75)' });
    berlian(c, M + 34, y + 27, 11, C.gold);
    T(c, 'CAMP PROFILE', M + 58, y + 35, { size: 22, w: 'Bold', color: '#ffeab8' });
    T(c, 'H O N O R   O F   K I N G S', W - M - 30, y + 35, { size: 22, w: 'Bold', color: C.gold, align: 'right' });
  });
  cur += 54 + 14;

  // 2. header
  const hh = 252;
  add('header', M, cur, IW, hh, (c) => {
    glass(c, M, y, IW, hh, { ...GL, glow: 'rgba(246,210,122,0.22)' });
    const ax = M + 132, ay = y + hh / 2, ar = 88;
    c.save(); c.beginPath(); c.arc(ax, ay, ar, 0, 7); c.clip();
    if (data.avatar) cover(c, data.avatar, ax - ar, ay - ar, ar * 2, ar * 2);
    else { const g = c.createLinearGradient(ax - ar, ay - ar, ax + ar, ay + ar); g.addColorStop(0, '#223a86'); g.addColorStop(1, '#0a1230'); c.fillStyle = g; c.fillRect(ax - ar, ay - ar, ar * 2, ar * 2); pedang(c, ax, ay, 56, 0, C.gold); }
    c.restore();
    const rg = c.createLinearGradient(ax - ar, ay - ar, ax + ar, ay + ar); rg.addColorStop(0, '#fff2c0'); rg.addColorStop(0.5, C.gold2); rg.addColorStop(1, '#fff2c0');
    c.lineWidth = 7; c.strokeStyle = rg; c.beginPath(); c.arc(ax, ay, ar, 0, 7); c.stroke();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.arc(ax, ay, ar + 11, 0, 7); c.stroke();
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) berlian(c, ax + dx * (ar + 22), ay + dy * (ar + 22), 7, C.gold);
    if (data.regionIcon) { c.save(); c.beginPath(); c.arc(ax + ar * 0.74, ay + ar * 0.74, 27, 0, 7); c.fillStyle = '#0a1230'; c.fill(); c.clip(); contain(c, data.regionIcon, ax + ar * 0.74 - 22, ay + ar * 0.74 - 22, 44, 44); c.restore(); c.lineWidth = 3; c.strokeStyle = C.gold; c.beginPath(); c.arc(ax + ar * 0.74, ay + ar * 0.74, 27, 0, 7); c.stroke(); }
    const tx = M + 262, tw = IW - 262 - 26;
    const n = fitText(c, nama, tw, 54, 'Bold', 24); T(c, n.text, tx, y + 84, { size: n.size, w: 'Bold', color: '#fff' });
    const beda = data.characName && namaAman(data.characName, '') && namaAman(data.characName, '').toLowerCase() !== nama.toLowerCase();
    T(c, [beda ? `Karakter · ${namaAman(data.characName, '')}` : 'Pemain Honor of Kings', data.roleJobName].filter(Boolean).join('   ·   '), tx, y + 120, { size: 22, w: 'Med', color: C.dim });
    let cx = tx;
    cx += chip(c, 'OPENID', cx, y + 140, { size: 17, h: 40, fill: 'rgba(246,210,122,0.2)', stroke: C.gold, color: C.gold, pad: 14 }) + 10;
    const oid = fitText(c, String(data.openid ?? '-'), tw - (cx - tx), 24, 'Bold', 14); T(c, oid.text, cx, y + 168, { size: oid.size, w: 'Bold', color: '#e6efff' });
    if (hon?.location) { ikon(c, 'pin', tx + 14, y + 211, 15, C.gold); T(c, hon.location, tx + 38, y + 218, { size: 21, w: 'Med', color: '#bcd0ff' }); }
  });
  cur += hh + 14;

  // 3. honor
  if (hon && (hon.honorTitle || ada(hon.rank))) {
    const ph = 190;
    add('honor', M, cur, IW, ph, (c) => {
      glass(c, M, y, IW, ph, { ...GL, glow: 'rgba(246,210,122,0.2)' });
      lambang(c, M + 128, y + ph / 2 + 4, 84, ada(hon.rank) ? `#${nf(hon.rank)}` : '');
      const tx = M + 262;
      T(c, 'HONOR TITLE', tx, y + 52, { size: 18, w: 'Med', color: C.dim });
      const t = fitText(c, hon.honorTitle || 'Honor', IW - 262 - 28, 46, 'Bold', 22); T(c, t.text, tx, y + 100, { size: t.size, w: 'Bold', color: C.gold });
      let cx = tx; const cy = y + 122;
      for (const [icon, txt] of [['lane', hon.lane], ['hero', ada(hon.heroId) ? `Hero ID ${hon.heroId}` : ''], ['pin', hon.location]]) {
        if (!txt) continue; c.font = F(21, 'Bold'); const w = c.measureText(txt).width + 66;
        if (cx + w > M + IW - 20) break;
        glass(c, cx, cy, w, 46, { r: 23, fill: 'rgba(90,168,255,0.14)', stroke: 'rgba(90,168,255,0.6)' }); ikon(c, icon, cx + 26, cy + 23, 17, C.blue); T(c, txt, cx + 48, cy + 31, { size: 21, w: 'Bold', color: '#dbe9ff' }); cx += w + 10;
      }
    });
    cur += ph + 14;
  } else {
    add('honorKosong', M, cur, IW, 92, (c) => { glass(c, M, y, IW, 92, GL); T(c, 'Honor belum dipasang', M + 26, y + 40, { size: 24, w: 'Bold', color: C.gold }); T(c, 'Pemain tidak menampilkan gelar honor di profil Camp.', M + 26, y + 70, { size: 19, w: 'Reg', color: C.dim }); });
    cur += 106;
  }

  // 4. clan
  if (clans.length) {
    add('clanJudul', M, cur, IW, 44, (c) => { T(c, 'CLAN', M + 4, y + 32, { size: 26, w: 'Bold', color: C.gold }); T(c, `${data.clans.length} clan`, W - M - 4, y + 32, { size: 20, w: 'Med', color: C.dim, align: 'right' }); });
    cur += 54;
    clans.forEach((k, i) => {
      const rh = 100, yy = cur + i * (rh + 10);
      add(`clan${i}`, M, yy, IW, rh, (c) => {
        glass(c, M, yy, IW, rh, { ...GL, r: 16 });
        c.beginPath(); c.arc(M + 52, yy + rh / 2, 30, 0, 7); c.fillStyle = 'rgba(246,210,122,0.12)'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = C.gold; c.stroke(); ikon(c, 'clan', M + 52, yy + rh / 2, 30, C.gold);
        const nm = fitText(c, namaAman(`${k.prefix ? `[${k.prefix}] ` : ''}${k.name}`, 'Clan'), IW - 100 - 280, 28, 'Bold', 16); T(c, nm.text, M + 100, yy + 40, { size: nm.size, w: 'Bold', color: '#fff' });
        T(c, potong(k.location || 'Lokasi tidak diisi', 48), M + 100, yy + 70, { size: 19, w: 'Reg', color: C.dim });
        const mem = ada(k.memberCount) ? Number(k.memberCount) : null, mx = ada(k.maxMemberCount) && Number(k.maxMemberCount) > 0 ? Number(k.maxMemberCount) : null;
        const bw = 230, bx = W - M - 24 - bw;
        T(c, mem !== null ? `${nf(mem)}${mx ? ` / ${nf(mx)}` : ''} anggota` : '-', bx + bw, yy + 40, { size: 20, w: 'Bold', color: C.gold, align: 'right' });
        rr(c, bx, yy + 56, bw, 12, 6); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fill();
        if (mem !== null && mx) { rr(c, bx, yy + 56, Math.max(12, bw * Math.min(1, mem / mx)), 12, 6); const g = c.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, C.blue); g.addColorStop(1, C.gold); c.fillStyle = g; c.fill(); }
      });
    });
    cur += clans.length * 110;
    if (data.clans.length > clans.length) { add('clanSisa', M, cur, IW, 30, (c) => T(c, `… +${data.clans.length - clans.length} clan lain`, M + 6, y + 22, { size: 19, w: 'Med', color: C.dim })); cur += 34; }
    cur += 6;
  }

  // 5. posting Camp
  if (posts.length) {
    const sum = (k) => posts.reduce((n, p) => n + (Number(p[k]) || 0), 0);
    add('postJudul', M, cur, IW, 44, (c) => { T(c, 'POSTING CAMP', M + 4, y + 32, { size: 26, w: 'Bold', color: C.gold }); T(c, `${posts.length} terbaru`, W - M - 4, y + 32, { size: 20, w: 'Med', color: C.dim, align: 'right' }); });
    cur += 54;
    const g = 14, sw = (IW - g * 2) / 3, sh = 104;
    [['Posting', posts.length], ['Total like', sum('likes')], ['Komentar', sum('comments')]].forEach(([lbl, n], i) => {
      const x = M + i * (sw + g);
      add(`post${i}`, x, cur, sw, sh, (c) => { glass(c, x, y, sw, sh, GL); T(c, nf(n), x + sw / 2, y + 62, { size: 48, w: 'Bold', color: C.gold, align: 'center' }); T(c, lbl.toUpperCase(), x + sw / 2, y + 90, { size: 16, w: 'Med', color: C.dim, align: 'center' }); });
    });
    cur += sh + 14;
    const terbaru = posts.filter((p) => p.text || p.createdAt).slice(0, 3);
    terbaru.forEach((p, i) => {
      const rh = 82, yy = cur + i * (rh + 10);
      add(`isi${i}`, M, yy, IW, rh, (c) => {
        glass(c, M, yy, IW, rh, { ...GL, r: 14 }); c.fillStyle = C.gold; rr(c, M + 14, yy + 14, 6, rh - 28, 3); c.fill();
        const tt = fitText(c, namaAman(potong(p.text, 70), '') || '(posting tanpa teks)', IW - 36 - 210, 22, 'Med', 14); T(c, tt.text, M + 36, yy + 36, { size: tt.size, w: 'Med', color: '#fff' });
        T(c, `${tglID(p.createdAt) || '-'}  ·  ${nf(Number(p.likes) || 0)} like  ·  ${nf(Number(p.comments) || 0)} komentar`, M + 36, yy + 64, { size: 18, w: 'Reg', color: C.dim });
      });
    });
    cur += terbaru.length * 92 + 6;
  }

  // 6. footer
  const wib = wibStr(data.checkedAt ? new Date(data.checkedAt) : (opt.now || new Date()));
  const fy = cur, fh = 54;
  add('footer', M, fy, IW, fh, (c) => { T(c, `Honor of Kings · dicek ${wib} WIB`, M, fy + 30, { size: 22, w: 'Reg', color: C.dim }); if (wm) T(c, wm, W - M, fy + 30, { size: 24, w: 'Bold', color: C.gold, align: 'right' }); });
  cur += fh + 12;

  const H = Math.ceil(cur);
  const cv = createCanvas(W, H), ctx = cv.getContext('2d');
  drawBg(ctx, H, data);
  for (const fn of ops) fn(ctx);
  return { buffer: cv.toBuffer('image/jpeg', 92), width: W, height: H, boxes };
}

/** Hasil getCampPlayer() (Library/Stalk/hok.js) -> data poster. extra: { avatar, regionIcon } (Image, opsional). */
export function dariHok(profile, extra = {}) {
  const id = profile.identity || {};
  return {
    openid: profile.openid, nickname: id.nickname || id.characName, characName: id.characName, roleJobName: id.roleJobName,
    avatar: extra.avatar || null, regionIcon: extra.regionIcon || null,
    honor: profile.honor || id.honor || null, clans: profile.clans || [], posts: profile.posts || [], checkedAt: extra.checkedAt || new Date().toISOString(),
  };
}

export default { renderHokPoster, dariHok, cekTabrakan };
