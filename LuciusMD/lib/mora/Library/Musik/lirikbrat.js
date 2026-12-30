// Mesin .lirikbrat (video) / .lirikbratstc (stiker) : lirik gaya brat. TANPA API key (diadaptasi dari bot v23; sumber asli kode: Code Lyrics Brat, whatsapp.com/channel/0029VbDFKVS8PgsECt37jB0c).
// Lirik tersinkron dari LRCLIB, audio dari mesin .play, reff dipilih dari baris yang berulang (pengganti Gemini).
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import S from '../Core/setting.js';
import { FriendlyError } from '../Core/Jaringan/netutil.js';
import { ASSETS_DIR } from '../Core/paths.js';
import { ff, withTmp, addExif, STICKER_BUDGET } from '../Stiker/stk-core.js';

/** Bingkai brat: putih, teks Poppins, agak di atas tengah, rata kiri, maksimal sampai 70% lebar. margin = jarak foto dari tepi kanan. */
export const TATA = { W: 720, x: 40, y: 250, kanan: 500, margin: 10, bawah: 710, size: 66 };
export function susunBaris(g, words, maxW) {
  const rows = [];
  for (const w of words) {
    const coba = rows.length ? `${rows.at(-1)} ${w}` : w;
    if (rows.length && g.measureText(coba).width <= maxW) rows[rows.length - 1] = coba; else rows.push(w);
  }
  return rows;
}
/** Foto di 40% bagian kanan. Foto utuh (tidak dipotong); foto lebar dipangkas jadi kotak supaya tidak kekecilan. */
export async function siapkanFoto(buffer) {
  const { W, margin } = TATA, lebar = W - Math.round(W * 0.6) - margin;
  const tegak = await sharp(buffer).rotate().flatten({ background: '#ffffff' }).png().toBuffer({ resolveWithObject: true });
  let img = tegak.data;
  const { width, height } = tegak.info;
  if (width > height) img = await sharp(img).resize(height, height, { fit: 'cover', position: 'centre' }).toBuffer();
  const out = await sharp(img).resize(lebar, W, { fit: 'inside' }).png().toBuffer({ resolveWithObject: true });
  return { input: out.data, left: W - margin - out.info.width, top: Math.round((W - out.info.height) / 2) };
}
export async function bratFrame(text, penuh = text, foto = null) {
  const { createCanvas, GlobalFonts } = await import('@napi-rs/canvas');
  GlobalFonts.registerFromPath(path.join(ASSETS_DIR, 'Fonts', 'lirikbrat', 'Poppins-Medium.ttf'), 'MoraBratLirik');
  const { W, x, y, bawah } = TATA;
  const maxW = (foto ? Math.round(W * 0.6) - 20 : TATA.kanan) - x;   // ada foto: teks berhenti sebelum kolom foto
  const canvas = createCanvas(W, W), g = canvas.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, W);
  const pecah = (t) => t.toLowerCase().split(/\s+/).filter(Boolean);
  const semua = pecah(penuh);   // ukuran dihitung dari kalimat penuh supaya huruf tidak loncat-loncat
  let size = TATA.size;
  const font = () => { g.font = `${size}px MoraBratLirik`; };
  for (font(); size > 22 && (semua.some((w) => g.measureText(w).width > maxW) || susunBaris(g, semua, maxW).length * size * 1.25 > bawah - y); font()) size -= 2;
  g.fillStyle = '#111111'; g.textBaseline = 'top';
  susunBaris(g, pecah(text), maxW).forEach((r, i) => g.fillText(r, x, y + i * size * 1.25));
  const teks = await sharp(canvas.toBuffer('image/png')).blur(0.6).png().toBuffer();
  return foto ? sharp(teks).composite([foto]).png().toBuffer() : teks;
}

export const toSec = (t) => String(t || '').split(':').reduce((n, x) => n * 60 + Number(x), 0);
const norm = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();

/** Buang suara latar di dalam kurung, mis. "(Dinda)", termasuk kurung yang bersambung ke baris berikutnya. */
export function buangKurung(texts) {
  const hasil = texts.map((t) => String(t).replace(/（/g, '(').replace(/）/g, ')').replace(/\([^()]*\)|\[[^\[\]]*\]/g, ' '));
  for (let i = 0; i < hasil.length; i++) {
    const buka = hasil[i].search(/[(\[]/);
    if (buka < 0) continue;
    const tutup = [i + 1, i + 2].find((k) => /^[^(\[]*[)\]]/.test(hasil[k] || ''));
    if (tutup === undefined) continue;
    hasil[i] = hasil[i].slice(0, buka);
    for (let k = i + 1; k < tutup; k++) hasil[k] = '';
    hasil[tutup] = hasil[tutup].replace(/^[^)\]]*[)\]]/, '');
  }
  return hasil.map((t) => t.replace(/[()\[\]]/g, ' ').replace(/\s+/g, ' ').replace(/ ([,.!?])/g, '$1').replace(/^[\s,.\-–]+$/, '').trim());
}

