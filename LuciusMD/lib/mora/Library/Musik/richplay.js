import { ASSETS_DIR } from '../Core/paths.js';
/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Musik/richplay.js — kartu RICH untuk .play2: tema scrapbook Mora, foto sampul, lirik yang mengikuti detik lagu, playlist 1-3 lagu.
// Mode audio sama dengan menu rich (settings.richMusic / config.menu.rich.music.mode):
//   audio lagu penuh disematkan di kartu (dikecilkan ke batas playKB) + lirik berjalan | off = kartu saja.
// Lirik: LRCLIB (berpenanda waktu = sinkron). Tanpa penanda waktu, baris dibagi rata sepanjang lagu (perkiraan).
// Aturan WhatsApp rich HTML: JS lama (var / function, tanpa arrow / template literal di sisi klien), halaman statis, tinggi tetap 600px.
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import config from '../Core/config.js';
import S from '../Core/setting.js';
import { FriendlyError } from '../Core/Jaringan/netutil.js';
import { richImageFile, menuImage } from '../Core/assets.js';
import { settings } from '../Core/settings.js';
import { json } from '../Menu/Rich/richhtml.js';
import { THEMES } from '../Menu/Rich/richmenu-view.js';
import { download as httpGet } from './theresav.js';   // unduh HTTP biasa (sampul); API key hanya terkirim bila host-nya Theresav
import { download as dlSite } from '../Downloader/unduh.js';   // mesin .spotify: sumber MP3 gratis

let sharp = null;
try { sharp = (await import('sharp')).default; } catch { /* tanpa sharp: sampul dipakai apa adanya bila kecil */ }

/** Mode audio kartu play2: sama dengan menu rich. */
export const playMode = () => {
  const m = String(settings.richMusic || config.menu?.rich?.music?.mode || 'embed').toLowerCase();
  return ['embed', 'vn', 'off'].includes(m) ? m : 'embed';
};
/** Jatah KB audio per lagu: total playKB dibagi jumlah lagu, maks 900 KB per lagu. */
export const playBudget = (n) => Math.max(60, Math.min(900, Math.floor((Number(config.menu?.rich?.music?.playKB) || 2400) / Math.max(1, n))));

/** Playlist 2-3 lagu: hanya cuplikan supaya kartunya tidak kebesaran (total audio = sekitar 1 lagu). 0 = lagu penuh. */
export const playClip = (n) => (n >= 3 ? 40 : n === 2 ? 50 : 90);   // cuplikan pendek: kartu ringan, suara 48 kbps
export const clipBudget = (n) => Math.floor(Math.min(900, Number(config.menu?.rich?.music?.playKB) || 2400) / n);

export const parseDur = (v) => {
  const s = String(v ?? '').trim(); if (!s) return 0;
  const m = s.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (m) return m[3] !== undefined ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : Number(m[1]) * 60 + Number(m[2]);
  const n = Number(s); return Number.isFinite(n) ? (n > 10_000 ? n / 1000 : n) : 0;
};

/* ---------- audio: kecilkan ke batas KB (mono, bitrate rendah, lagu panjang dipotong dari awal + fade out) ---------- */
export async function shrinkMp3(buf, { maxKB = 200, minKbps = 16, maxKbps = 48, seconds: known = 0, clip = 0 } = {}) {
  const { ff } = await import('../Stiker/stk-core.js');
  const id = crypto.randomBytes(6).toString('hex');
  const inp = path.join(os.tmpdir(), `mora-rp-${id}.bin`), out = path.join(os.tmpdir(), `mora-rp-${id}.mp3`);
  try {
    fs.writeFileSync(inp, buf);
    let dur = 0;
    try { await ff(['-i', inp]); } catch (e) { const m = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(String(e?.message)); dur = m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0; }
    dur = dur || known;   // cadangan: durasi dari Spotify, supaya lagu tidak terpotong
    const budget = maxKB * 1024 * 8;
    const len = clip ? Math.min(clip, dur || clip) : dur;   // panjang yang dipakai (cuplikan bila diminta)
    const want = Math.max(minKbps, Math.min(maxKbps, len ? Math.floor(budget / len / 1000) : maxKbps));
    const kbps = [48, 40, 32, 24, 16].find((k) => k <= want) || 16;   // bitrate MP3 yang sah, dibulatkan ke bawah agar ukuran & durasi akurat
    let cut = !len || len * kbps * 1000 > budget ? Math.floor(budget / (kbps * 1000)) : 0;
    if (!cut && clip && (!dur || dur > clip)) cut = clip;
    const args = ['-i', inp, '-vn', '-map_metadata', '-1', '-ac', '1', '-ar', '22050', '-b:a', `${kbps}k`];
    if (cut) args.push('-t', String(cut), '-af', `afade=t=out:st=${Math.max(0, cut - 2)}:d=2`);
    args.push('-f', 'mp3', out);
    await ff(args, { timeout: 120_000 });
    const buffer = fs.readFileSync(out);
    if (!buffer.length) return null;
    return { buffer, seconds: Math.round((buffer.length * 8) / (kbps * 1000)) };
  } catch (e) { console.log('[RICHPLAY] audio gagal dikecilkan:', String(e?.message || e).slice(0, 140)); return null; }
  finally { for (const f of [inp, out]) { try { fs.rmSync(f, { force: true }); } catch { /* abaikan */ } } }
}

