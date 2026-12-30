// .animeinfo <judul> : poster canvas berisi seluruh serialnya + tombol Karakter (semua nama di AniList, A-Z).
import { createCanvas } from '@napi-rs/canvas';
import { anilist } from '../../Library/Anime/populer.js';
import { sendBelow, btnCmd } from '../../Library/Core/listbtn.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';

const jeda = (ms) => new Promise((r) => setTimeout(r, ms));
export async function cariSerial(q) {
  const d = await anilist('query($q:String){Page(perPage:50){media(search:$q,type:ANIME,isAdult:false){id title{english romaji}format startDate{year}episodes}}}', { q });
  const k = q.toLowerCase();
  const cocok = d.media.filter((m) => `${m.title.english} ${m.title.romaji}`.toLowerCase().includes(k));
  const list = (cocok.length ? cocok : d.media.slice(0, 1)).sort((a, b) => (a.startDate.year || 9999) - (b.startDate.year || 9999));
  if (!list.length) throw new FriendlyError('Anime tidak ditemukan.');
  return list;
}

const simpan = new Map();
export async function semuaKarakter(q) {
  const key = q.toLowerCase();
  if (simpan.has(key)) return simpan.get(key);
  let ids = (await cariSerial(q)).map((m) => m.id);
  const nama = new Set();
  for (let page = 1; ids.length; page++) {
    const lanjut = [];
    for (let i = 0; i < ids.length; i += 10) {
      const d = await anilist('query($ids:[Int],$page:Int){Page(perPage:10){media(id_in:$ids){id characters(page:$page,perPage:25){pageInfo{hasNextPage}nodes{name{full}}}}}}', { ids: ids.slice(i, i + 10), page });
      for (const m of d.media) { m.characters.nodes.forEach((c) => c.name.full && nama.add(c.name.full.trim())); if (m.characters.pageInfo.hasNextPage) lanjut.push(m.id); }
      await jeda(2100);   // batas AniList ±30 request per menit
    }
    ids = lanjut;
  }
  const hasil = [...nama].sort((a, b) => a.localeCompare(b));
  simpan.set(key, hasil);
  return hasil;
}

export function poster(q, list) {
  const W = 1080, H = 200 + list.length * 64 + 40;
  const cv = createCanvas(W, H), g = cv.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#2a1b52'); bg.addColorStop(1, '#0d0a18');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const font = (n, b = '') => `${b} ${n}px "DejaVu Sans", sans-serif`;
  g.fillStyle = '#ffd36b'; g.font = font(58, 'bold'); g.fillText(q.toUpperCase(), 50, 90, W - 100);
  g.fillStyle = '#b9a9e8'; g.font = font(30); g.fillText(`${list.length} judul dalam serial ini`, 50, 145);
  list.forEach((m, i) => {
    const y = 210 + i * 64;
    g.fillStyle = '#ffd36b'; g.font = font(28, 'bold'); g.fillText(String(m.startDate.year || '?'), 50, y);
    g.fillStyle = '#fff'; g.font = font(28); g.fillText(m.title.english || m.title.romaji, 160, y, 690);
    g.fillStyle = '#b9a9e8'; g.font = font(22); g.fillText(`${m.format || '-'}${m.episodes ? ` · ${m.episodes} eps` : ''}`, 870, y, 170);
  });
  return cv.toBuffer('image/png');
}

const bersih = (t) => String(t || '-').replace(/~![\s\S]*?!~/g, '').replace(/<[^>]+>/g, '').replace(/__|\*\*/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\n{3,}/g, '\n\n').trim();
const potong = (t, n) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

export async function detailSerial(id) {
  const d = await anilist('query($id:Int){Page(perPage:1){media(id:$id){status averageScore genres source description studios(isMain:true){nodes{name}}staff(perPage:25,sort:RELEVANCE){edges{role node{name{full}}}}characters(perPage:20,sort:[ROLE,RELEVANCE]){edges{role node{id name{full}}}}}}}', { id });
  const m = d.media[0];
  const peran = (re) => [...new Set(m.staff.edges.filter((e) => re.test(e.role)).map((e) => e.node.name.full))].join(', ') || '-';
  return {
    info: [`Pencipta : ${peran(/^original (creator|story)/i)}`, `Sutradara : ${peran(/^(chief )?director$/i)}`, `Musik : ${peran(/^music/i)}`, `Studio : ${m.studios.nodes.map((x) => x.name).join(', ') || '-'}`,
      `Sumber : ${m.source || '-'}`, `Status : ${m.status || '-'}`, `Skor : ${m.averageScore || '-'}/100`, `Genre : ${m.genres.join(', ') || '-'}`, '', potong(bersih(m.description), 700)],
    karakter: m.characters.edges.map((e) => ({ id: e.node.id, nama: e.node.name.full, peran: e.role })),
  };
}

