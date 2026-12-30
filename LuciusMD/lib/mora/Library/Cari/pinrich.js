/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .pinrich — galeri Pinterest 50 gambar dalam SATU kartu rich (tap gambar = layar penuh, geser kiri/kanan),
// ditambah kartu tombol: pilih genre (1 ketuk), hasil lain, cari lagi (tinggal ketik).
// Ide awal: plugin `pinz` milik Reze MD (PutraMods). Versi Mora: 50 gambar, penyeimbang kolom, animasi halus, viewer geser,
// cache hasil supaya "Hasil Lain" cepat, dan sesi "cari lagi" tanpa mengetik prefix.
// Satu mesin saja: kartu galeri HTML (gambar ditanam di kartu). Gagal -> album 10 gambar.
// Pencarian memakai scraper Pinterest milik Library/Cari/pinterest.js (tanpa API key).
import { searchPins } from './pinterest.js';
import { FriendlyError } from '../Core/Jaringan/netutil.js';
import { esc, json, sendRichHtml } from '../Menu/Rich/richhtml.js';
import { sendBelow } from '../Core/listbtn.js';
import { withoutSaluran } from '../Core/saluran.js';
import { q, card } from '../Menu/ui.js';
import { db, save } from '../Core/database.js';

let sharp = null;
try { sharp = (await import('sharp')).default; } catch { /* tanpa sharp: kartu rich tidak bisa dibuat -> cadangan album */ }

export const COUNT = 50;                  // jumlah gambar per kartu
const POOL = 160;                         // gambar yang dicari sekali jalan (dipakai ulang untuk "Hasil Lain")
const BUDGET = 640_000;                   // batas total byte gambar di dalam satu kartu
const UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';
const SESSION_TTL = 3 * 60_000;
const CACHE_TTL = 15 * 60_000;

/* ---------- genre / pilihan cepat (tiap baris = 1 ketukan -> .pinrich <kata>) ---------- */
export const GENRES = [
  { title: '✨ Populer', rows: [
    ['🌸 Anime Aesthetic', 'anime aesthetic'], ['📱 Wallpaper HP', 'wallpaper hp aesthetic'], ['🖥️ Wallpaper PC', 'wallpaper pc 4k'],
    ['💞 PP Couple', 'pp couple aesthetic'], ['💬 Quotes', 'quotes aesthetic'], ['🌇 Langit Senja', 'langit senja aesthetic'],
    ['☕ Cafe Vibes', 'cafe aesthetic'], ['🌌 Galaxy', 'galaxy wallpaper'],
  ] },
  { title: '🎌 Anime & Game', rows: [
    ['🧑 Anime Boy', 'anime boy'], ['👧 Anime Girl', 'anime girl'], ['⚔️ Genshin Impact', 'genshin impact'],
    ['🎮 Mobile Legends', 'mobile legends'], ['🔥 Free Fire', 'free fire'], ['🍥 Naruto', 'naruto'],
    ['👹 Jujutsu Kaisen', 'jujutsu kaisen'], ['🏴‍☠️ One Piece', 'one piece'],
  ] },
  { title: '🎨 Gaya & Suasana', rows: [
    ['🖤 Dark Aesthetic', 'dark aesthetic'], ['🌿 Cottagecore', 'cottagecore'], ['🕹️ Pixel Art', 'pixel art'],
    ['🌃 Cyberpunk', 'cyberpunk'], ['💜 Neon', 'neon aesthetic'], ['🤍 Minimalis', 'minimalist wallpaper'],
    ['📼 Vintage', 'vintage aesthetic'], ['🎞️ Y2K', 'y2k aesthetic'],
  ] },
  { title: '🐾 Hewan & Alam', rows: [
    ['🐱 Kucing Lucu', 'kucing lucu'], ['🐶 Anjing', 'anjing lucu'], ['🐹 Capybara', 'capybara'],
    ['🌊 Laut & Pantai', 'ocean beach aesthetic'], ['🌲 Hutan', 'forest aesthetic'], ['🌺 Bunga', 'flower aesthetic'],
    ['🏔️ Gunung', 'mountain landscape'], ['🌧️ Hujan', 'rain aesthetic'],
  ] },
  { title: '🍜 Gaya Hidup', rows: [
    ['🍜 Makanan', 'food aesthetic'], ['🧁 Dessert', 'dessert aesthetic'], ['🚗 Mobil JDM', 'jdm car'],
    ['🏍️ Motor', 'motor modifikasi'], ['🛏️ Desain Kamar', 'room design aesthetic'], ['👕 Outfit', 'outfit ideas'],
    ['🎧 Setup Gaming', 'gaming setup'], ['✈️ Traveling', 'travel aesthetic'],
  ] },
];
const FLAT = GENRES.flatMap((g) => g.rows);
export const randomGenre = () => FLAT[Math.floor(Math.random() * FLAT.length)];