/* ---------- lirik berpenanda waktu (LRCLIB) ---------- */
const UA = 'Mora-WhatsApp-Bot/2.0 (WhatsApp bot)';
const getJ = async (url) => { const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(12_000) }); return r.ok ? r.json() : null; };
const qs = (o) => Object.entries(o).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');

/** "[01:23.45] teks" -> [[detik, teks], ...] urut waktu */
export function parseLrc(lrc) {
  const out = [];
  for (const raw of String(lrc || '').split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];
    const text = raw.replace(/\[[^\]]*\]/g, '').trim();
    if (!stamps.length || !text) continue;
    for (const m of stamps) out.push([Math.round((Number(m[1]) * 60 + Number(String(m[2]).replace(':', '.'))) * 10) / 10, text]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}
const cleanTitle = (s) => String(s || '').replace(/\s*[([].*?(feat|ft\.|with|remaster|live|version)[^)\]]*[)\]]/gi, '').trim();
const cap = (rows) => rows.slice(0, 120).map(([t, s]) => [t, String(s).slice(0, 90)]);

async function lrcFor(title, artist, seconds) {
  const base = S.url('layanan.lrclib.base'), cand = [];
  try { if (seconds && title && artist) { const x = await getJ(`${base}/api/get?${qs({ track_name: title, artist_name: artist.split(/,|&/)[0].trim(), duration: Math.round(seconds) })}`); if (x) cand.push(x); } } catch { /* lanjut */ }
  try {
    let l = await getJ(`${base}/api/search?${qs({ track_name: title, artist_name: artist })}`);
    if (!Array.isArray(l) || !l.length) l = await getJ(`${base}/api/search?${qs({ q: `${title} ${artist}`.trim() })}`);
    if (Array.isArray(l)) cand.push(...l);
  } catch { /* lanjut */ }
  const ok = cand.filter((x) => x && !x.instrumental && (x.syncedLyrics || x.plainLyrics));
  if (seconds) ok.sort((a, b) => Math.abs((a.duration || 0) - seconds) - Math.abs((b.duration || 0) - seconds));
  const sync = ok.find((x) => x.syncedLyrics && (!seconds || Math.abs((x.duration || 0) - seconds) <= 8)) || ok.find((x) => x.syncedLyrics);
  return sync ? { lrc: sync.syncedLyrics } : ok[0] ? { plain: ok[0].plainLyrics } : null;
}

/** return { lines: [[detik, teks]], sync: 1 sinkron | 2 perkiraan | 0 tidak ada } */
export async function lyricsTimed(title, artist, seconds, plainFallback = '') {
  let hit = null;
  try { hit = await lrcFor(cleanTitle(title), artist, seconds); } catch { /* pakai cadangan */ }
  if (hit?.lrc) { const L = parseLrc(hit.lrc); if (L.length >= 3) return { lines: cap(L), sync: 1 }; }
  const rows = String(hit?.plain || plainFallback || '').split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !/^\[[^\]]*\]$/.test(s));
  if (!rows.length) return { lines: [], sync: 0 };
  const step = (seconds || rows.length * 4) / rows.length;
  return { lines: cap(rows.map((s, i) => [Math.round(i * step * 10) / 10, s])), sync: 2 };
}

/* ---------- satu lagu siap dipasang ---------- */
const uri = (buf, mime) => `data:${mime};base64,${buf.toString('base64')}`;
async function coverUri(url) {
  if (!url) return { uri: '', buf: null };
  const d = await httpGet(url, 3 * 1024 * 1024).catch(() => null);
  if (!d?.buffer || !String(d.mime).startsWith('image/')) return { uri: '', buf: null };
  if (!sharp) return { uri: d.buffer.length <= 30_000 ? uri(d.buffer, d.mime) : '', buf: d.buffer };
  try { return { uri: uri(await sharp(d.buffer, { failOn: 'none' }).rotate().resize(200, 200, { fit: 'cover' }).jpeg({ quality: 68, mozjpeg: true }).toBuffer(), 'image/jpeg'), buf: d.buffer }; } catch { return { uri: '', buf: d.buffer }; }
}

