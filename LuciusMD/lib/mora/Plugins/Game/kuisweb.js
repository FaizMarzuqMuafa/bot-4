// .kuisweb [kimia] : kuis pilihan ganda yang ditap langsung di kartu web. Skor tidak disimpan.
import fs from 'node:fs';
import { sendRichHtml, json } from '../../Library/Menu/Rich/richhtml.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';

const acak = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function susun(tabel) {
  const isi = JSON.parse(fs.readFileSync(new URL(`../../../../assets/gamedata/${tabel}.json`, import.meta.url))).map((x) => [0, x.soal || x.unsur, x.jawaban || x.lambang]);
  const semua = [...new Set(isi.map((r) => String(r[2])))];
  return acak(isi).slice(0, 5).map((r) => {
    const benar = String(r[2]);
    const tanya = tabel === 'tebakkimia' ? `Simbol kimia dari ${r[1]}?` : String(r[1]);
    return { q: tanya, a: benar, o: acak([benar, ...acak(semua.filter((x) => x !== benar)).slice(0, 3)]) };
  });
}

export const html = (soal) => `<style>body{margin:0;font-family:sans-serif;background:#10221c;color:#f3ead2}#k{padding:16px}
button{display:block;width:100%;margin:8px 0;padding:14px;border:1px solid #c9a75a;border-radius:12px;background:#17332a;color:#f3ead2;font-size:16px}</style>
<div id="k"></div><script>
var S=${json(soal)},n=0,skor=0,k=document.getElementById('k'),kunci=false;
function tombol(t,f){var b=document.createElement('button');b.textContent=t;b.onclick=f;k.appendChild(b);return b}
function teks(t,tag){var e=document.createElement(tag);e.textContent=t;k.appendChild(e)}
function tampil(){k.innerHTML='';kunci=false;
if(n>=S.length){teks('Skor kamu: '+skor+' / '+S.length,'h2');tombol('Ulangi',function(){n=0;skor=0;tampil()});return}
var s=S[n];teks('Soal '+(n+1)+' / '+S.length,'small');teks(s.q,'h3');
var semua=[];s.o.forEach(function(o){var b=tombol(o,function(){if(kunci)return;kunci=true;
if(o===s.a){skor++}else{b.style.background='#7a2a2a'}
semua.forEach(function(x){if(x.textContent===s.a)x.style.background='#2e7d4f'});
tombol('Lanjut',function(){n++;tampil()})});semua.push(b)})}
tampil();
</script>`;

export default {
  sec: 'Kuis', name: 'kuisweb', alias: ['kuistap'], cooldown: 10,
  desc: 'Kuis tap langsung di kartu (kimia = simbol kimia)', usage: '[kimia]',
  run: safe(async (ctx) => {
    const tabel = /kimia/i.test(ctx.text || '') ? 'tebakkimia' : 'trivia';
    try {
      await sendRichHtml(ctx.sock, ctx.jid, html(susun(tabel)), { type: 'foa', title: 'Kuis Lucius', fallback: 'Buka kartu untuk main kuis.' });
    } catch (e) { console.log('[KUISWEB]', e?.message || e); throw new FriendlyError('Kartu kuis gagal dikirim.'); }
  }),
};
