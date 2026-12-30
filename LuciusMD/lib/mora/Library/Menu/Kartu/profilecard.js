/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Kartu profil Mora MD — 3 model (gaya biru-lavender berpetak + hexagon tetap sama):
//   1 = Portrait klasik 900x1240 · 2 = Kotak 1:1 1080x1080 · 3 = Lebar 16:9 1280x720
// Hanya membuat string SVG; diubah ke PNG oleh Library/Core/userSystem.js (sharp).
export const PROFILE_MODELS = {
  1: { label: 'Portrait', ratio: '2:3', desc: 'Kartu tegak klasik', w: 900, h: 1364 },
  2: { label: 'Kotak', ratio: '1:1', desc: 'Kartu persegi 1:1', w: 1080, h: 1080 },
  3: { label: 'Lebar', ratio: '16:9', desc: 'Kartu lebar 16:9', w: 1280, h: 720 },
};

const SANS = 'Poppins,sans-serif', SERIF = 'Lora,serif';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => new Intl.NumberFormat('id-ID').format(Math.max(0, Number(n) || 0));
const len = (s) => [...String(s ?? '')].length;
const fit = (s, maxW, base, k = 0.6, min = 15) => Math.max(min, Math.min(base, Math.floor(maxW / Math.max(1, len(s) * k))));

/** Bungkus teks jadi maksimal `maxLines` baris (perkiraan lebar karakter). */
function wrap(text, maxW, size, maxLines, k = 0.55) {
  const per = Math.max(6, Math.floor(maxW / (size * k)));
  const out = []; let line = '';
  const push = () => { if (line) out.push(line); line = ''; };
  for (const word of String(text ?? '').replace(/\s+/g, ' ').trim().split(' ')) {
    if (!word) continue;
    if (len(word) > per) { push(); const cs = [...word]; for (let i = 0; i < cs.length; i += per) out.push(cs.slice(i, i + per).join('')); continue; }
    if (len(`${line} ${word}`.trim()) <= per) line = `${line} ${word}`.trim(); else { push(); line = word; }
  }
  push();
  if (out.length > maxLines) { const cut = out.slice(0, maxLines); const last = [...cut[maxLines - 1]]; cut[maxLines - 1] = `${last.slice(0, Math.max(1, per - 1)).join('').trimEnd()}…`; return cut; }
  return out.length ? out : [''];
}

const hex = (cx, cy, r) => `M${cx} ${cy - r}L${+(cx + r * 0.866).toFixed(1)} ${+(cy - r / 2).toFixed(1)}V${+(cy + r / 2).toFixed(1)}L${cx} ${cy + r}L${+(cx - r * 0.866).toFixed(1)} ${+(cy + r / 2).toFixed(1)}V${+(cy - r / 2).toFixed(1)}Z`;

const BADGE = { OWNER: ['#f5b93d', '#a86a00'], ADMIN: ['#ff6b81', '#b3203f'], PARTNER: ['#b69aff', '#6842c8'], 'ADMIN GROUP': ['#55c9a5', '#16846b'], MEMBER: ['#829ce0', '#46599c'] };

/* ---------- potongan gambar yang dipakai ulang ---------- */
const defs = (W, H, hexCx, hexCy, hexR) => `<defs>
<linearGradient id="bg" x2="0" y2="1"><stop stop-color="#fdfdff"/><stop offset="1" stop-color="#e6ecfc"/></linearGradient>
<linearGradient id="xp"><stop stop-color="#6f87d6"/><stop offset="1" stop-color="#c4a1f5"/></linearGradient>
<pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke="#b7c4ee" stroke-width="1" opacity=".75"/></pattern>
<clipPath id="hexClip"><path d="${hex(hexCx, hexCy, hexR - 6)}"/></clipPath>
<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8"/></filter>
</defs><rect width="${W}" height="${H}" fill="url(#bg)"/><rect width="${W}" height="${H}" fill="url(#grid)"/>`;

