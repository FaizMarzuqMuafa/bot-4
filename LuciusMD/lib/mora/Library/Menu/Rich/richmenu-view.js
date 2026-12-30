/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Tampilan .menu rich (HTML di dalam gelembung chat). File ini MURNI tampilan: CSS + JS klien + penyusun HTML.
// Data (fitur, kategori, profil) dikumpulkan di richmenu.js lalu dikirim ke sini, jadi file ini bisa dites / di-preview tanpa bot jalan
// (scripts/preview-rich.mjs).
//
// Halaman (satu gelembung, tombol hanya mengubah tampilan):
//   Kategori   : kartu-kartu kategori bergaya scrapbook (bertape, sedikit miring) + pencarian semua fitur
//   Isi kategori: tombol ‹ Kembali, daftar fitur kategori itu, pencarian tetap ada, tombol ▲ ▼
//   Info fitur : deskripsi, cara pakai, syarat, alias, tombol ▲ ▼ kalau teks panjang, tombol 📋 Salin fitur
//   Home       : profil + 10 fitur pilihan acak
//   Mora MD    : info bot
// Aturan WhatsApp rich HTML: JS lama (var / function, tanpa arrow / template literal), halaman statis, tinggi tetap ±720px.
import { json } from './richhtml.js';

// Variabel tema. Tema 'scrapbook' = desain final (kartu bertape). Tema lain memakai kotak biasa (tanpa tape / miring).
const X = (o) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';');
const FLAT = { tape: 'none', rotA: '0deg', rotB: '0deg', tc1: 'transparent', tc2: 'transparent', tc3: 'transparent' };
export const THEMES = {
  'scrapbook': X({ page: '#cfc6da', ink: '#3b2d4a', mut: '#75637f', acc: '#5a4468', on: '#fff', card: '#f6f2fa', card2: '#fff', chip: '#e7dcee', nav: '#dccfe6', veil: 'rgba(150,125,175,.30)', line: '#cbb9d8', r: '10px', bd: '2px solid #5a4468', sh: '4px 4px 0 rgba(90,68,104,.5)', tape: 'block', rotA: '-1.2deg', rotB: '1deg', tc1: '#f4b6d2', tc2: '#b9d4f1', tc3: '#f7e2a0', lab: '#f4b6d2', fall: 'linear-gradient(160deg,#cdc3dc,#b7a7d0 55%,#d9bfd3)' }),
  'lavender': X({ ...FLAT, page: '#d9d3e6', ink: '#2f2742', mut: '#6d6483', acc: '#7b63a8', on: '#fff', card: 'rgba(255,255,255,.82)', card2: '#fff', chip: '#ece7f6', nav: 'rgba(214,208,232,.93)', veil: 'rgba(238,234,248,.55)', line: '#c9c0dd', r: '22px', bd: '1px solid #fff', sh: '0 6px 16px rgba(70,50,110,.18)', lab: '#e3d8f5', fall: 'linear-gradient(160deg,#e4def0,#cfc5e6)' }),
  'malam': X({ ...FLAT, page: '#100c1c', ink: '#f3efff', mut: '#b4a8d4', acc: '#b99cff', on: '#1d1433', card: 'rgba(34,25,58,.86)', card2: '#2a2048', chip: '#3a2d5e', nav: 'rgba(28,20,50,.94)', veil: 'rgba(22,14,40,.68)', line: '#55447f', r: '20px', bd: '1px solid #6b55a0', sh: '0 0 18px rgba(160,120,255,.25)', lab: '#3a2d5e', fall: 'linear-gradient(160deg,#1b1330,#0e0a1a)' }),
  'putih': X({ ...FLAT, page: '#e9e9ef', ink: '#23202b', mut: '#77737f', acc: '#2f2a3d', on: '#fff', card: 'rgba(255,255,255,.95)', card2: '#fff', chip: '#f1f0f5', nav: '#fff', veil: 'rgba(255,255,255,.72)', line: '#dddbe4', r: '14px', bd: '1px solid #e4e2ea', sh: 'none', lab: '#eceaf2', fall: 'linear-gradient(160deg,#f4f4f8,#e4e3ec)' }),
  'sakura': X({ ...FLAT, page: '#f2d9e6', ink: '#4a2740', mut: '#8b5d7c', acc: '#c2508a', on: '#fff', card: 'rgba(255,246,251,.87)', card2: '#fff', chip: '#fbe0ee', nav: 'rgba(255,226,241,.95)', veil: 'rgba(255,214,235,.45)', line: '#ecb6d2', r: '30px', bd: '2px solid #f3b6d6', sh: '0 8px 0 rgba(194,80,138,.16)', lab: '#fbd0e6', fall: 'linear-gradient(160deg,#f8e3ee,#efc4da)' }),
};