/**
 * Ambil audio + sampul + lirik satu lagu hasil pencarian .spotify (track dari searchSpotify). Audio lewat mesin .spotify, mode free: tanpa API key, tanpa YouTube.
 * embed true -> audio dikecilkan ke kb KB dan disematkan (au = data URI). raw = audio penuh (untuk dikirim MP3 terpisah).
 */
export async function prepareTrack(track, { embed = true, kb = 200, clip = 0 } = {}) {
  const res = await dlSite('spotify', track.url, { hint: [track.artist, track.title].filter(Boolean).join(' '), track, free: false });   // sumber gratis dulu, lalu Theresav, YouTube, SoundCloud
  const audio = res?.audio;
  if (!audio?.buffer?.length) throw new FriendlyError(`MP3 "${track.title}" tidak berhasil diambil, coba lagu lain.`);
  const title = track.title, artist = track.artist || '';
  const full = track.ms ? Math.round(track.ms / 1000) : parseDur(track.duration);
  const [cv, shr] = await Promise.all([coverUri(track.image), embed ? shrinkMp3(audio.buffer, { maxKB: kb, seconds: full, clip }) : null]);
  const ly = await lyricsTimed(title, artist, full);
  return {
    title, artist, album: track.album || '', full, clip: shr ? shr.seconds : 0, url: track.url,
    img: cv.uri, cover: cv.buf, lines: clip && shr ? ly.lines.filter((l) => l[0] < shr.seconds) : ly.lines, sync: ly.sync, au: shr ? uri(shr.buffer, 'audio/mpeg') : '', raw: audio.buffer,
  };
}

/** Banner atas kartu: gambar menu Lucius (assets/menu.jpg) hitam putih. '' = tanpa banner. */
let bgCache = '';
export async function playBg() {
  if (bgCache) return bgCache;
  if (!sharp) return '';
  try {
    bgCache = uri(await sharp(path.join(ASSETS_DIR, 'menu.jpg')).resize(660, 370, { fit: 'cover' }).grayscale().jpeg({ quality: 60, mozjpeg: true }).toBuffer(), 'image/jpeg');
  } catch (e) { console.log('[RICHPLAY] banner:', e?.message || e); }
  return bgCache;
}

/* ---------- tampilan (HTML) ---------- */
const CSS = String.raw`*{box-sizing:border-box;margin:0;padding:0}body{font-family:Inter,system-ui,sans-serif;background:#000}
.wrap{display:flex;justify-content:center}.slot{width:100%;max-width:330px}
.ph{height:600px;border-radius:24px;overflow:hidden;background:#0c0c0c;color:#fff;display:flex;flex-direction:column;text-align:center}
.bn{height:185px;flex:none;background:#181818 center/cover;position:relative}.bn:after{content:"";position:absolute;left:0;right:0;bottom:0;height:90px;background:linear-gradient(transparent,#0c0c0c)}
.vn{width:180px;height:180px;flex:none;margin:-42px auto 0;position:relative;z-index:2}
.dc{width:100%;height:100%;border-radius:50%;border:1px solid #999;background:repeating-radial-gradient(circle,#050505 0,#050505 4px,#262626 5px);display:flex;align-items:center;justify-content:center;animation:sp 6s linear infinite;animation-play-state:paused}
.pl .dc{animation-play-state:running}@keyframes sp{to{transform:rotate(360deg)}}
.dc img{width:108px;height:108px;border-radius:50%;object-fit:cover}
.dc:after{content:"";position:absolute;left:83px;top:83px;width:14px;height:14px;border-radius:50%;background:#000;border:2px solid #fff}
.arm{position:absolute;right:-34px;top:-4px;width:18px;height:18px;border-radius:50%;background:#e6e6e6}
.arm:after{content:"";position:absolute;left:7px;top:12px;width:5px;height:88px;border-radius:4px;background:#e6e6e6;transform-origin:top;transform:rotate(18deg);transition:transform .5s}.pl .arm:after{transform:rotate(38deg)}
.hd{flex:none;padding:9px 16px 0}.hd h4{font-size:19px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hd small{display:block;font-size:12px;color:#aaa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ly{flex:1;min-height:0;display:flex;flex-direction:column;padding:6px 16px}
#ls{flex:1;min-height:0;overflow:hidden;scroll-behavior:smooth}.au #ls{display:flex;flex-direction:column;justify-content:center;gap:5px}
#ls p{font-size:12.5px;color:#777;line-height:1.3;margin-bottom:5px}.au #ls p{margin:0}.au #ls p.on{font-size:15px;font-weight:700;color:#fff}#ls p.no{font-style:italic}
.fp{flex:none;padding:0 22px}.pr{height:5px;border-radius:5px;background:#444;overflow:hidden}.pr i{display:block;height:100%;width:0;background:#fff}
.tm{display:flex;justify-content:space-between;font-size:10.5px;color:#aaa;margin-top:4px}
.ct{display:flex;justify-content:center;align-items:center;gap:30px;flex:none;margin-top:4px}.ct button{border:0;background:none;color:#fff;font-size:20px}
.ct .pp{width:52px;height:52px;border-radius:50%;background:#fff;color:#000;font-size:16px}.pp:before{content:"\25B6";padding-left:3px}.pl .pp:before{content:"\275A\275A";padding-left:0;letter-spacing:-1px}
.nt{font-size:10.5px;color:#aaa;flex:none}
.src{flex:none;padding:6px 12px 9px;font-size:9px;color:#666;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;-webkit-user-select:all;user-select:all}
.er .nt:after{content:" \00B7  audio gagal diputar"}`;