/** Kotak gaya HUD: bayangan keras, garis biru, siku di keempat sudut. */
const card = (x, y, w, h) => `<rect x="${x + 6}" y="${y + 6}" width="${w}" height="${h}" fill="#7f95dc" opacity=".16"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" fill-opacity=".92" stroke="#7f95dc" stroke-width="2"/><g fill="none" stroke="#5b72c4" stroke-width="4"><path d="M${x - 2} ${y + 16}V${y - 2}H${x + 16}"/><path d="M${x + w - 16} ${y - 2}H${x + w + 2}V${y + 16}"/><path d="M${x + w + 2} ${y + h - 16}V${y + h + 2}H${x + w - 16}"/><path d="M${x + 16} ${y + h + 2}H${x - 2}V${y + h - 16}"/></g>`;
const label = (x, y, t, size = 16) => `<rect x="${x}" y="${y - size * 0.72}" width="${size * 0.5}" height="${size * 0.5}" fill="#7f95dc" transform="rotate(45 ${x + size * 0.25} ${y - size * 0.47})"/><text x="${x + size * 0.95}" y="${y}" font-family="${SANS}" font-size="${size}" font-weight="600" letter-spacing="1.2" fill="#7b86b0">${t}</text>`;

/** Hexagon foto + hiasan khas gender (cewek: pita & mutiara, cowok: segitiga & bulan sabit). */
function avatar(cx, cy, r, uri, isF) {
  const s = r / 160, edge = isF ? '#a9bdf0' : '#6caee9';
  const deco = isF
    ? '<g fill="#b9c7ef" stroke="#879ed8" stroke-width="2"><path d="M320 352q-54-55-74-8q-8 40 74 8m0 0q40-65 66-24q16 38-66 24"/><circle cx="278" cy="356" r="8" fill="#fff"/><circle cx="294" cy="374" r="6" fill="#fff"/></g><g fill="#fff" stroke="#a3b7e9" stroke-width="2"><circle cx="334" cy="535" r="12"/><circle cx="354" cy="552" r="9"/><circle cx="570" cy="370" r="8"/></g>'
    : '<g fill="#69b9f3" stroke="#e6f7ff" stroke-width="2"><path d="M320 340l-18-42 42 22zM580 520l30 24-42 4zM355 292l12-30 12 34z"/></g><path d="M558 554a22 22 0 1 0 24 24a18 18 0 1 1-24-24" fill="#ffc44d" stroke="#263b70" stroke-width="4"/>';
  const bx = cx - r * 0.866, by = cy - r, bw = r * 1.732, bhh = r * 2;
  return `<path d="${hex(cx, cy, r + 14)}" fill="#8fa6e8" opacity=".35" filter="url(#soft)"/><path d="${hex(cx, cy, r + 12)}" fill="#fff" stroke="#c9d5f6" stroke-width="3"/><path d="${hex(cx, cy, r)}" fill="#fff" stroke="${edge}" stroke-width="12"/>
<g clip-path="url(#hexClip)">${uri ? `<image href="${uri}" x="${bx}" y="${by}" width="${bw}" height="${bhh}" preserveAspectRatio="xMidYMid slice"/>` : `<rect x="${bx}" y="${by}" width="${bw}" height="${bhh}" fill="#d7e1f8"/><circle cx="${cx}" cy="${cy - r * 0.15}" r="${r * 0.34}" fill="#9eafd9"/><path d="M${cx - r * 0.6} ${cy + r * 0.9}q${r * 0.05}-${r * 0.75} ${r * 0.6}-${r * 0.75}t${r * 0.6} ${r * 0.75}" fill="#9eafd9"/>`}</g>
<path d="${hex(cx, cy, r - 6)}" fill="none" stroke="#fff" stroke-width="3" opacity=".9"/><g transform="translate(${cx} ${cy}) scale(${s}) translate(-450 -460)">${deco}</g>`;
}

/** Hexagon level. */
function levelHex(cx, cy, r, lv) {
  const ns = Math.round(r * (len(lv) > 3 ? 0.5 : len(lv) > 2 ? 0.62 : 0.78));
  return `<path d="${hex(cx, cy, r + 9)}" fill="none" stroke="#a8b9eb" stroke-width="2" stroke-dasharray="6 5"/><path d="${hex(cx, cy, r)}" fill="#7f95dc" stroke="#fff" stroke-width="3"/><path d="${hex(cx, cy, r - 9)}" fill="none" stroke="#fff" stroke-width="1.5" opacity=".5"/><text x="${cx}" y="${cy - r * 0.34}" font-family="${SERIF}" font-size="${Math.round(r * 0.28)}" fill="#fff" opacity=".95" text-anchor="middle">LV</text><text x="${cx}" y="${cy + r * 0.5}" font-family="${SANS}" font-size="${ns}" font-weight="700" fill="#fff" text-anchor="middle">${lv}</text>`;
}