export function parseLrc(lrc) {
  const lines = String(lrc || '').split('\n').map((l) => {
    const m = l.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/);
    return m ? { time: Number(m[1]) * 60 + Number(m[2]), text: m[3].trim() } : null;
  }).filter(Boolean);
  const bersih = buangKurung(lines.map((x) => x.text));
  return lines.map((x, i) => ({ time: x.time, text: bersih[i] })).filter((x) => x.text);
}

/** Index baris awal reff: deretan baris yang paling banyak berulang, diambil yang pertama muncul. */
export function findChorus(lines) {
  const freq = new Map();
  for (const l of lines) freq.set(norm(l.text), (freq.get(norm(l.text)) || 0) + 1);
  const score = lines.map((l, i) => lines.slice(i).filter((x) => x.time < l.time + 20).reduce((n, x) => n + freq.get(norm(x.text)) - 1, 0));
  const max = Math.max(0, ...score);
  if (!max) return Math.floor(lines.length * 0.3);
  return lines.findIndex((l, i) => freq.get(norm(l.text)) > 1 && score[i] >= max * 0.85);
}

/** Tentukan potongan lagu. range: '' | 'awal' | '1:15-1:45' | potongan lirik */
export function pickSegment(lines, range, total, panjang = 30) {
  let start, dur = panjang, mode = 'Auto reff';
  const r = String(range || '').trim();
  const clock = r.match(/^(\d+:\d{1,2})\s*-\s*(\d+:\d{1,2})$/);
  if (/^(awal|intro|start)$/i.test(r)) { start = 0; mode = 'Dari awal'; }
  else if (clock) { start = toSec(clock[1]); dur = Math.min(panjang === 30 ? 45 : 15, Math.max(3, toSec(clock[2]) - start)); mode = r; }
  else if (/^(reff|chorus)$/i.test(r)) start = Math.max(0, (lines[findChorus(lines)]?.time || 0) - 0.3);
  else if (/^(\d+:\d{1,2}|\d{1,3})$/.test(r)) { start = toSec(r); mode = `Mulai ${r}`; if (total && start >= total) throw new FriendlyError('Waktu mulai melewati panjang lagu.'); }
  else if (r) {
    const hit = lines.find((l) => norm(l.text).includes(norm(r)));
    if (!hit) throw new FriendlyError(`Potongan lirik "${r}" tidak ditemukan di lagu ini.`);
    start = Math.max(0, hit.time - 0.3); mode = r;
  } else start = Math.max(0, (lines[findChorus(lines)]?.time || 0) - 0.3);
  // bawaan / reff: ±30 detik, dibulatkan ke akhir baris lirik supaya tidak terpotong di tengah kalimat
  if (!clock && panjang === 30) {
    const batas = lines.map((l) => l.time - start).filter((t) => t >= 24 && t <= 36).sort((a, b) => Math.abs(a - 30) - Math.abs(b - 30))[0];
    if (batas) dur = batas;
  }
  if (total && start + dur > total) start = Math.max(0, total - dur);
  return { start, dur, mode };
}

const JEDA = 0;   // detik; positif = lirik dimundurkan, negatif = lirik dimajukan

/** Satu baris lirik = satu layar, kata muncul satu-satu mengikuti lama baris itu dinyanyikan. delay = lirik dimundurkan (detik). */
export function buildFrames(lines, start, dur, delay = JEDA) {
  const marks = [];
  lines.forEach((l, i) => {
    if (l.time < start - 0.4 || l.time >= start + dur - 0.5) return;
    const lama = Math.min((lines[i + 1]?.time ?? l.time + 4) - l.time, start + dur - l.time);
    const w = l.text.split(/\s+/).filter(Boolean);
    const step = Math.min(0.45, Math.max(0.12, (lama * 0.6) / Math.max(1, w.length)));
    w.forEach((_, k) => marks.push({ text: w.slice(0, k + 1).join(' '), penuh: l.text, t: l.time + k * step - start + delay }));
  });
  // dibulatkan ke 0,1 detik (= fps stiker) supaya tidak ada geser yang menumpuk
  const bulat = (t) => Math.round(Math.min(dur, Math.max(0, t)) * 10) / 10;
  const tampil = marks.map((m) => ({ ...m, t: bulat(m.t) })).filter((m) => m.t < dur).sort((a, b) => a.t - b.t);
  if (!tampil.length) throw new FriendlyError('Tidak ada lirik di rentang waktu itu.');
  const frames = [];
  if (tampil[0].t > 0) frames.push({ text: '', penuh: '', dur: tampil[0].t });
  tampil.forEach((m, i) => {
    const d = (tampil[i + 1]?.t ?? bulat(dur)) - m.t;
    if (d > 0.05) frames.push({ text: m.text, penuh: m.penuh, dur: d });
  });
  return frames;
}