/** Baris untuk tombol single_select (id = perintah yang dijalankan saat diketuk). */
export function genreSections() {
  return GENRES.map((g) => ({ title: g.title, rows: g.rows.map(([label, query]) => ({ header: '', title: label.slice(0, 24), description: `Cari "${query}"`.slice(0, 72), id: `cmd:pinrich ${query}` })) }));
}

/* ---------- sesi "Cari Lagi": tinggal ketik kata kunci ---------- */
const sessions = new Map();   // "jid|pengirim" -> { until, armed, ids:Set }
const skey = (ctx) => `${ctx.jid}|${ctx.sender?.number || ctx.sender?.ids?.[0]}`;
const sweep = () => { const n = Date.now(); for (const [k, s] of sessions) if (s.until < n) sessions.delete(k); };

/** Catat pesan kartu yang dikirim (balasan ke pesan itu = pencarian baru) dan / atau aktifkan mode ketik langsung. */
export function touchSession(ctx, { ids = [], armed } = {}) {
  sweep();
  const k = skey(ctx);
  const s = sessions.get(k) || { ids: new Set(), armed: false };
  ids.filter(Boolean).forEach((i) => s.ids.add(i));
  if (typeof armed === 'boolean') s.armed = armed;
  s.until = Date.now() + SESSION_TTL;
  sessions.set(k, s);
}
export const stopSession = (ctx) => sessions.delete(skey(ctx));

/**
 * Dipanggil handler untuk pesan TANPA prefix.
 * - Balas (reply) kartu Pinrich dengan kata kunci  -> cari.
 * - Setelah menekan "🔎 Cari Lagi" (mode ketik aktif) -> pesan teks berikutnya = kata kunci.
 * return null (bukan urusan Pinrich) | { stop:true } | { text }
 */
export function consumePinrich(ctx) {
  if (ctx.cmd || ctx.selectedId) return null;
  const s = sessions.get(skey(ctx));
  if (!s) return null;
  if (s.until < Date.now()) { sessions.delete(skey(ctx)); return null; }
  const msg = ctx.m?.message || {};
  if (!(msg.conversation || msg.extendedTextMessage)) return null;   // hanya teks biasa
  const t = String(ctx.body || '').trim();
  if (!t || t.length > 60 || /https?:\/\/|\n/i.test(t)) return null;
  const replied = !!(ctx.quoted?.id && s.ids.has(ctx.quoted.id));
  if (!replied && !s.armed) return null;
  if (!replied && ctx.quoted) return null;                           // membalas pesan lain, bukan untuk Pinrich
  if (/^(batal|stop|selesai|cukup|keluar)$/i.test(t)) { sessions.delete(skey(ctx)); return { stop: true }; }
  if (!ctx.isGroup) s.until = Date.now() + SESSION_TTL;              // di chat pribadi tetap siap cari lagi
  else s.armed = false;                                              // di grup: sekali ketik saja (tidak mengganggu obrolan)
  return { text: t };
}