export async function infoKarakter(q) {
  const byId = /^\d+$/.test(q);
  const d = await anilist(`query($v:${byId ? 'Int' : 'String'}){Page(perPage:1){characters(${byId ? 'id' : 'search'}:$v){name{full native}gender age dateOfBirth{month day}image{large}description media(perPage:6,sort:POPULARITY_DESC,type:ANIME){edges{characterRole node{title{english romaji}}voiceActors{name{full native}languageV2}}}}}}`, { v: byId ? Number(q) : q });
  const c = d.characters[0];
  if (!c) throw new FriendlyError('Karakter tidak ditemukan.');
  const suara = new Map();
  for (const e of c.media.edges) for (const v of e.voiceActors) suara.set(`${v.languageV2}|${v.name.full}`, `• ${v.languageV2 || '-'} : ${v.name.full}${v.name.native ? ` (${v.name.native})` : ''}`);
  const lahir = c.dateOfBirth?.day ? `${c.dateOfBirth.day}/${c.dateOfBirth.month}` : '-';
  return {
    gambar: c.image?.large,
    teks: [`*${c.name.full}*${c.name.native ? ` (${c.name.native})` : ''}`, `Gender : ${c.gender || '-'}`, `Umur : ${c.age || '-'}`, `Lahir : ${lahir}`, '',
      '*Pengisi suara*', ...(suara.size ? [...suara.values()].slice(0, 15) : ['• Belum ada data']), '',
      '*Muncul di*', ...c.media.edges.map((e) => `• ${e.node.title.english || e.node.title.romaji} (${e.characterRole})`), '', potong(bersih(c.description), 800)].join('\n'),
  };
}

export default [
  {
    name: 'animeinfo', alias: ['infoanime'], cooldown: 8, slow: true, desc: 'Seluruh serial satu anime + karakter', usage: '<judul>',
    run: safe(async (ctx) => {
      const q = String(ctx.text || '').trim();
      if (!q) throw new FriendlyError(`Contoh: ${mainPrefix()}animeinfo Naruto`);
      const list = await cariSerial(q);
      const image = poster(q, list), utama = list.find((m) => m.format === 'TV') || list[0];
      const det = await detailSerial(utama.id);
      const text = [`*${utama.title.english || utama.title.romaji}* · ${list.length} judul`, '', ...det.info].join('\n');
      const rows = det.karakter.map((c) => ({ header: '', title: c.nama.slice(0, 24), description: `${c.peran} · ${c.nama}`.slice(0, 72), id: `cmd:charinfo ${c.id}` }));
      const buttons = [{ name: 'single_select', params: { title: '🎙️ Pilih Karakter', sections: [{ title: 'Karakter utama', rows }] } }, btnCmd('👥 Semua A-Z', `animechar ${q}`)];
      if (await sendBelow(ctx.sock, ctx.jid, { image, text, quoted: ctx.m, buttons, flow: true })) return;
      await ctx.send({ image, caption: `${text}\n\nKarakter: ${mainPrefix()}charinfo <nama>` });
    }),
  },
  {
    name: 'charinfo', alias: ['infokarakter'], cooldown: 5, slow: true, desc: 'Info karakter & pengisi suara', usage: '<nama>',
    run: safe(async (ctx) => {
      const q = String(ctx.text || '').trim();
      if (!q) throw new FriendlyError(`Contoh: ${mainPrefix()}charinfo Naruto Uzumaki`);
      const k = await infoKarakter(q);
      if (k.gambar) return ctx.send({ image: { url: k.gambar }, caption: k.teks });
      return ctx.reply(k.teks);
    }),
  },
  {
    name: 'animechar', hide: true, cooldown: 20, slow: true, desc: 'Semua karakter A-Z (tombol)', usage: '<judul>',
    run: safe(async (ctx) => {
      const q = String(ctx.text || '').trim();
      if (!q) throw new FriendlyError(`Contoh: ${mainPrefix()}animechar Naruto`);
      const nama = await semuaKarakter(q);
      for (let i = 0; i < nama.length; i += 400) {
        await ctx.reply([`*KARAKTER ${q.toUpperCase()}* (${i + 1}-${Math.min(i + 400, nama.length)} dari ${nama.length})`, '', ...nama.slice(i, i + 400)].join('\n'));
      }
    }),
  },
];
