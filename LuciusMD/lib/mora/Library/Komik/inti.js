// Inti menu komik: sesi tombol (6 jam, disimpan ke disk), filter konten dewasa, tampilan daftar / detail / chapter. Sumber data: ./hatsu.js
import fs from 'fs';
import path from 'path';
import * as hatsu from './hatsu.js';
import { rakKomik, posterDetail, kartuChapter } from './kanvas.js';
import { card } from '../Menu/ui.js';
import { mainPrefix } from '../Core/settings.js';
import { sendPickCard } from '../Core/listbtn.js';
import { safe, FriendlyError } from '../Core/Jaringan/netutil.js';
import { DATA_DIR } from '../Core/paths.js';

export { hatsu, safe, FriendlyError };
export const cut = (s, n) => { const t = String(s ?? ''); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

/* ---------- filter dewasa (bot dipakai di grup umum) ---------- */
const TERLARANG = /^(adult|hentai|smut|ecchi|erotica|porn(ographic)?|lolicon|shotacon|loli|shota|yaoi hentai)$/i;
export const aman = (m) => !!m && m.isAdult !== true && !(m.genres || []).some((g) => TERLARANG.test(String(g.name || g.slug || '').trim()));
export const genreAman = (nama) => !TERLARANG.test(String(nama || '').replace(/-/g, ' ').trim());

/** Terjemahkan error scraper jadi pesan rapi. */
export async function api(janji) {
  try { return await janji; } catch (e) {
    if (e instanceof FriendlyError) throw e;
    console.log('[KOMIK] api:', e?.code || '', e?.message || e);
    throw new FriendlyError(e?.code === 'NOT_FOUND' ? 'Komik / chapter tidak ditemukan.' : e?.code === 'INVALID_INPUT' ? e.message : 'Server komik sedang tidak bisa dihubungi. Coba lagi sebentar.');
  }
}

/* ---------- sesi ---------- */
const TTL = 6 * 3_600_000, MAKS = 150, FILE = path.join(DATA_DIR, 'komik-sesi.json');
const SESI = new Map(), TERAKHIR = new Map();
try {
  for (const [k, v] of JSON.parse(fs.readFileSync(FILE, 'utf8'))) if (Date.now() - v.at < TTL) SESI.set(k, v);
} catch { /* belum ada */ }
let jeda = null;
export function simpan() {
  clearTimeout(jeda);
  jeda = setTimeout(() => { fs.promises.writeFile(FILE, JSON.stringify([...SESI])).catch(() => {}); }, 1500);
  jeda.unref?.();
}
export function buatSesi(jid, tipe, data) {
  for (const [k, v] of SESI) if (Date.now() - v.at > TTL) SESI.delete(k);
  while (SESI.size >= MAKS) SESI.delete(SESI.keys().next().value);
  const sid = `k${Math.random().toString(36).slice(2, 7).padEnd(5, '0')}`;
  SESI.set(sid, { ...data, tipe, jid, at: Date.now() });
  TERAKHIR.set(`${jid}|${tipe}`, sid); simpan();
  return sid;
}
/** Sesi dari tombol ("<kode> <nilai>") atau ketikan manual ("<nilai>" -> sesi terakhir di chat ini). */
export function ambilSesi(ctx, tipe) {
  const a = (ctx.args || []).map(String).filter(Boolean);
  const adaKode = /^k[a-z0-9]{5}$/.test(a[0] || '');
  const sid = adaKode ? a[0] : TERAKHIR.get(`${ctx.jid}|${tipe}`);
  const s = sid && SESI.get(sid);
  if (!s || s.jid !== ctx.jid || s.tipe !== tipe || Date.now() - s.at > TTL) throw new FriendlyError(`Daftarnya sudah kedaluwarsa. Mulai lagi: ${mainPrefix()}komik <judul>`);
  s.at = Date.now(); TERAKHIR.set(`${ctx.jid}|${tipe}`, sid);
  return { sid, s, sisa: adaKode ? a.slice(1) : a };
}
export const sesi = (sid) => SESI.get(sid);

/** Semua pilihan digabung ke SATU tombol daftar (per bagian) + maksimal 1 tombol cepat. */
export async function kartuRingkas(ctx, { tombol = '📖 Menu', bagian = [], cepat = null, ...opsi }) {
  const sections = bagian.filter((b) => b.rows.length);
  const nav = [...(sections.length ? [{ text: tombol, sections }] : []), ...(cepat ? [cepat] : [])];
  return sendPickCard(ctx, { ...opsi, rows: [], nav });
}
const baris = (title, id, description = '') => ({ header: '', title, description, id });

/** Baris pindah halaman: sebelum, berikutnya, lalu lompat ke halaman lain (dibatasi supaya daftar tidak kepanjangan). */
function barisHalaman(perintah, sid, kini, total) {
  if (total < 2) return [];
  const langkah = Math.max(1, Math.ceil(total / 20));
  const nomor = new Set([1, total, kini - 1, kini + 1]);
  for (let x = 1; x <= total; x += langkah) nomor.add(x);
  return [...nomor].filter((x) => x >= 1 && x <= total && x !== kini).sort((a, b) => a - b)
    .map((x) => baris(`${x === kini + 1 ? '➡️ ' : x === kini - 1 ? '⬅️ ' : ''}Halaman ${x}`, `cmd:${perintah} ${sid} ${x}`));
}

/* ---------- daftar komik ---------- */
/** Sumber daftar. 'tetap' = semua item sudah ada di sesi; lainnya diambil per halaman dari server. */
async function ambilHalaman(s, hal) {
  if (s.sumber.jenis === 'tetap') {
    const total = Math.max(1, Math.ceil(s.sumber.items.length / 25));
    const h = Math.min(total, Math.max(1, hal));
    return { items: s.sumber.items.slice((h - 1) * 25, h * 25), hal: h, total, jumlah: s.sumber.items.length };
  }
  const h = Math.min(s.total || Infinity, Math.max(1, hal));
  if (s.sumber.jenis === 'genre') {
    const r = await api(hatsu.byGenre(s.sumber.slug, { page: h, limit: 25 }));
    return { items: r.items.filter(aman), hal: h, total: r.totalPages || Math.max(1, Math.ceil(r.total / 25)), jumlah: r.total };
  }
  const r = await api(hatsu.catalog({ ...s.sumber.opsi, page: h }));
  s.per = s.per || r.items.length || 1;
  return { items: r.items.filter(aman), hal: h, total: Math.max(1, Math.ceil(r.total / s.per)), jumlah: r.total };
}
const ringkas = (m) => ({ slug: m.slug, title: m.title, cover: m.cover, type: m.type, score: m.score, status: m.status, ch: m.latestChapter?.number ?? m.chaptersCount ?? null });

export async function tampilDaftar(ctx, sid, mau) {
  const s = SESI.get(sid), r = await ambilHalaman(s, Number(mau) || 1);
  if (!r.items.length) throw new FriendlyError('Tidak ada komik yang bisa ditampilkan.');
  s.hal = r.hal; s.total = r.total; s.items = r.items.map(ringkas); simpan();
  const rows = s.items.map((m, i) => ({ header: '', title: cut(`${i + 1}. ${m.title}`, 24), description: cut([m.title, m.type, m.score ? `★${m.score}` : '', m.ch != null ? `Ch.${m.ch}` : ''].filter(Boolean).join(' · '), 72), id: `cmd:komikpilih ${sid} ${i + 1}` }));
  const info = `Halaman ${r.hal}/${r.total} · total ${r.jumlah} judul`;
  let text;
  for (let w = 30; w >= 12; w -= 3) {
    text = card('KOMIK', [s.judul, info, '', ...s.items.map((m, i) => `${i + 1}. ${cut(m.title, w)}`), '', 'Tekan Pilih Komik.']);
    if (text.length <= 1000) break;
  }
  if (text.length > 1000) text = card('KOMIK', [s.judul, info, '', 'Tekan Pilih Komik.']);
  await kartuRingkas(ctx, {
    image: await rakKomik(s.items, { judul: s.judul, sub: info }), text, tombol: '📚 Pilih Komik', footer: `Halaman ${r.hal}/${r.total}`,
    bagian: [{ title: 'Komik', rows }, { title: 'Halaman lain', rows: barisHalaman('komikhal', sid, r.hal, r.total) }],
    cepat: r.hal < r.total ? { text: `Hal ${r.hal + 1} ➡️`, id: `cmd:komikhal ${sid} ${r.hal + 1}` } : null,
  });
}
export async function mulaiDaftar(ctx, judul, sumber) {
  if (sumber.jenis === 'tetap') {
    sumber = { jenis: 'tetap', items: sumber.items.filter(aman).map(ringkas) };
    if (!sumber.items.length) throw new FriendlyError('Komik tidak ditemukan.');
  }
  await tampilDaftar(ctx, buatSesi(ctx.jid, 'daftar', { judul, sumber }), 1);
}

export async function cariKomik(q) {
  if (q.length < 3) throw new FriendlyError('Judul minimal 3 huruf.');
  if (q.length > 80) throw new FriendlyError('Judulnya kepanjangan, maksimal 80 huruf.');
  return (await api(hatsu.search(q))).items.filter(aman);
}
/** Judul -> hasil paling cocok. */
export async function satuKomik(q) {
  const items = await cariKomik(q);
  if (!items.length) throw new FriendlyError(`"${cut(q, 40)}" tidak ditemukan.`);
  const l = q.toLowerCase();
  return items.find((m) => m.title.toLowerCase() === l) || items[0];
}

/* ---------- detail + daftar chapter ---------- */
const urutCh = (list) => list.filter((c) => c && c.number != null).map((c) => c.number).sort((a, b) => Number(a) - Number(b));

export async function bukaKomik(ctx, slug, daftarSid = null) {
  const sid = await sesiDariSlug(ctx, slug);
  SESI.get(sid).daftarSid = daftarSid;
  await tampilChapter(ctx, sid, 1, true);
}

export async function tampilChapter(ctx, sid, mau, lengkap = false) {
  const s = SESI.get(sid), d = s.info, total = Math.max(1, Math.ceil(s.ch.length / 25));
  const hal = Math.min(total, Math.max(1, Number(mau) || 1)), bagian = s.ch.slice((hal - 1) * 25, hal * 25);
  s.hal = hal; simpan();
  const rows = bagian.map((n, i) => ({ header: '', title: `Chapter ${n}`, description: cut(d.title, 72), id: `cmd:komikch ${sid} ${(hal - 1) * 25 + i + 1}` }));
  const lain = [];
  if (s.ch.length) lain.push(baris('▶️ Chapter Awal', `cmd:komikch ${sid} 1`));
  if (s.daftarSid && SESI.get(s.daftarSid)) lain.push(baris('🔙 Hasil', `cmd:komikhal ${s.daftarSid} ${SESI.get(s.daftarSid).hal || 1}`));
  const kepala = [`📖 ${cut(d.title, 60)}`, `${d.type || '-'} · ${d.status || '-'} · ★${d.score || '-'} · ${s.ch.length} chapter`];
  const kaki = s.ch.length ? ['', `◈ Chapter ${bagian[0]} – ${bagian.at(-1)}${total > 1 ? ` (halaman ${hal}/${total})` : ''}`, 'Tekan Pilih Chapter.'] : ['', 'Belum ada chapter.'];
  const tengah = lengkap ? [`Genre: ${cut((d.genres || []).map((g) => g.name).join(', ') || '-', 120)}`, '', cut(d.synopsis || 'Sinopsis belum tersedia.', 420)] : [];
  await kartuRingkas(ctx, {
    image: await posterDetail(d), text: card('KOMIK', [...kepala, ...tengah, ...kaki]), tombol: '📖 Pilih Chapter', footer: total > 1 ? `Halaman ${hal}/${total}` : '',
    bagian: [{ title: s.ch.length ? `Chapter ${bagian[0]}–${bagian.at(-1)}` : 'Chapter', rows }, { title: 'Halaman lain', rows: barisHalaman('komikchhal', sid, hal, total) }, { title: 'Lainnya', rows: lain }],
    cepat: s.ch.length > 1 ? { text: '⏭️ Terbaru', id: `cmd:komikch ${sid} ${s.ch.length}` } : null,
  });
}

/** Kartu satu chapter: pilih PDF / gambar, pindah chapter. `n` = urutan 1.. di sesi. */
export async function tampilBaca(ctx, sid, n) {
  const s = SESI.get(sid), i = Number(n);
  if (!Number.isInteger(i) || i < 1 || i > s.ch.length) throw new FriendlyError(`Tulis nomor urut 1-${s.ch.length}.`);
  const nomor = s.ch[i - 1];
  const c = await api(hatsu.chapter(s.info.slug, nomor));
  if (c.isAdult === true) throw new FriendlyError('Chapter ini berlabel dewasa, tidak ditampilkan.');
  if (!c.pages.length) throw new FriendlyError('Chapter ini belum punya halaman gambar.');
  const rows = [
    baris('📄 Baca sebagai PDF', `cmd:komikpdf ${sid} ${i}`, `${c.pages.length} halaman dalam 1 file`),
    baris('🖼️ Baca sebagai Gambar', `cmd:komikgambar ${sid} ${i} 1`, `Semua ${c.pages.length} halaman dalam album`),
  ];
  const pindah = [];
  if (i > 1) pindah.push(baris(`⬅️ Chapter ${s.ch[i - 2]}`, `cmd:komikch ${sid} ${i - 1}`));
  if (i < s.ch.length) pindah.push(baris(`➡️ Chapter ${s.ch[i]}`, `cmd:komikch ${sid} ${i + 1}`));
  pindah.push(baris('🔙 Daftar Chapter', `cmd:komikchhal ${sid} ${Math.ceil(i / 25)}`));
  await kartuRingkas(ctx, {
    image: await kartuChapter({ cover: s.info.cover, title: s.info.title, number: nomor, pages: c.pages.length, type: s.info.type }),
    text: card('KOMIK', [`📖 ${cut(s.info.title, 60)}`, `Chapter ${nomor} · ${c.pages.length} halaman`, '', 'Pilih cara membaca lewat tombol.']),
    tombol: '📚 Cara Baca', footer: `Chapter ${nomor}`,
    bagian: [{ title: 'Baca', rows }, { title: 'Pindah', rows: pindah }],
    cepat: i < s.ch.length ? { text: `Ch.${s.ch[i]} ➡️`, id: `cmd:komikch ${sid} ${i + 1}` } : null,
  });
}

/** Sesi komik dari judul (perintah langsung tanpa lewat daftar). */
export async function sesiDariSlug(ctx, slug) {
  const d = await api(hatsu.detail(slug));
  if (!aman(d)) throw new FriendlyError('Komik ini berlabel dewasa, tidak ditampilkan.');
  let ch = urutCh(d.chapters);
  if (!ch.length || (d.chaptersCount && ch.length < d.chaptersCount)) ch = urutCh((await api(hatsu.chapters(d.slug))).items);
  return buatSesi(ctx.jid, 'komik', { info: { slug: d.slug, title: d.title, cover: d.cover, type: d.type, status: d.status, score: d.score, views: d.views, genres: d.genres, synopsis: cut(d.synopsis || '', 600), chaptersCount: ch.length, url: d.url }, ch, daftarSid: null });
}

/* ---------- pembantu definisi command ---------- */
export const perintah = (o) => ({ slow: true, card: false, cooldown: 5, sec: 'Komik', alias: [], usage: '', ...o, run: safe(o.run) });
export const tersembunyi = (o) => perintah({ hide: true, cooldown: 2, ...o });