/** Pilih video YouTube yang durasinya paling mirip dengan versi lirik (MV ber-intro bikin lirik meleset). */
export async function cocokkanVideo(search, v, hit, query) {
  if (!hit.duration) return v;
  const beda = (x) => Math.abs((toSec(x?.timestamp) || 9999) - hit.duration);
  let best = v;
  for (const q of [`${hit.artistName} ${hit.trackName} official audio`, `${hit.artistName} ${hit.trackName} lyrics`]) {
    if (beda(best) <= 2) break;
    if (/\b(?:remix|live|cover|sped|slowed|acoustic|akustik)\b/i.test(query)) break;   // versi khusus: jangan diganti
    const x = await search(q).catch(() => null);
    if (x && beda(x) < beda(best)) best = x;
  }
  return best;
}

async function syncedLyrics(query, seconds) {
  const cari = async (params) => {
    const res = await fetch(`${S.url('layanan.lrclib.base')}/api/search?${new URLSearchParams(params)}`, { headers: { 'User-Agent': 'Mora-WhatsApp-Bot/2.0' }, signal: AbortSignal.timeout(20_000) });
    const list = res.ok ? await res.json() : [];
    return (Array.isArray(list) ? list : []).filter((x) => x.syncedLyrics);
  };
  // beberapa cara cari: apa adanya, tanpa tanda "-", lalu judul + artis terpisah
  const [judul, artis] = query.split(/\s+-\s+/);
  const cara = [{ q: query }, { q: query.replace(/\s*-\s*/g, ' ') }, ...(artis ? [{ track_name: judul, artist_name: artis }, { track_name: judul }] : [])];
  for (const params of cara) {
    let hits = await cari(params);
    // cari judul saja: durasi harus mirip supaya tidak salah lagu
    if (params.track_name && !params.artist_name) hits = hits.filter((x) => !seconds || Math.abs((x.duration || 0) - seconds) <= 15);
    if (seconds) hits.sort((a, b) => Math.abs((a.duration || 0) - seconds) - Math.abs((b.duration || 0) - seconds));
    if (hits[0]) return hits[0];
  }
  return null;
}

/** Pisahkan opsi --rbg / --thumnail dari ketikan. Keyboard HP sering mengubah "--" jadi "—", jadi itu ikut diterima. */
export function bacaOpsi(raw) {
  const opsi = { rbg: false, thumb: false };
  const teks = String(raw).replace(/(?:--|—|–)\s*(rbg|removebg|thumbnail|thumnail|thumb)(?![\p{L}\p{N}])/giu, (_, k) => {
    if (/^(rbg|removebg)$/i.test(k)) opsi.rbg = true; else opsi.thumb = true;
    return ' ';
  }).replace(/\s+/g, ' ').trim();
  return { teks, ...opsi };
}