/** Dua lencana: peran + gender, rata tengah (align 'c') atau rata kiri (align 'l'). */
function pills(x, y, badge, gender, align) {
  const b = BADGE[badge] || BADGE.MEMBER, g = gender === 'P' ? '♀ Perempuan' : '♂ Laki-laki';
  const w1 = Math.max(130, len(badge) * 14 + 56), w2 = Math.max(150, len(g) * 11 + 40), gap = 14, h = 42;
  const x1 = align === 'c' ? x - (w1 + w2 + gap) / 2 : x, x2 = x1 + w1 + gap;
  return `<rect x="${x1}" y="${y}" width="${w1}" height="${h}" rx="21" fill="${b[0]}"/><rect x="${x1 + 3}" y="${y + 3}" width="${w1 - 6}" height="${h - 6}" rx="18" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.5"/><text x="${x1 + w1 / 2}" y="${y + 28}" font-family="${SANS}" font-size="18" font-weight="700" fill="#fff" text-anchor="middle">✦ ${esc(badge)}</text><rect x="${x2}" y="${y}" width="${w2}" height="${h}" rx="21" fill="#fff" stroke="#bdc9e8" stroke-width="2"/><text x="${x2 + w2 / 2}" y="${y + 28}" font-family="${SANS}" font-size="17" fill="#46547f" text-anchor="middle">${g}</text>`;
}

/** Kotak XP: label, batang berpetak, knob. */
function xpBox(x, y, w, h, d) {
  const bh = h >= 90 ? 18 : 14, bx = x + 28, bw = w - 56, by = y + h - bh - (h >= 70 ? 18 : 12), fw = Math.max(d.pct > 0 ? bh : 0, bw * d.pct / 100), ls = h >= 90 ? 20 : h >= 70 ? 18 : 16, ty = y + (h >= 90 ? 34 : h >= 70 ? 29 : 24);
  const ticks = Array.from({ length: 9 }, (_, i) => `<path d="M${bx + bw * (i + 1) / 10} ${by + 3}v${bh - 6}"/>`).join('');
  return `${card(x, y, w, h)}<text x="${bx}" y="${ty}" font-family="${SANS}" font-size="${ls}" font-weight="700" fill="#3d4a7a">XP ${d.cur} / ${d.xpPer}</text><text x="${x + w - 28}" y="${ty}" font-family="${SANS}" font-size="${ls - 3}" fill="#7b86b0" text-anchor="end">${d.need} XP lagi ke Lv.${d.lv + 1}</text><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="${bh / 2}" fill="#dce2f2"/>${fw ? `<rect x="${bx}" y="${by}" width="${fw}" height="${bh}" rx="${bh / 2}" fill="url(#xp)"/><circle cx="${bx + fw - (fw > bh ? bh / 2 : 0)}" cy="${by + bh / 2}" r="5" fill="#fff" opacity=".9"/>` : ''}<g stroke="#fff" stroke-width="2" opacity=".7">${ticks}</g>`;
}