/* ---------- ambil & olah gambar ---------- */
const sizeUrl = (u, size) => String(u).replace(/\/(?:originals|\d+x(?:\d+)?)\//, `/${size}/`);
export const toOriginal = (u) => sizeUrl(u, 'originals');
export const isPinimg = (u) => /^https?:\/\/[^/]*pinimg\.com\//i.test(String(u));

async function grab(url, maxBytes = 4 * 1024 * 1024) {
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, referer: 'https://www.pinterest.com/' }, signal: AbortSignal.timeout(15_000) });
    if (!r.ok) return null;
    if (!String(r.headers.get('content-type') || '').startsWith('image/')) return null;
    const b = Buffer.from(await r.arrayBuffer());
    return b.length > 1500 && b.length <= maxBytes ? b : null;
  } catch { return null; }
}
async function grabThumb(url) { return (await grab(sizeUrl(url, '474x'))) || (await grab(sizeUrl(url, '236x'))) || (await grab(url)); }

async function mapPool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}

const TIERS = [{ w: 270, q: 58 }, { w: 236, q: 50 }, { w: 200, q: 42 }, { w: 170, q: 36 }];
async function encode(raws, tier) {
  return (await mapPool(raws, 6, async (r) => {
    try {
      const { data, info } = await sharp(r.buf, { failOn: 'none' }).rotate().resize({ width: tier.w, withoutEnlargement: true })
        .jpeg({ quality: tier.q, mozjpeg: true }).toBuffer({ resolveWithObject: true });
      return { url: r.url, buf: data, w: info.width, h: info.height };
    } catch { return null; }
  })).filter(Boolean);
}

/** Cari (pakai cache) -> { items: [{url, buf, w, h}], set, total } */
const cache = new Map();   // kata kunci -> { pool, at, used:Set }
async function poolFor(query, fresh) {
  const k = query.toLowerCase();
  const now = Date.now();
  for (const [kk, v] of cache) if (now - v.at > CACHE_TTL) cache.delete(kk);
  let c = cache.get(k);
  if (!c || fresh) {
    const urls = await searchPins(query, POOL);
    c = { pool: [...new Set(urls)], at: now, used: new Set(), set: 0 };
    cache.set(k, c);
  }
  return c;
}
const shuffle = (a) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

export async function fetchSet(query, { more = false } = {}) {
  let c = await poolFor(query, false);
  let left = c.pool.filter((u) => !c.used.has(u));
  if (more && left.length < 12) { c = await poolFor(query, true); left = c.pool.filter((u) => !c.used.has(u)); }
  if (!more && left.length < COUNT) { c.used.clear(); left = [...c.pool]; }    // pencarian baru = mulai dari awal
  if (!left.length) throw new FriendlyError('Gambar tidak ditemukan, coba kata kunci lain.');
  const cand = shuffle(left);
  const raws = [];
  for (let at = 0; at < cand.length && raws.length < COUNT; at += 24) {
    const part = cand.slice(at, at + 24);
    part.forEach((u) => c.used.add(u));
    const got = await mapPool(part, 8, async (u) => { const b = await grabThumb(u); return b ? { url: u, buf: b } : null; });
    for (const g of got) if (g && raws.length < COUNT) raws.push(g);
  }
  if (!raws.length) throw new FriendlyError('Gambar ditemukan, tetapi tidak ada yang berhasil dimuat. Coba lagi sebentar.');
  c.set += 1;
  return { raws, set: c.set, found: c.pool.length };
}

/** Kompres semua gambar sampai muat di satu kartu (turun bertahap, terakhir buang yang paling belakang). */
export async function fitCard(raws) {
  if (!sharp) throw new FriendlyError('Modul gambar (sharp) tidak tersedia di server bot ini.');
  let items = [];
  for (const t of TIERS) {
    items = await encode(raws, t);
    if (items.reduce((n, i) => n + i.buf.length, 0) <= BUDGET) return items;
  }
  let total = items.reduce((n, i) => n + i.buf.length, 0);
  while (items.length > 8 && total > BUDGET) total -= items.pop().buf.length;
  return items;
}