/** Sampul lagu dari Spotify -> Buffer gambar. */
async function sampulSpotify(judul) {
  try {
    const { searchSpotify } = await import('../Downloader/unduh.js');
    const { pilihLagu } = await import('./pilihlagu.js');
    const t = pilihLagu(judul, await searchSpotify(judul));
    let url = t?.image;
    if (!url && t?.url) {
      const o = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(t.url)}`, { signal: AbortSignal.timeout(20_000) });
      url = o.ok ? (await o.json()).thumbnail_url : '';
    }
    const res = url ? await fetch(url, { signal: AbortSignal.timeout(20_000) }) : null;
    if (res?.ok) return Buffer.from(await res.arrayBuffer());
  } catch (e) { console.log('[LIRIKBRAT] sampul Spotify gagal:', e?.message || e); }
  throw new FriendlyError('Thumbnail Spotify lagu ini tidak bisa diambil. Coba lagi, atau reply foto sendiri.');
}

/** Hapus latar foto: Enhanzo dulu, gagal -> model lokal (sama seperti .rbg). */
async function hapusLatar(buffer) {
  const png = await sharp(buffer).rotate().resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true }).png().toBuffer();
  try {
    const { removeBg } = await import('../Tools/enhanzo.js');
    return await removeBg(png);
  } catch (e) { console.log('[LIRIKBRAT] enhanzo gagal:', e?.message || e); }
  try {
    const { removeBgLokal } = await import('../Tools/removebglokal.js');
    return await removeBgLokal(png);
  } catch (e) { console.log('[LIRIKBRAT] rbg lokal gagal:', e?.message || e); }
  throw new FriendlyError('Latar foto gagal dihapus. Coba lagi, atau tanpa --rbg.');
}

/** return { video: Buffer, title, artist, mode } */
export async function makeLirikBrat(raw, { stiker = false, foto = null } = {}) {
  const { teks, rbg, thumb } = bacaOpsi(raw);
  const [query, range = ''] = teks.split('|').map((s) => s.trim());
  if (!query) throw new FriendlyError('Tulis judul lagunya juga.');
  if (rbg && !thumb && !foto) throw new FriendlyError('--rbg butuh foto: reply foto, atau tambah --thumnail.');
  const P = await import('../../Plugins/Musik/play.js');
  let v = await P.searchFirst(query);
  if (!v) throw new FriendlyError('Lagu tidak ditemukan.');
  const total = toSec(v.timestamp) || 0;
  const hit = await syncedLyrics(query, total);
  if (!hit) throw new FriendlyError('Lirik tersinkron lagu ini tidak ada di LRCLIB. Coba tulis "judul artis".');
  v = await cocokkanVideo(P.searchFirst, v, hit, query);
  const lines = parseLrc(hit.syncedLyrics);
  const seg = pickSegment(lines, range, toSec(v.timestamp) || 0, 30);
  const frames = buildFrames(lines, seg.start, seg.dur);
  // stiker: jangan diawali bingkai kosong (WhatsApp memakai bingkai pertama sebagai tampilan diamnya)
  if (stiker && !frames[0].text && frames[1]) frames.splice(0, 2, { ...frames[1], dur: frames[0].dur + frames[1].dur });
  let sumber = thumb ? await sampulSpotify(`${hit.trackName || query} ${hit.artistName || ''}`.trim()) : foto;
  if (sumber && rbg) sumber = await hapusLatar(sumber);
  const gambar = sumber ? await siapkanFoto(sumber) : null;
  const audio = Buffer.from(await P.fetchAudio(v));
  return withTmp(async (d) => {
    const list = [];
    for (let i = 0; i < frames.length; i++) {
      const file = path.join(d, `f${i}.png`);
      const png = await bratFrame(frames[i].text, frames[i].penuh, gambar);
      fs.writeFileSync(file, png);
      list.push(`file '${file}'`, `duration ${frames[i].dur.toFixed(3)}`);
    }
    list.push(list.at(-2));   // concat demuxer: bingkai terakhir harus diulang
    const txt = path.join(d, 'list.txt'), aud = path.join(d, 'audio.bin'), out = path.join(d, 'out.mp4');
    fs.writeFileSync(txt, list.join('\n'));
    fs.writeFileSync(aud, audio);
    if (stiker) {
      const webp = path.join(d, 'out.webp'), ogg = path.join(d, 'out.ogg');
      // libwebp_anim hanya menyimpan bagian yang berubah. Di atas ±1 MB stiker tidak bergerak di WhatsApp (lirik tidak muncul).
      let gambarStiker;
      for (const [sisi, mutu] of [[512, 50], [512, 30], [384, 25], [320, 15]]) {
        await ff(['-f', 'concat', '-safe', '0', '-i', txt, '-vf', `fps=10,scale=${sisi}:${sisi}`, '-t', String(seg.dur), '-c:v', 'libwebp_anim', '-loop', '0', '-q:v', String(mutu), '-an', webp], { timeout: 180_000 });
        gambarStiker = await addExif(fs.readFileSync(webp));
        if (gambarStiker.length <= STICKER_BUDGET) break;
      }
      if (gambarStiker.length > STICKER_BUDGET) throw new FriendlyError('Stikernya kebesaran. Pilih potongan yang lebih pendek, mis. | 1:15-1:25');
      await ff(['-ss', String(seg.start), '-t', String(seg.dur), '-i', aud, '-vn', '-ac', '1', '-c:a', 'libopus', '-b:a', '48k', ogg], { timeout: 120_000 });
      return { webp: gambarStiker, ogg: fs.readFileSync(ogg), seconds: seg.dur, title: hit.trackName || v.title, artist: hit.artistName || v.author, mode: seg.mode };
    }
    await ff(['-f', 'concat', '-safe', '0', '-i', txt, '-ss', String(seg.start), '-t', String(seg.dur), '-i', aud,
      '-map', '0:v', '-map', '1:a', '-vf', 'fps=30,scale=720:720,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-c:a', 'aac', '-t', String(seg.dur), '-movflags', '+faststart', out], { timeout: 180_000 });
    return { video: fs.readFileSync(out), title: hit.trackName || v.title, artist: hit.artistName || v.author, mode: seg.mode };
  });
}