const CSS = String.raw`*{box-sizing:border-box;margin:0;padding:0}body{font-family:Poppins,system-ui,sans-serif;background:var(--page)}
.wrap{display:flex;justify-content:center}.slot{width:100%;max-width:330px}
.ph{width:100%;max-width:330px;height:600px;position:relative;overflow:hidden;border-radius:26px;color:var(--ink)}
.sc{padding:12px;height:510px;display:flex;flex-direction:column;gap:9px}
.ban{height:100px;flex:none;position:relative;border-radius:var(--r);border:var(--bd);box-shadow:var(--sh)}
.ban b{position:absolute;inset:0;border-radius:calc(var(--r) - 2px);overflow:hidden;display:block}
.mus{position:absolute;right:-5px;bottom:9px;height:34px;padding:0 6px 0 11px;display:flex;align-items:center;gap:7px;background:var(--lab);color:var(--acc);transform:rotate(-2deg);border-left:4px dotted rgba(255,255,255,.9);border-right:4px dotted rgba(255,255,255,.9);box-shadow:1px 2px 0 rgba(90,68,104,.25);font-size:11.5px;font-weight:700;white-space:nowrap}
.eq{display:inline-flex;align-items:flex-end;gap:2px;height:16px}.eq i{width:3px;height:100%;background:var(--acc);border-radius:2px;transform-origin:bottom;transform:scaleY(.35)}
.eq i:nth-child(2){transform:scaleY(.7)}.eq i:nth-child(3){transform:scaleY(.5)}.eq i:nth-child(4){transform:scaleY(.95)}.eq i:nth-child(5){transform:scaleY(.6)}.eq i:nth-child(6){transform:scaleY(.4)}
.pl .eq i{animation:eqa .8s ease-in-out infinite}.pl .eq i:nth-child(2){animation-delay:.15s}.pl .eq i:nth-child(3){animation-delay:.3s}.pl .eq i:nth-child(4){animation-delay:.05s}.pl .eq i:nth-child(5){animation-delay:.4s}.pl .eq i:nth-child(6){animation-delay:.22s}
@keyframes eqa{0%,100%{transform:scaleY(.3)}50%{transform:scaleY(1)}}
.pb{width:26px;height:26px;border-radius:50%;border:2px solid #fff;background:var(--acc);color:var(--on);font-size:9px;line-height:22px;text-align:center;flex:none;padding:0}.pb:before{content:"\25B6";padding-left:2px}.pl .pb:before{content:"\275A\275A";padding-left:0;letter-spacing:-1px}
.er .mus{filter:grayscale(1);opacity:.8}.er .mn:after{content:" \00B7 gagal"}
.box{background:var(--card);border:var(--bd);border-radius:var(--r);box-shadow:var(--sh);padding:12px}
.fill{flex:1;min-height:0;display:flex;flex-direction:column}
.prof{display:flex;gap:12px;align-items:center}.prof img{width:64px;height:64px;border-radius:50%;border:3px solid var(--acc);object-fit:cover}
.prof b{font-size:16px;display:block}.role{display:inline-block;background:var(--acc);color:var(--on);border-radius:20px;padding:1px 10px;font-size:11px;margin:3px 0}
.sm{font-size:11px;color:var(--mut)}.bar{height:6px;border-radius:6px;background:var(--acc);margin-top:5px;width:150px}
h3{font-size:14px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center}h3 span,.cnt{background:var(--chip);border-radius:14px;padding:2px 12px;font-size:12px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;flex:1;min-height:0;grid-template-rows:repeat(5,minmax(0,30px));align-content:start}
.it{background:var(--card2);border:var(--bd);border-radius:10px;padding:0 10px;min-height:0;display:flex;align-items:center;justify-content:space-between;font-size:11.5px;font-weight:500;overflow:hidden;white-space:nowrap}
.btn{flex:none;margin-bottom:2px;border:0;background:var(--acc);color:var(--on);border-radius:12px;font:600 12.5px Poppins,system-ui,sans-serif;height:34px;box-shadow:0 3px 0 rgba(0,0,0,.18)}
.legend{flex:none;font-size:9.5px;color:var(--mut);text-align:center;margin:6px 0}
input{width:100%;height:38px;flex:none;border-radius:12px;border:var(--bd);background:var(--card2);color:var(--ink);padding:0 14px;font:12.5px Poppins,system-ui,sans-serif;outline:0}
.list{flex:1;min-height:0;overflow:hidden;margin:10px 0 8px;scroll-behavior:smooth;-webkit-mask-image:linear-gradient(#000 calc(100% - 16px),transparent);mask-image:linear-gradient(#000 calc(100% - 16px),transparent)}
.arrows{display:flex;gap:10px}.arrows .btn{flex:1}
.cg{display:grid;grid-template-columns:1fr 1fr;gap:18px 14px;padding:12px 4px 22px}
.cc{position:relative;height:84px;background:var(--card2);border:var(--bd);border-radius:10px;box-shadow:var(--sh);padding:10px;cursor:pointer;transform:rotate(var(--rotA))}
.cc:nth-child(even){transform:rotate(var(--rotB))}
.tp{display:var(--tape);position:absolute;top:-10px;left:50%;margin-left:-29px;width:58px;height:17px;background:var(--tc1);opacity:.92;transform:rotate(-2deg);border-left:3px dotted rgba(255,255,255,.85);border-right:3px dotted rgba(255,255,255,.85)}
.cc:nth-child(3n+2) .tp{background:var(--tc2);transform:rotate(1.5deg)}.cc:nth-child(3n) .tp{background:var(--tc3);transform:rotate(-1deg)}
.ic{width:36px;height:36px;border-radius:10px;background:var(--chip);border:var(--bd);display:flex;align-items:center;justify-content:center;font-size:19px;transform:rotate(-4deg)}
.cn{position:absolute;top:10px;right:10px;min-width:30px;height:24px;border-radius:14px;background:var(--acc);color:var(--on);font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;padding:0 9px}
.cc b{position:absolute;left:11px;bottom:9px;font-size:15px}
.fr{display:flex;align-items:center;justify-content:space-between;gap:8px;background:var(--card2);border:var(--bd);border-radius:12px;box-shadow:var(--sh);padding:10px 12px;margin:0 4px 11px 0;cursor:pointer}
.ft{min-width:0}.ft b{display:block;font-size:15px;line-height:1.25;word-break:break-all}.ft span{display:block;font-size:12px;color:var(--mut);margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fr em{font-style:normal;font-size:20px;flex:none}
.hd{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px}
.back{border:0;background:var(--acc);color:var(--on);border-radius:10px;padding:0 14px;height:32px;font:700 12.5px Poppins,system-ui,sans-serif;box-shadow:3px 3px 0 rgba(90,68,104,.3);flex:none}
.ct{display:flex;align-items:center;gap:8px;font-weight:700;font-size:15px;min-width:0}.ct i{font-style:normal;font-size:22px}
.row{display:flex;justify-content:space-between;border-bottom:1px dashed var(--line);padding:7px 2px;font-size:12px}.row span{color:var(--mut)}
.dt{flex:1;min-height:0;overflow:hidden;scroll-behavior:smooth;margin:8px 0;padding-right:2px}
.tt{font-size:21px;font-weight:700;word-break:break-all;line-height:1.2}
.tg{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px}.tg span{background:var(--chip);border-radius:12px;padding:2px 10px;font-size:11px;font-weight:600}
.dt p{font-size:12.5px;line-height:1.5;margin-bottom:10px}.dt h4{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--mut);margin:12px 0 6px}
code{display:block;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;background:var(--chip);border-radius:9px;padding:7px 10px;word-break:break-all;-webkit-user-select:text;user-select:text;margin-bottom:5px}
.stp{display:flex;gap:9px;font-size:12.5px;line-height:1.45;margin-bottom:8px}.stp u{text-decoration:none;flex:none;width:20px;height:20px;border-radius:50%;background:var(--acc);color:var(--on);font-size:11px;font-weight:700;text-align:center;line-height:20px;margin-top:1px}
.stp code{display:inline;padding:1px 6px;margin:0}
.big{height:42px;font-size:13.5px;margin-top:8px}.ok{background:#4c9a6a}
.nav{position:absolute;left:12px;right:12px;bottom:12px;height:62px;background:var(--nav);border:var(--bd);border-radius:var(--r);display:flex;justify-content:space-around;align-items:center}
.nav button{border:0;background:var(--chip);color:var(--ink);width:80px;height:48px;border-radius:12px;font:600 10.5px Poppins,system-ui,sans-serif}
.nav button i{display:block;font-style:normal;font-size:18px}
.nav button.on{background:var(--acc);color:var(--on)}.nav button:nth-child(2){height:62px;transform:translateY(-14px);border:4px solid var(--card);border-radius:14px}`;