/** Sampul tombol: kolase 6 gambar (3x2) */
export async function collage(items) {
  if (!sharp || items.length < 3) return null;
  try {
    const W = 300, H = 210, pick = items.slice(0, 6);
    const tiles = await Promise.all(pick.map((i) => sharp(i.buf).resize(W, H, { fit: 'cover' }).toBuffer()));
    const base = sharp({ create: { width: W * 3, height: H * 2, channels: 3, background: '#14141c' } });
    return await base.composite(tiles.map((input, k) => ({ input, left: (k % 3) * W, top: Math.floor(k / 3) * H }))).jpeg({ quality: 82 }).toBuffer();
  } catch { return null; }
}

let BANNER = null;
/** Sampul bawaan (tanpa teks, gradasi + ikon pin) untuk kartu bantuan. */
export async function banner() {
  if (BANNER || !sharp) return BANNER;
  try {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="420" viewBox="0 0 900 420"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e60023"/><stop offset="0.55" stop-color="#7a2bd6"/><stop offset="1" stop-color="#1b2a6b"/></linearGradient></defs><rect width="900" height="420" fill="url(#g)"/><circle cx="130" cy="70" r="150" fill="#fff" fill-opacity="0.07"/><circle cx="790" cy="350" r="190" fill="#fff" fill-opacity="0.08"/><circle cx="450" cy="210" r="104" fill="#fff"/><path d="M450 130c-44 0-70 30-70 66 0 17 7 32 20 37 2 1 4 0 5-2l2-9c1-3 0-4-1-6-4-5-6-10-6-18 0-23 17-43 45-43 25 0 38 15 38 36 0 27-12 50-30 50-10 0-17-8-15-18 3-12 8-25 8-33 0-8-4-14-12-14-10 0-18 10-18 24 0 9 3 15 3 15l-12 51c-3 11-1 28 0 30 1 1 2 1 3 0 2-2 11-14 15-27l6-24c3 6 12 11 22 11 29 0 48-26 48-61 0-26-22-51-58-51z" fill="#e60023"/></svg>`;
    BANNER = await sharp(Buffer.from(svg), { density: 96 }).jpeg({ quality: 88 }).toBuffer();
  } catch { BANNER = null; }
  return BANNER;
}