// ikon digambar di sekitar titik (0,0), lalu digeser & diskalakan oleh stat()
const star = (r) => Array.from({ length: 10 }, (_, i) => { const rr = i % 2 ? r * 0.45 : r, an = -Math.PI / 2 + i * Math.PI / 5; return `${(rr * Math.cos(an)).toFixed(1)},${(rr * Math.sin(an)).toFixed(1)}`; }).join(' ');
const icons = {
  coin: '<circle r="22" fill="#f5b93d" stroke="#a86a00" stroke-width="3"/><circle r="14" fill="none" stroke="#fff" stroke-width="2.5" opacity=".8"/><path d="M-3-8h6v16h-6z" fill="#fff" opacity=".9"/>',
  next: `<path d="${hex(0, 0, 24)}" fill="#7f95dc" stroke="#5b72c4" stroke-width="3"/><path d="M-9 4L0-7L9 4M-9 12L0 1L9 12" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
  age: '<circle r="22" fill="#b9c7ef" stroke="#7f95dc" stroke-width="3"/><circle cy="-5" r="7" fill="#fff"/><path d="M-12 14q12-20 24 0z" fill="#fff"/>',
  rank: `<circle r="22" fill="#c4a1f5" stroke="#6842c8" stroke-width="3"/><polygon points="${star(12)}" fill="#fff"/>`,
  xp: '<circle r="22" fill="#7f95dc" stroke="#5b72c4" stroke-width="3"/><path d="M3-14L-8 3H-1L-4 14L8-3H1Z" fill="#fff"/>',
  date: '<rect x="-17" y="-16" width="34" height="32" rx="5" fill="#fff" stroke="#5b72c4" stroke-width="3"/><rect x="-17" y="-16" width="34" height="11" rx="4" fill="#7f95dc"/><circle cx="-7" cy="5" r="3" fill="#7f95dc"/><circle cx="3" cy="5" r="3" fill="#7f95dc"/><circle cx="-7" cy="12" r="0" fill="#7f95dc"/>',
};
function stat(x, y, w, h, title, value, icon) {
  const s = h >= 90 ? 1 : h >= 80 ? 0.9 : 0.78, vs = fit(value, w - 36 - 52 * s - 12, Math.min(34, Math.round(h * 0.4)), 0.62, 14);
  return `${card(x, y, w, h)}${label(x + 24, y + Math.round(h * 0.34), title, h >= 80 ? 15 : 14)}<text x="${x + 24}" y="${y + h - Math.round(h * 0.2)}" font-family="${SANS}" font-size="${vs}" font-weight="700" fill="#3d4a7a">${esc(value)}</text><g transform="translate(${x + w - 24 - 24 * s} ${y + h / 2 + 4}) scale(${s})">${icons[icon]}</g>`;
}
/** Enam kotak data: baris 1 = MONEY · NEXT LEVEL · UMUR ; baris 2 = PERINGKAT · TOTAL XP · TERDAFTAR. */
function stats6(x, y, w, h, gap, d) {
  const cw = (w - gap * 2) / 3, c = (i) => x + (cw + gap) * i, y2 = y + h + gap;
  return stat(c(0), y, cw, h, 'MONEY', fmt(d.money), 'coin') + stat(c(1), y, cw, h, 'NEXT LEVEL', d.lv + 1, 'next') + stat(c(2), y, cw, h, 'UMUR', `${d.age} th`, 'age')
    + stat(c(0), y2, cw, h, 'PERINGKAT', d.rankText, 'rank') + stat(c(1), y2, cw, h, 'TOTAL XP', fmt(d.totalXp), 'xp') + stat(c(2), y2, cw, h, 'TERDAFTAR', d.regDate, 'date');
}

function bioBox(x, y, w, h, bio, size, maxLines) {
  const lines = wrap(bio, w - 56, size, maxLines);
  return `${card(x, y, w, h)}${label(x + 24, y + 32, 'BIO DATA', 15)}${lines.map((l, i) => `<text x="${x + 28}" y="${y + 62 + i * size * 1.36}" font-family="${SANS}" font-size="${size}" fill="#3d4a7a">${esc(l)}</text>`).join('')}`;
}

function brand(x, y, size, anchor = 'middle') {
  const tw = size * 0.62 * 8, c = size / 34;
  const cx = anchor === 'middle' ? x - tw / 2 - 14 : anchor === 'end' ? x - tw - 26 : x;
  const crown = `<path transform="translate(${cx - 24 * c} ${y - 4 * c}) scale(${c})" d="M0 0L-2-20L9-9L16-24L23-9L34-20L32 0Z" fill="#7f95dc" stroke="#5b72c4" stroke-width="2" stroke-linejoin="round"/>`;
  const tx = anchor === 'middle' ? x + 18 * c : anchor === 'end' ? x : x + 40 * c;
  return `${crown}<text x="${tx}" y="${y}" font-family="${SERIF}" font-size="${size}" font-weight="700" fill="#7f95dc" text-anchor="${anchor}">Mora MD</text>`;
}

/** Hiasan kecil di ruang kosong (bulan + kelopak untuk cowok, mutiara + pita untuk cewek). */
function motif(x, y, isF, flip = 1) {
  const g = isF
    ? '<g fill="none" stroke="#9eb2e7" stroke-width="3"><path d="M-40 20Q0-30 44 28"/></g><g fill="#fff" stroke="#8ea5df" stroke-width="2"><circle cx="-34" cy="26" r="13"/><circle cx="-2" cy="-2" r="10"/><circle cx="34" cy="26" r="9"/></g><g fill="#b9c7ef"><path d="M0-34q-24-34 0-40q24 6 0 40m0 0q34-22 40 0q-6 24-40 0"/></g>'
    : '<g fill="#8eb7eb"><path d="M-52 28q18-48 50-16q-18 36-50 16m26 6q44-28 52 4q-32 22-52-4"/></g><path d="M18-10a24 24 0 1 0 27 28a20 20 0 1 1-27-28" fill="#f4f8ff" stroke="#8eb7eb" stroke-width="2"/>';
  return `<g transform="translate(${x} ${y}) scale(${flip} 1)" opacity=".95">${g}</g>`;
}

/* ---------- 3 model ---------- */
function model1(d) {
  const W = 900, H = 1364, cx = 450, cy = 250, r = 185, isF = d.gender === 'P';
  const nameS = fit(d.name, 780, 60, 0.6, 24), tagS = fit(d.tagline, 780, 26, 0.5, 15);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs(W, H, cx, cy, r)}
${motif(125, 360, isF)}${motif(785, 390, isF, -1)}${avatar(cx, cy, r, d.avatarUri, isF)}${levelHex(770, 150, 66, d.lv)}
<text x="${cx}" y="530" font-family="${SERIF}" font-size="${nameS}" font-weight="700" fill="#3d4a7a" text-anchor="middle">${esc(d.name)}</text>
${pills(cx, 558, d.badge, d.gender, 'c')}
<text x="${cx}" y="650" font-family="${SERIF}" font-size="${tagS}" font-style="italic" fill="#7b86b0" text-anchor="middle">// ${esc(d.tagline)}</text>
${xpBox(34, 688, 832, 104, d)}
${stats6(34, 820, 832, 120, 18, d)}
${bioBox(34, 1106, 832, 178, d.bio, 24, 3)}
${brand(cx, 1338, 32)}</svg>`;
}