// JS klien. JANGAN pakai backtick atau ${ di sini (ini String.raw). Data ada di D (lihat richmenu.js).
const JS = String.raw`var F=D.features,C=D.cats,P=D.rp,B=D.b;
var S={v:1,c:0,f:0,nav:1,from:null,q:{},st:{},pick:null,merr:0};
var LV=["Semua member","Khusus premium","Khusus partner","Khusus owner","Khusus owner utama"];
function cap(s){s=String(s||"");return s=="ai"?"AI":s.charAt(0).toUpperCase()+s.slice(1)}
function e(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function $(p,s){return p.querySelector(s)}
function R(){return document.getElementById("rt")}
function key(){return S.v==0?"a":"c"+S.c}
function row(i,tag){var f=F[i];return '<div class="fr" onclick="openF('+i+')"><div class="ft"><b>'+e(P+f[0])+'</b><span>'+e(tag||f[1]||"-")+'</span></div><em>'+B[f[4]]+'</em></div>'}
function it(i){var f=F[i];return '<div class="it" onclick="openF('+i+')" style="cursor:pointer"><span>'+e(P+f[0])+'</span><span>'+B[f[4]]+'</span></div>'}
function card(k){var c=C[k];return '<div class="cc" onclick="openC('+k+')"><i class="tp"></i><div class="ic">'+e(c[0])+'</div><span class="cn">'+c[3]+'</span><b>'+e(cap(c[1]))+'</b></div>'}
function inCat(k){var a=[],i;for(i=0;i<F.length;i++)if(F[i][7]==k)a.push(i);return a}
function match(i,q){var f=F[i],h=(f[0]+" "+f[1]+" "+f[3].join(" ")).toLowerCase();return h.indexOf(q)>-1}
function fill(){var r=R(),l=$(r,".list"),q=(S.q[key()]||"").toLowerCase().split(P).join(""),h="",i,a;
 if(S.v==0){if(!q){for(i=0;i<C.length;i++)h+=card(i);l.innerHTML='<div class="cg">'+h+'</div>'}
  else{for(i=0;i<F.length;i++)if(match(i,q))h+=row(i,C[F[i][7]][0]+" "+cap(C[F[i][7]][1])+" · "+F[i][1]);l.innerHTML=h||'<p class="sm" style="padding:14px 4px">Fitur tidak ditemukan.</p>'}}
 else{a=inCat(S.c);for(i=0;i<a.length;i++)if(!q||match(a[i],q))h+=row(a[i]);l.innerHTML=h||'<p class="sm" style="padding:14px 4px">Fitur tidak ditemukan.</p>'}
 l.scrollTop=0}
function onQ(v){S.q[key()]=v;fill()}
function scr(b,d){var p=b.closest(".box"),l=$(p,".list")||$(p,".dt");l.scrollTop+=d*Math.round(l.clientHeight*.8)}
function roll(fresh){var a=[],i,n,t,h="";if(fresh||!S.pick){for(i=0;i<F.length;i++)a.push(i);a.sort(function(){return Math.random()-.5});S.pick=a.slice(0,10)}
 for(i=0;i<S.pick.length;i++)h+=it(S.pick[i]);$(R(),".grid").innerHTML=h}
function search(){return '<input placeholder="\uD83D\uDD0D Cari fitur\u2026" value="'+e(S.q[key()]||"")+'" oninput="onQ(this.value)">'}
function arrows(){return '<div class="arrows"><button class="btn" onclick="scr(this,-1)">\u25B2</button><button class="btn" onclick="scr(this,1)">\u25BC</button></div>'}
function banner(){var m=D.music?'<div class="mus"><span class="mn">\u266A '+e(D.mtitle)+'</span><span class="eq"><i></i><i></i><i></i><i></i><i></i><i></i></span><button class="pb"></button></div>':"";return '<div class="ban"><b></b>'+m+'</div>'}
function nav(){var n=[["\u25A6","Kategori"],["\u2302","Home"],["\u2661","Mora MD"]],h='<div class="nav">',k;for(k=0;k<3;k++)h+='<button class="'+(k==S.nav?"on":"")+'" onclick="go('+k+')"><i>'+n[k][0]+'</i>'+n[k][1]+'</button>';return h+"</div>"}
function steps(f){var u=f[2],h="",n=1,w=f[5]&2?" di grup":f[5]&4?" di chat pribadi bot":"",cmd=P+f[0]+(u?" "+u:"");
 function s(t){h+='<div class="stp"><u>'+(n++)+'</u><div>'+t+'</div></div>'}
 s('Ketik <code style="display:inline;padding:1px 6px">'+e(cmd)+'</code>'+e(w)+".");
 if(/[<\[]/.test(u))s("Ganti bagian &lt;...&gt; dengan isimu. Bagian [...] boleh dikosongkan.");
 if(/balas|reply/i.test(u))s("Kalau diminta, balas (reply) pesan atau media-nya dulu, baru kirim perintahnya.");
 s(f[5]&16?"Tunggu sebentar, bot memproses dulu lalu membalas hasilnya.":"Tunggu bot membalas.");
 s("Mau cepat? Ketuk <b>Salin fitur</b> di bawah, lalu tempel di chat.");return h}
function detail(){var f=F[S.f],c=C[f[7]],h,t=[],i;
 if(f[5]&2)t.push("Hanya di grup");if(f[5]&4)t.push("Hanya chat pribadi");if(f[5]&1)t.push("Khusus admin grup");if(f[5]&8)t.push("Bot harus admin");
 h='<div class="hd"><button class="back" onclick="backF()">\u2039 Kembali</button><span class="cnt">'+B[f[4]]+" "+LV[f[4]]+'</span></div>';
 h+='<div class="tt">'+e(P+f[0])+'</div><div class="tg"><span>'+e(c[0]+" "+c[1])+'</span>'+(f[3].length?'<span>alias '+e(P+f[3].join(" "+P))+'</span>':"")+'</div>';
 h+='<div class="dt"><h4>Deskripsi</h4><p>'+e(f[1]||"Belum ada deskripsi.")+'</p>';
 h+='<h4>Format</h4><code>'+e(P+f[0]+(f[2]?" "+f[2]:""))+'</code>';
 if(f[6].length){h+='<h4>Contoh</h4>';for(i=0;i<f[6].length;i++)h+='<code>'+e(P+f[6][i])+'</code>'}
 h+='<h4>Cara pakai</h4>'+steps(f);
 if(f[4]>0||t.length){h+='<h4>Syarat</h4><div class="tg" style="margin:0">';if(f[4]>0)h+='<span>'+B[f[4]]+" "+LV[f[4]]+'</span>';for(i=0;i<t.length;i++)h+='<span>'+t[i]+'</span>';h+='</div>'}
 if(f[3].length){h+='<h4>Alias</h4>';for(i=0;i<f[3].length;i++)h+='<code>'+e(P+f[3][i])+'</code>'}
 h+='</div>'+arrows()+'<button class="btn big" id="cp" onclick="copyF()">\uD83D\uDCCB Salin fitur</button>';return h}
function view(){var h='<div class="ph"><div class="sc">'+banner(),i;
 if(S.v==1)h+='<div class="box prof"><img src="'+D.pp+'"><div><b>'+e(D.name)+'</b><span class="role">'+e(D.role)+'</span><div class="sm">'+(D.who?e(D.who)+' \u00B7 ':'')+'Limit '+e(D.limit)+'</div><div class="bar"></div></div></div><div class="box fill"><h3>Fitur pilihan<span>10</span></h3><div class="grid"></div><div class="legend">'+e(D.legend)+'</div><button class="btn" onclick="roll(1)">\uD83C\uDFB2 Acak fitur</button></div>';
 if(S.v==0)h+='<div class="box fill"><h3>Kategori<span>'+C.length+'</span></h3>'+search()+'<div class="list"></div>'+arrows()+'</div>';
 if(S.v==3){var c=C[S.c];h+='<div class="box fill"><div class="hd"><button class="back" onclick="go(0)">\u2039 Kembali</button><div class="ct"><i>'+e(c[0])+'</i>'+e(cap(c[1]))+'<span class="cnt">'+c[3]+'</span></div></div>'+search()+'<div class="list"></div>'+arrows()+'</div>'}
 if(S.v==4)h+='<div class="box fill">'+detail()+'</div>';
 if(S.v==2){h+='<div class="box fill"><h3>Tentang '+e(D.botName)+'<span>\u2661</span></h3>';for(i=0;i<D.info.length;i++)h+='<div class="row"><span>'+e(D.info[i][0])+'</span><b>'+e(D.info[i][1])+'</b></div>';h+='<p class="sm" style="margin-top:12px">'+e(D.about)+'</p></div>'}
 return h+'</div>'+nav()+'</div>'}
function mount(){var r=R();r.innerHTML=view();
 if(S.v==1)roll();if(S.v==0||S.v==3){fill();var l=$(r,".list"),st=S.st[key()];if(st)l.scrollTop=st}
 if(S.v==4){var d=$(r,".dt"),a=$(r,".arrows");if(d.scrollHeight<=d.clientHeight+2)a.style.display="none"}
 mstate()}
function go(k){S.v=k;S.nav=k;mount()}
function openC(k){S.c=k;S.v=3;S.nav=0;mount()}
function openF(i){var l=$(R(),".list");if(l)S.st[key()]=l.scrollTop;S.from={v:S.v,nav:S.nav};S.f=i;S.v=4;mount()}
function backF(){var b=S.from||{v:1,nav:1};S.v=b.v;S.nav=b.nav;mount()}
function copyF(){var f=F[S.f],t=P+f[0],b=document.getElementById("cp"),done=function(ok){b.className="btn big"+(ok?" ok":"");b.innerHTML=ok?"\u2713 Tersalin: "+e(t):"Tahan teks Format di atas lalu salin"};
 try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(function(){done(1)},function(){fb(t,done)});return}}catch(x){}fb(t,done)}
function fb(t,done){try{var a=document.createElement("textarea");a.value=t;a.style.cssText="position:fixed;opacity:0;top:0";document.body.appendChild(a);a.focus();a.select();var ok=document.execCommand("copy");document.body.removeChild(a);done(ok)}catch(x){done(0)}}
// Musik: data base64 (MU) disematkan di elemen audio. Kalau elemennya menolak / diam saja, data yang sama didecode lewat Web Audio.
var A=document.getElementById("au"),X=null,N=null,MODE="el",ON=false,WAIT=false,LAST=0;
function mstate(){var w=document.getElementById("w");if(!w)return;w.className="wrap"+(ON?" pl":"")+(S.merr?" er":"")}
function mfail(){ON=false;WAIT=false;S.merr=1;mstate()}
function bytes(){var b=atob(MU.slice(MU.indexOf(",")+1)),u=new Uint8Array(b.length),i;for(i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer}
function viaWeb(){var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return mfail();MODE="wa";WAIT=true;
 try{if(!X)X=new AC();X.resume();X.decodeAudioData(bytes(),function(buf){try{N=X.createBufferSource();N.buffer=buf;N.loop=true;N.connect(X.destination);N.start(0);X.resume();WAIT=false;ON=true;S.merr=0;mstate()}catch(x){mfail()}},mfail)}catch(x){mfail()}}
function play(){if(MODE=="wa"){if(!N)return viaWeb();X.resume();ON=true;return mstate()}
 var t0=A.currentTime,p;try{p=A.play()}catch(x){return viaWeb()}
 ON=true;mstate();if(p&&p.catch)p.catch(function(){if(MODE=="el"&&ON){ON=false;viaWeb()}});
 setTimeout(function(){if(MODE=="el"&&ON&&!A.paused&&A.currentTime-t0<0.15){ON=false;A.pause();viaWeb()}},1500)}
function tog(){if(!A||WAIT)return;S.merr=0;if(ON){ON=false;if(MODE=="wa")X.suspend();else A.pause();return mstate()}play()}
// sentuh & klik: satu ketukan hanya dihitung sekali
function tap(ev){var n=ev.target;while(n&&n!==document){if(String(n.className)=="mus"){var now=Date.now();if(ev.type=="touchend"&&ev.cancelable)ev.preventDefault();if(now-LAST<350)return;LAST=now;return tog()}n=n.parentNode}}
document.addEventListener("click",tap);document.addEventListener("touchend",tap,{passive:false});
if(A)A.onerror=function(){if(MODE=="el"&&ON){ON=false;viaWeb()}};
var d=document.createElement("div");d.className="slot";d.id="rt";document.getElementById("w").appendChild(d);mount();`;

/**
 * Susun HTML lengkap. images = { banner, bg } (data URI, boleh kosong), audio = data URI mp3 | '' (kosong = tanpa tombol musik).
 * Gambar kosong -> latar gradien tema (menu tetap tampil rapi tanpa gambar).
 */
export function renderRichHtml({ data, theme = 'scrapbook', banner = '', bg = '', audio = '' }) {
  const css = `${CSS}
.ph{background:${bg ? `linear-gradient(var(--veil),var(--veil)),url(${bg}) center/cover` : 'var(--fall)'}}
.ban b{background:${banner ? `url(${banner}) center/cover` : 'var(--acc)'}}`;
  const d = { ...data, music: !!audio };
  return `<style>:root{${THEMES[theme] || THEMES.scrapbook}}${css}</style><div class="wrap" id="w"></div>${audio ? `<audio id="au" loop preload="auto" src="${audio}"></audio>` : ''}<script>var D=${json(d)};var MU=${audio ? 'document.getElementById("au").getAttribute("src")' : '""'};${JS}</script>`;
}