/* ---------- kartu rich (HTML) ---------- */
const CSS = `*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
body{background:transparent;color:#f4f4f6;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;user-select:none;-webkit-user-select:none;overflow-x:hidden}
.card{width:100%;max-width:430px;margin:0 auto;position:relative;padding:12px;border-radius:22px;background:#121216;border:1px solid rgba(255,255,255,.08);box-shadow:0 8px 26px rgba(0,0,0,.45);overflow:hidden}
.hd{display:flex;align-items:center;gap:10px;padding:0 2px 11px}
.logo{width:34px;height:34px;flex:none;border-radius:50%;background:#e60023;display:flex;align-items:center;justify-content:center;font-size:16px}
.tt{flex:1;min-width:0}.tt b{display:block;font-size:14px;letter-spacing:.6px;line-height:1.2}.tt span{display:block;font-size:11.5px;color:#a8a8b3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
.cnt{flex:none;font-size:11px;font-weight:700;padding:6px 11px;border-radius:14px;background:#1f1f27;color:#e8e8ee;white-space:nowrap}
.scr{position:relative;height:480px;border-radius:16px;overflow:hidden;background:#0b0b0e}
.scr:after{content:"";position:absolute;left:0;right:0;bottom:0;height:34px;background:linear-gradient(transparent,#0b0b0e);pointer-events:none;z-index:3}
.gr{position:absolute;inset:0;overflow-y:auto;padding:6px;touch-action:pan-y;scroll-behavior:smooth;scrollbar-width:none}.gr::-webkit-scrollbar{display:none}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.cell{position:relative;border-radius:10px;overflow:hidden;cursor:pointer;background:linear-gradient(110deg,#17171d 30%,#25252f 50%,#17171d 70%);background-size:200% 100%;animation:sh 1.3s linear infinite,up .4s ease-out both;animation-delay:0s,calc(var(--i)*24ms);transition:transform .15s}
.cell:before{content:"";display:block;padding-top:133.33%}
.cell:active{transform:scale(.96)}
.cell img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;display:block;opacity:0;transition:opacity .4s}.cell img.ok{opacity:1}
.no{position:absolute;left:5px;bottom:5px;font:700 10px/1 monospace;padding:3px 6px;border-radius:8px;background:rgba(0,0,0,.6);color:#fff}
.end{text-align:center;font-size:11px;color:#7d7d89;padding:14px 0 56px}
@keyframes sh{to{background-position:-200% 0}}@keyframes up{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.gn{position:absolute;right:10px;z-index:5;width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(22,22,28,.92);color:#fff;font-size:13px;box-shadow:0 3px 10px rgba(0,0,0,.5);transition:transform .15s}.gn:active{transform:scale(.9)}.gn.u{bottom:54px}.gn.d{bottom:10px}
.fs{position:absolute;inset:0;z-index:20;display:none;flex-direction:column;background:#000}.fs.on{display:flex;animation:fi .22s}
@keyframes fi{from{opacity:0}to{opacity:1}}
.fbg{position:absolute;inset:-20px;width:calc(100% + 40px);height:calc(100% + 40px);object-fit:cover;filter:blur(28px) brightness(.4);transform:scale(1.15);z-index:0}
.fb{position:relative;z-index:2;flex:none;display:flex;align-items:center;gap:8px;padding:10px 12px;background:linear-gradient(rgba(0,0,0,.7),transparent)}
.pos{flex:1;text-align:center;font:700 12.5px monospace;letter-spacing:.6px}
.fbtn{width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.12);color:#fff;font-size:15px;display:flex;align-items:center;justify-content:center;flex:none;transition:transform .15s}.fbtn:active{transform:scale(.9)}.fbtn.dl{background:#e60023;border-color:#ff6b76}
.fsc{position:relative;z-index:1;flex:1;min-height:0;display:flex;overflow-x:auto;scroll-snap-type:x mandatory;touch-action:pan-x;scrollbar-width:none;-webkit-overflow-scrolling:touch}.fsc::-webkit-scrollbar{display:none}
.sl{flex:0 0 100%;scroll-snap-align:center;scroll-snap-stop:always;display:flex;align-items:center;justify-content:center;padding:2px 10px}
.sl img{max-width:100%;max-height:100%;object-fit:contain;border-radius:12px;box-shadow:0 10px 34px rgba(0,0,0,.6)}
.fn{position:absolute;z-index:6;top:50%;margin-top:-22px;width:42px;height:42px;border-radius:50%;border:1px solid rgba(255,255,255,.2);background:rgba(20,20,28,.7);color:#fff;font-size:18px;display:flex;align-items:center;justify-content:center;transition:transform .15s}.fn:active{transform:scale(.9)}.fn.l{left:8px}.fn.r{right:8px}
.ths{position:relative;z-index:2;flex:none;display:flex;gap:6px;overflow-x:auto;padding:8px 12px 10px;background:linear-gradient(transparent,rgba(0,0,0,.75));scrollbar-width:none}.ths::-webkit-scrollbar{display:none}
.th{flex:0 0 auto;width:40px;height:54px;border-radius:8px;overflow:hidden;border:2px solid transparent;opacity:.5;transition:opacity .2s,border-color .2s}.th img{width:100%;height:100%;object-fit:cover;display:block}.th.on{opacity:1;border-color:#ff4d5e}
.toast{position:absolute;left:50%;bottom:78px;transform:translateX(-50%) translateY(14px);background:rgba(25,25,32,.97);border:1px solid rgba(255,255,255,.1);padding:9px 15px;border-radius:13px;font-size:11.5px;opacity:0;transition:all .28s;z-index:40;pointer-events:none;max-width:90%;text-align:center}.toast.show{opacity:1;transform:translateX(-50%) translateY(0)}`;