const JS = String.raw`var T=D.tr,n=T.length,S={c:0},ON=0,WAIT=0,ERR=0,MODE="el",X=null,N=null,BASE=0,LK=-1,LAST=0;
function e(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function f(s){s=Math.max(0,Math.floor(s));var m=Math.floor(s/60),r=s%60;return m+":"+(r<10?"0":"")+r}
function A(i){return document.getElementById("au"+(i==null?S.c:i))}
function ct(){if(MODE=="wa")return X?Math.max(0,X.currentTime-BASE):0;var a=A();return a?a.currentTime:0}
function cls(){var w=document.getElementById("w");if(w)w.className="wrap"+(D.au?" au":"")+(ON?" pl":"")+(ERR?" er":"")}
function kOf(t){var L=T[S.c].l,i,k=-1;for(i=0;i<L.length;i++){if(L[i][0]<=t)k=i;else break}return k}
function lines(k){var L=T[S.c].l,h="",i,a,b;if(!L.length)return '<p class="no">Lirik tidak tersedia untuk lagu ini.</p>';
 if(!D.au||!T[S.c].au){for(i=0;i<L.length;i++)h+="<p>"+e(L[i][1])+"</p>";return h}
 a=Math.max(0,k-1);b=Math.min(L.length,a+3);a=Math.max(0,b-3);for(i=a;i<b;i++)h+="<p"+(i==k?' class="on"':"")+">"+e(L[i][1])+"</p>";return h}
function mount(){var c=T[S.c],h,cut,m=n>1,lab=m?' \u00B7 '+(S.c+1)+'/'+n:'';
 h='<div class="ph"><div class="bn"></div><div class="vn"><div class="dc">'+(c.i?'<img src="'+c.i+'">':'')+'</div><div class="arm"></div></div><div class="hd"><h4>'+e(c.t)+'</h4><small>'+e(c.a)+lab+'</small></div>';
 h+='<div class="ly"><div id="ls">'+lines(-1)+'</div></div>';
 if(D.au&&c.au){cut=c.f&&c.d<c.f-2;h+='<div class="fp"><div class="pr"><i id="pb"></i></div><div class="tm"><span id="tn">0:00</span><span>'+f(c.d)+(cut?" \u00B7 cuplikan dari "+f(c.f):"")+'</span></div></div><div class="ct">'+(m?'<button data-a="pv" aria-label="Sebelumnya">\u23EE</button>':"")+'<button class="pp" data-a="pp" aria-label="Putar"></button>'+(m?'<button data-a="nx" aria-label="Berikutnya">\u23ED</button>':"")+'</div><div class="nt"></div>'}
 else h+=(D.au?'<div class="nt">Audio lagu ini dikirim terpisah di bawah kartu.</div>':'')+'<div class="ct">'+(m?'<button data-a="pv">\u23EE</button>':'')+'<button data-a="up" aria-label="Naik">\u25B2</button><button data-a="dn" aria-label="Turun">\u25BC</button>'+(m?'<button data-a="nx">\u23ED</button>':'')+'</div>';
 if(c.u)h+='<div class="src">'+e(c.u)+'</div>';
 document.getElementById("rt").innerHTML=h+'</div>';cls()}
function bytes(i){var s=A(i).getAttribute("src"),b=atob(s.slice(s.indexOf(",")+1)),u=new Uint8Array(b.length),j;for(j=0;j<b.length;j++)u[j]=b.charCodeAt(j);return u.buffer}
function fail(){ON=0;WAIT=0;ERR=1;cls()}
function viaWeb(){var AC=window.AudioContext||window.webkitAudioContext,c=S.c;if(!AC)return fail();MODE="wa";WAIT=1;
 try{if(!X)X=new AC();X.resume();X.decodeAudioData(bytes(c),function(buf){if(c!=S.c||!ON){WAIT=0;return}try{N=X.createBufferSource();N.buffer=buf;N.connect(X.destination);BASE=X.currentTime;N.onended=function(){if(ON&&MODE=="wa")go(S.c+1)};N.start(0);X.resume();WAIT=0;cls()}catch(x){fail()}},fail)}catch(x){fail()}}
function play(){var a=A(),t0,p;if(!a)return fail();MODE="el";t0=a.currentTime;ON=1;cls();
 try{p=a.play()}catch(x){return viaWeb()}
 if(p&&p.catch)p.catch(function(){if(ON&&MODE=="el")viaWeb()});
 setTimeout(function(){if(ON&&MODE=="el"&&!a.paused&&a.currentTime-t0<0.15){a.pause();viaWeb()}},1500)}
function stopAll(){var i,a;for(i=0;i<n;i++){a=A(i);if(a){try{a.pause();a.currentTime=0}catch(x){}}}if(N){try{N.onended=null;N.stop()}catch(x){}N=null}ON=0;WAIT=0;MODE="el"}
function go(i){var w=ON;stopAll();S.c=(i+n)%n;ERR=0;LK=-1;mount();if(w&&T[S.c].au)play()}
function tog(){var a;if(WAIT||!T[S.c].au)return;ERR=0;
 if(ON){ON=0;if(MODE=="wa"){try{X.suspend()}catch(x){}}else{a=A();if(a)a.pause()}return cls()}
 ON=1;cls();if(MODE=="wa"&&N){try{X.resume()}catch(x){}return}play()}
function sc(d){var l=document.getElementById("ls");if(l)l.scrollTop+=d}
function act(a){if(a=="pp")tog();else if(a=="pv")go(S.c-1);else if(a=="nx")go(S.c+1);else if(a=="up")sc(-70);else if(a=="dn")sc(70);else if(a.charAt(0)=="s")go(+a.slice(1))}
function tap(ev){var q=ev.target,a,now;while(q&&q!==document){a=q.getAttribute&&q.getAttribute("data-a");if(a){now=Date.now();if(ev.type=="touchend"&&ev.cancelable)ev.preventDefault();if(now-LAST<350)return;LAST=now;return act(a)}q=q.parentNode}}
document.addEventListener("click",tap);document.addEventListener("touchend",tap,{passive:false});
(function(){var i,a;for(i=0;i<n;i++){a=A(i);if(a){a.onended=function(){if(ON&&MODE=="el")go(S.c+1)};a.onerror=function(){if(ON&&MODE=="el")viaWeb()}}}})();
setInterval(function(){if(!ON||WAIT)return;var c=T[S.c],t=ct(),b=document.getElementById("pb"),tn=document.getElementById("tn"),k,l;
 if(b)b.style.width=Math.min(100,t*100/(c.d||1))+"%";if(tn)tn.innerHTML=f(t);k=kOf(t);if(k!=LK){LK=k;l=document.getElementById("ls");if(l)l.innerHTML=lines(k)}},250);
var d=document.createElement("div");d.className="slot";d.id="rt";document.getElementById("w").appendChild(d);mount();`;

/** tracks: hasil prepareTrack(). Return string HTML lengkap untuk sendRichHtml (type 'foa'). */
export function renderPlayHtml({ tracks, theme = 'scrapbook', bg = '' }) {
  const d = {
    au: tracks.some((t) => t.au) ? 1 : 0,
    tr: tracks.map((t) => ({ t: t.title, a: t.artist, al: t.album, d: t.clip || t.full || 0, f: t.full || 0, i: t.img, l: t.lines, sy: t.sync, au: t.au ? 1 : 0, u: t.url || '' })),
  };
  const audios = tracks.map((t, i) => (t.au ? `<audio id="au${i}" preload="auto" src="${t.au}"></audio>` : '')).join('');
  const bgCss = bg ? `.bn{background-image:url(${bg})}` : '';
  return `<style>${CSS}${bgCss}</style><div class="wrap" id="w"></div>${audios}<script>var D=${json(d)};${JS}</script>`;
}