function model2(d) {
  const W = 1080, H = 1080, cx = 540, cy = 185, r = 140, isF = d.gender === 'P';
  const nameS = fit(d.name, 900, 56, 0.6, 24), tagS = fit(d.tagline, 900, 24, 0.5, 15);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs(W, H, cx, cy, r)}
${motif(170, 270, isF)}${motif(915, 300, isF, -1)}${avatar(cx, cy, r, d.avatarUri, isF)}${levelHex(910, 130, 58, d.lv)}
<text x="${cx}" y="398" font-family="${SERIF}" font-size="${nameS}" font-weight="700" fill="#3d4a7a" text-anchor="middle">${esc(d.name)}</text>
${pills(cx, 418, d.badge, d.gender, 'c')}
<text x="${cx}" y="500" font-family="${SERIF}" font-size="${tagS}" font-style="italic" fill="#7b86b0" text-anchor="middle">// ${esc(d.tagline)}</text>
${xpBox(40, 528, 1000, 96, d)}
${stats6(40, 646, 1000, 100, 18, d)}
${bioBox(40, 882, 1000, 128, d.bio, 23, 2)}
${brand(cx, 1056, 28)}</svg>`;
}

// Model 3 (16:9): hexagon foto di kiri tengah · semua informasi di kanan · watermark di bawah tengah.
function model3(d) {
  const W = 1280, H = 720, isF = d.gender === 'P', cx = 230, cy = 250, r = 150, x0 = 450, w = 790;
  const nameS = fit(d.name, w, 48, 0.6, 22), tagS = fit(d.tagline, w, 21, 0.5, 14);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs(W, H, cx, cy, r)}
${avatar(cx, cy, r, d.avatarUri, isF)}${levelHex(cx, 498, 54, d.lv)}${motif(cx, 632, isF)}
<text x="${x0}" y="98" font-family="${SERIF}" font-size="${nameS}" font-weight="700" fill="#3d4a7a">${esc(d.name)}</text>
${pills(x0, 118, d.badge, d.gender, 'l')}
<text x="${x0}" y="196" font-family="${SERIF}" font-size="${tagS}" font-style="italic" fill="#7b86b0">// ${esc(d.tagline)}</text>
${xpBox(x0, 222, w, 90, d)}
${stats6(x0, 336, w, 90, 16, d)}
${bioBox(x0, 556, w, 108, d.bio, 20, 2)}
${brand(640, 702, 22)}</svg>`;
}

/** d = { name, tagline, bio, gender('L'|'P'), age, badge, lv, cur, need, pct, xpPer, money, totalXp, rankText, regDate, avatarUri } */
export function profileSvg(model, d) {
  const data = { ...d, name: String(d.name ?? ''), tagline: String(d.tagline ?? ''), bio: String(d.bio ?? ''), age: d.age ?? '-', totalXp: d.totalXp ?? 0, rankText: d.rankText ?? '-', regDate: d.regDate ?? '-' };
  return ({ 1: model1, 2: model2, 3: model3 }[Number(model)] || model1)(data);
}