const JS = `(function(){
var L=D.l,O=D.o,N=L.length,P=D.p,CUR=0,built=false,tT=null,sT=null;
function $(i){return document.getElementById(i)}
var gr=$("gr"),fs=$("fs"),fsc=$("fsc"),ths=$("ths"),pos=$("pos"),toastEl=$("toast"),fbg=$("fbg");
function toast(t){toastEl.textContent=t;toastEl.className="toast show";clearTimeout(tT);tT=setTimeout(function(){toastEl.className="toast"},2800)}
function fb(t,m){try{var a=document.createElement("textarea");a.value=t;a.style.cssText="position:fixed;opacity:0;top:0";document.body.appendChild(a);a.focus();a.select();var ok=document.execCommand("copy");document.body.removeChild(a);toast(ok?m:"Gagal menyalin, tahan teks lalu salin")}catch(x){toast("Gagal menyalin")}}
function copy(t,m){try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(function(){toast(m)},function(){fb(t,m)});return}}catch(x){}fb(t,m)}
var imgs=document.querySelectorAll(".cell img");
for(var i=0;i<imgs.length;i++){(function(im){function ok(){im.className="ok"}if(im.complete&&im.naturalWidth)ok();else{im.addEventListener("load",ok);im.addEventListener("error",ok)}})(imgs[i])}
gr.addEventListener("click",function(e){var t=e.target;while(t&&t!==gr&&!(t.className&&String(t.className).indexOf("cell")>-1))t=t.parentNode;if(t&&t!==gr)openFs(parseInt(t.getAttribute("data-i"),10))});
$("gu").addEventListener("click",function(){gr.scrollBy({top:-Math.round(gr.clientHeight*.8),behavior:"smooth"})});
$("gd").addEventListener("click",function(){gr.scrollBy({top:Math.round(gr.clientHeight*.8),behavior:"smooth"})});
function W(){return fsc.clientWidth||320}
function srcOf(k){var s=document.querySelector('.cell[data-i="'+k+'"] img');return s?s.src:""}
function build(){if(built)return;built=true;for(var k=0;k<N;k++){var s=document.createElement("div");s.className="sl";var im=document.createElement("img");im.src=srcOf(k);im.alt="";s.appendChild(im);fsc.appendChild(s);var t=document.createElement("div");t.className="th";t.setAttribute("data-k",k);var ti=document.createElement("img");ti.src=srcOf(k);ti.alt="";t.appendChild(ti);ths.appendChild(t)}}
function upd(){pos.textContent=(CUR+1)+" / "+N;fbg.src=srcOf(CUR);var all=ths.children;for(var k=0;k<all.length;k++){all[k].className=k===CUR?"th on":"th"}var a=all[CUR];if(a){ths.scrollTo({left:a.offsetLeft-ths.clientWidth/2+a.offsetWidth/2,behavior:"smooth"})}}
function jump(i){fsc.style.scrollSnapType="none";fsc.scrollLeft=i*W();setTimeout(function(){fsc.style.scrollSnapType=""},40)}
function openFs(i){if(i<0||i>=N)return;build();CUR=i;fs.className="fs on";requestAnimationFrame(function(){jump(i);upd()})}
function closeFs(){fs.className="fs"}
function go(n){if(n<0)n=N-1;if(n>=N)n=0;fsc.scrollTo({left:n*W(),behavior:"smooth"})}
fsc.addEventListener("scroll",function(){clearTimeout(sT);sT=setTimeout(function(){var k=Math.round(fsc.scrollLeft/W());if(k<0)k=0;if(k>=N)k=N-1;if(k!==CUR){CUR=k;upd()}},70)});
ths.addEventListener("click",function(e){var t=e.target;while(t&&t!==ths&&!(t.className&&String(t.className).indexOf("th")>-1))t=t.parentNode;if(t&&t!==ths)go(parseInt(t.getAttribute("data-k"),10))});
$("fx").addEventListener("click",closeFs);$("fp").addEventListener("click",function(){go(CUR-1)});$("fnx").addEventListener("click",function(){go(CUR+1)});
$("flk").addEventListener("click",function(){copy(O[CUR]||L[CUR],"🔗 Link gambar tersalin")});
$("fdl").addEventListener("click",function(){copy(P+"pinsave "+(O[CUR]||L[CUR]),"✅ Tersalin! Tempel di chat lalu kirim untuk simpan HD")});
})();`;

/** HTML kartu galeri. items: [{url, buf, w, h}] */
export function buildHtml(query, items, { prefix = '.', set = 1 } = {}) {
  const cells = items.map((it, i) => `<div class="cell" data-i="${i}" style="--i:${Math.min(i, 14)}"><img src="data:image/jpeg;base64,${it.buf.toString('base64')}" alt=""><span class="no">${i + 1}</span></div>`).join('');
  const data = { q: query, p: prefix, l: items.map((i) => i.url), o: items.map((i) => toOriginal(i.url)) };
  return `<style>${CSS}</style><div class="card">
<div class="hd"><div class="logo">📌</div><div class="tt"><b>PINRICH</b><span>${esc(query)}</span></div><div class="cnt">${items.length} gambar${set > 1 ? ` · set ${set}` : ''}</div></div>
<div class="scr"><div class="gr" id="gr"><div class="grid">${cells}</div><div class="end">— ${items.length} gambar · ketuk untuk memperbesar —</div></div>
<button class="gn u" id="gu">▲</button><button class="gn d" id="gd">▼</button></div>
<div class="fs" id="fs"><img class="fbg" id="fbg" alt=""><div class="fb"><button class="fbtn" id="fx">←</button><div class="pos" id="pos">1 / ${items.length}</div><button class="fbtn" id="flk">🔗</button><button class="fbtn dl" id="fdl">⬇️</button></div>
<div class="fsc" id="fsc"></div><button class="fn l" id="fp">‹</button><button class="fn r" id="fnx">›</button><div class="ths" id="ths"></div></div>
<div class="toast" id="toast"></div></div><script>var D=${json(data)};${JS}</script>`;
}

/* ---------- kirim hasil lengkap: kartu rich + kartu tombol ---------- */
const MORE = '~';   // awalan teks tersembunyi: "Hasil Lain" (.pinrich ~kata)

export async function runPinrich(ctx, query, { more = false } = {}) {
  const { raws, set, found } = await fetchSet(query, { more });
  const items = await fitCard(raws);
  if (!items.length) throw new FriendlyError('Gambar gagal diproses. Coba lagi sebentar.');
  const ids = [];
  let rich = false;
  try {
    const html = buildHtml(query, items, { prefix: ctx.prefix || '.', set });
    const sent = await withoutSaluran(() => sendRichHtml(ctx.sock, ctx.jid, html, { type: 'foa', title: `📌 Pinrich: ${query}` }));
    if (sent?.key?.id) ids.push(sent.key.id);
    rich = true;
  } catch (e) { console.log('[PINRICH] kartu rich gagal, kirim album:', e?.message || e); }

  if (!rich) {   // cadangan: album 10 gambar penuh
    const { pullAll, sendAlbum } = await import('./pinterest.js');
    const bufs = await pullAll(items.slice(0, 10).map((i) => i.url));
    if (bufs.length) await sendAlbum(ctx.sock, ctx.jid, bufs, { caption: q([`「 PINRICH 」`, `✦ 📌 ${query}`, `◇ ${bufs.length} gambar (kartu galeri tidak didukung di HP ini)`]), quoted: ctx.m });
  }

  return { count: items.length, rich };
}

/** Bantuan singkat (teks polos, tanpa tombol / sesi). */
export async function sendHelp(ctx) {
  const p = ctx.prefix || '.';
  await ctx.reply(card('PINRICH', ['✦ Galeri Pinterest 50 gambar dalam 1 kartu', `◇ Ketik: ${p}pinrich <kata kunci>`, `◇ Contoh: ${p}pinrich wallpaper pc`, '◇ Ketuk gambar = layar penuh, geser kiri / kanan']));
}

/** Teks .pinrich -> { query, more, random } */
export function parseInput(text) {
  let t = String(text || '').trim();
  if (t === '^') { const [, k] = randomGenre(); return { query: k, more: false, random: true }; }
  let more = false;
  if (t.startsWith(MORE)) { more = true; t = t.slice(1).trim(); }
  return { query: t.replace(/\s*\|\s*\d+\s*$/, '').slice(0, 100), more, random: false };
}
