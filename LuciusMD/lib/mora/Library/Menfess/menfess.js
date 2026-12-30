/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Menfess — pesan anonim lewat chat PRIBADI bot (porting dari bot Elysia, command dibuat lebih singkat).
// Bukan "mode group": hidup/mati sendiri lewat `.menfess on|off` (settings.menfess, owner/partner).
//
// Data: Database/menfess.db (tabel menfess)  ->  { pesan, msg, users }
//   pesan : { ID: { a:{ids,chat}, b:{ids,chat}, t, last, pesan, log[], kirim[], tutup?, dilapor?, terungkap? } }   a = pengirim, b = penerima
//   msg   : { idPesanWA: { id: ID, side: 'a'|'b' } }   side = pesan itu DIANTAR ke siapa (supaya reply pesan bot bisa dilacak)
//   users : { kunci: { ids, nama, day, n, nb, last, tolak, blokir:[ids...], lapor } }
// Ban menfess: Database/menfess.db (tabel ban) (recordStore, sama seperti ban bot biasa).
// Semua pencocokan orang memakai DAFTAR id (nomor + LID) lewat sameUser/expandIds, bukan nomor saja.
import config from '../Core/config.js';
import { settings, mainPrefix } from '../Core/settings.js';
import { db, save } from '../Core/database.js';
import { recordStore } from '../Core/records.js';
import { sameUser, userPart, pnJid, numberOf, uniq } from '../Core/identity.js';
import { expandIds, banOf, owners, mainOwnerNumbers } from '../Core/stores.js';
import { markSent } from '../Log/sent.js';
import { sendBelow } from '../Core/listbtn.js';
import { q, ok, err, info } from '../Menu/ui.js';
import { wib } from '../Core/time.js';
import { unwrapViewOnce, cachedViewOnce, downloadMediaBuffer } from '../Media/viewonce.js';
import { moraStyle } from '../Menu/style.js';

const DEFAULTS = {
  maxPanjang: 500,
  maxPerHari: 10,
  maxBalasPerHari: 100,
  jedaBalasDetik: 2,          // jeda antar balasan (obrolan cepat / banyak stiker tetap lancar)
  maxMediaMB: 16,             // ukuran maksimal satu media
  izinDokumen: true,          // false = dokumen tidak boleh dikirim lewat menfess
  mediaSekaliLihat: false,    // true = SEMUA media dijadikan sekali-lihat; false = ikut aslinya (sekali-lihat tetap sekali-lihat)
  chatMenit: 5,               // lama satu ronde chat setelah penerima menekan Terima / Lanjut
  maxPerTujuan: 3,
  jedaDetik: 15,
  kedaluwarsaJam: 72,
  simpanHari: 14,
  laporBan: 3,
  blokirLink: true,
  blokirNomor: true,
  kataTerlarang: [],
};
export const cfg = () => ({ ...DEFAULTS, ...(config.menfess || {}) });
export const aktifFitur = () => settings.menfess !== false;

const D = db('menfess/menfess', { pesan: {}, msg: {}, users: {} });
export const bans = recordStore('menfess/ban');
const simpan = () => save('menfess/menfess');
export const data = () => D;

/** Gabungkan baris untuk ok()/err()/info(): baris ke-2 dst harus diawali "> " supaya tetap di dalam kutipan. */
export const L = (...lines) => lines.flat().filter((x) => x !== undefined && x !== null && x !== false).join('\n> ');

// ───────── dasar ─────────

export const hariIni = (t = Date.now()) => { const w = wib(t); return `${w.y}-${String(w.m).padStart(2, '0')}-${String(w.d).padStart(2, '0')}`; };
export const idsOf = (ctx) => expandIds(ctx.sender.ids);
const numOf = (ids = []) => numberOf(expandIds(ids));
export const potong = (s, n = 35) => (String(s).length > n ? `${String(s).slice(0, n)}…` : String(s));
const jam = (t) => { const w = wib(t); const p = (n) => String(n).padStart(2, '0'); return `${p(w.d)}/${p(w.m)} ${p(w.h)}:${p(w.mi)}`; };
export { jam as waktuPendek };

/** 08xx / 8xx / +62 8xx -> 628xx. String kosong kalau tidak valid. */
export function nomorValid(input) {
  let n = String(input || '').replace(/\D/g, '');
  if (!n) return '';
  if (n.startsWith('0')) n = `62${n.slice(1)}`;
  else if (n.startsWith('8')) n = `62${n}`;
  return n;
}

function userRec(ids, buat = true) {
  const all = expandIds(ids);
  let rec = Object.values(D.users).find((r) => sameUser(r.ids || [], all));
  if (!rec && buat) {
    const key = numberOf(all) || `lid:${userPart(all[0])}`;
    rec = D.users[key] = { ids: uniq(all), nama: '', day: '', n: 0, nb: 0, last: 0, tolak: false, blokir: [], lapor: 0 };
    simpan();
  } else if (rec) {
    const merged = uniq([...(rec.ids || []), ...all]);
    if (merged.length !== rec.ids.length) { rec.ids = merged; simpan(); }
  }
  return rec;
}
export const userDari = (ctx) => userRec(idsOf(ctx));

function hitungHari(rec) {
  const h = hariIni();
  if (rec.day !== h) { rec.day = h; rec.n = 0; rec.nb = 0; }
  return rec;
}

// ───────── validasi ─────────

/** Teks error kalau isi tidak boleh, null kalau aman. */
export function cekIsi(pesan, c = cfg()) {
  const t = String(pesan || '').trim();
  if (!t) return 'Pesan tidak boleh kosong.';
  if (t.length > c.maxPanjang) return `Pesan terlalu panjang (maks ${c.maxPanjang} karakter).`;
  if (c.blokirLink && /(https?:\/\/|www\.|wa\.me|chat\.whatsapp\.com|\b[a-z0-9-]+\.(com|net|org|xyz|io|me|co|link|site|online|my\.id|id)\b)/i.test(t)) return 'Pesan tidak boleh berisi link.';
  if (c.blokirNomor) {
    const rapat = t.replace(/[\s.\-()]/g, '');
    if (/(\+?62|0)8\d{7,12}/.test(rapat) || /\d{10,}/.test(rapat)) return 'Pesan tidak boleh berisi nomor telepon.';
  }
  const low = t.toLowerCase();
  for (const w of c.kataTerlarang || []) if (w && low.includes(String(w).toLowerCase())) return 'Pesan mengandung kata yang tidak diizinkan.';
  return null;
}

const bannedMsg = (b) => L('Kamu dilarang memakai menfess.', b.reason ? `Alasan: ${b.reason}` : '');

function cekBatas(rec, { balas = false, owner = false } = {}) {
  if (owner) return null;
  const c = cfg();
  hitungHari(rec);
  if (balas) { if (rec.nb >= c.maxBalasPerHari) return `Batas balasan menfess hari ini sudah habis (${rec.nb}/${c.maxBalasPerHari}).`; }
  else if (rec.n >= c.maxPerHari) return `Batas kirim menfess hari ini sudah habis (${rec.n}/${c.maxPerHari}). Coba lagi besok ya.`;
  const sisa = Math.ceil(((rec.last || 0) + (balas ? c.jedaBalasDetik : c.jedaDetik) * 1000 - Date.now()) / 1000);
  if (sisa > 0) return `Tunggu ${sisa} detik lagi.`;
  return null;
}
function catat(rec, tipe) {
  hitungHari(rec);
  if (tipe === 'balas') rec.nb++; else rec.n++;
  rec.last = Date.now();
  simpan();
}

export const menfessAktif = (d, c = cfg()) => !!d && !d.tutup && Date.now() - (d.last || d.t || 0) < c.kedaluwarsaJam * 3600_000;

// ───────── id, pemetaan, pembersihan ─────────

function buatId() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let i = 0; i < 50; i++) {
    let id = '';
    for (let j = 0; j < 5; j++) id += abc[Math.floor(Math.random() * abc.length)];
    if (!D.pesan[id]) return id;
  }
  return Date.now().toString(36).slice(-5).toUpperCase();
}
const petakan = (msgId, id, side) => { if (msgId) D.msg[msgId] = { id, side }; };

/** Hapus menfess lama + pemetaan yatim supaya file tidak membengkak. */
export function rapikan() {
  const c = cfg(); const now = Date.now();
  const batas = now - c.simpanHari * 86400_000, batasLapor = now - c.simpanHari * 4 * 86400_000;
  for (const [id, d] of Object.entries(D.pesan)) if ((d.last || d.t || 0) < (d.dilapor ? batasLapor : batas)) delete D.pesan[id];
  for (const mid of Object.keys(D.msg)) if (!D.pesan[D.msg[mid]?.id]) delete D.msg[mid];
  const sisa = Object.keys(D.msg);
  if (sisa.length > 5000) for (const mid of sisa.slice(0, sisa.length - 5000)) delete D.msg[mid];
}

// ───────── pencarian ─────────

const isParty = (p, ids, chat) => !!p && (sameUser(p.ids || [], ids) || (!!chat && p.chat === chat));
export const sisiDari = (d, ids, chat) => (isParty(d.b, ids, chat) ? 'b' : isParty(d.a, ids, chat) ? 'a' : '');
function belajar(d, side, ids, chat) {
  const p = d[side]; const merged = uniq([...(p.ids || []), ...ids]);
  if (merged.length !== (p.ids || []).length || (chat && p.chat !== chat)) { p.ids = merged; if (chat) p.chat = chat; simpan(); }
}

/**
 * Cari menfess milik orang ini. Hasil: { id, d, me } (me = 'a' pengirim | 'b' penerima) atau null.
 *  - quotedId : id pesan WA yang di-reply (paling akurat, tahan LID)
 *  - id       : ID 5 karakter
 *  - tanpa keduanya: yang terbaru & masih aktif (utamakan sebagai penerima)
 */
export function cari(ctx, { id = '', quotedId = '' } = {}) {
  const ids = idsOf(ctx);
  const hit = quotedId && D.msg[quotedId];
  if (hit && D.pesan[hit.id] && !ctx.isGroup) {
    const d = D.pesan[hit.id];
    const kenal = sisiDari(d, ids, ctx.jid);                       // identitas yang sudah cocok SELALU menang
    if (kenal) return { id: hit.id, d, me: kenal };
    belajar(d, hit.side, ids, ctx.jid);                             // akun belum dikenal (mis. LID): reply ke pesan yang diantar ke chat ini = dia pihak itu
    return { id: hit.id, d, me: hit.side };
  }
  if (id) {
    const key = String(id).toUpperCase(); const d = D.pesan[key];
    const me = d && sisiDari(d, ids, ctx.jid);
    return me ? { id: key, d, me } : null;
  }
  const c = cfg();
  const aktif = Object.entries(D.pesan).map(([k, d]) => ({ id: k, d, me: sisiDari(d, ids, ctx.jid) }))
    .filter((x) => x.me && menfessAktif(x.d, c)).sort((x, y) => (y.d.last || y.d.t) - (x.d.last || x.d.t));
  return aktif.find((x) => x.me === 'b') || aktif[0] || null;
}

// ───────── tampilan pesan ─────────

const kutip = (pesan) => { const r = String(pesan).split('\n'); r[0] = `“${r[0]}`; r[r.length - 1] += '”'; return r; };
const LINE = '━━━━━━━━━━━━━━';
const bersih = (nama) => String(nama || '').replace(/[*_~`\n]/g, '').trim();

const isiKartu = (pesan, md) => [...(md ? [`📎 Lampiran: ${lampiran(md)}`, ...(pesan ? [''] : [])] : []), ...(pesan ? kutip(pesan) : [])];

export function kartuMasuk(id, nama, pesan, md = null) {
  return q([`「 💌 MENFESS #${id} 」`, '', `✦ Pesan anonim dari *${bersih(nama) || 'Seseorang'}*`, '', ...isiKartu(pesan, md), '', LINE,
    `◈ Terima → chat anonim ${cfg().chatMenit} menit`, '◈ Tolak → menfess dibatalkan (pengirim diberi tahu)']);
}
/** Kartu ringkas untuk pesan di dalam chat yang sedang berlangsung. */
const kartuChat = (id, ke, nama, pesan) => q([`「 💬 #${id} 」`, `✦ ${ke === 'a' ? 'Penerima' : bersih(nama) || 'Seseorang'}`, '', ...kutip(pesan)]);

async function kirimTeks(sock, chat, text) {
  const r = await sock.sendMessage(chat, { text });
  markSent(r?.key?.id);
  return r;
}

// ───────── media ─────────
const JENIS = ['image', 'video', 'audio', 'sticker', 'document'];
const NAMA_JENIS = { image: 'gambar', video: 'video', audio: 'audio', sticker: 'stiker', document: 'dokumen' };
const lampiran = (md) => `${md.jenis === 'audio' && md.node?.ptt ? 'pesan suara' : NAMA_JENIS[md.jenis]}${md.sekali || cfg().mediaSekaliLihat ? ' · sekali lihat' : ''}`;
/** Ringkasan untuk log / daftar kotak: "[gambar · sekali lihat] caption" */
const ringkas = (teks, md) => (md ? `[${lampiran(md)}]${teks ? ` ${teks}` : ''}` : String(teks || ''));

/** Baca media dari pesan mentah (membongkar pembungkus view-once / ephemeral). null kalau bukan media yang didukung. */
function bacaMedia(raw) {
  if (!raw) return null;
  const u = unwrapViewOnce(raw); const content = u.content || {};
  const jenis = JENIS.find((j) => content[`${j}Message`]);
  if (!jenis) return null;
  const node = content[`${jenis}Message`];
  return { jenis, node, sekali: !!u.isViewOnce || node.viewOnce === true, caption: String(node.caption || '').trim() };
}
/** Media di pesan ini (reply = true: kalau tidak ada, cek pesan yang di-reply). { jenis, node, sekali, caption, id } | null */
export function ambilMedia(ctx, { reply = false } = {}) {
  const cands = [{ raw: ctx.m?.message, id: ctx.key?.id }];
  if (reply && ctx.quoted?.message) cands.push({ raw: ctx.quoted.message, id: ctx.quoted.id });
  for (const c of cands) { const md = bacaMedia(c.raw); if (md) return { ...md, id: c.id }; }
  return null;
}
/** Teks error kalau media tidak boleh dikirim, null kalau aman. */
export function cekMedia(md, c = cfg()) {
  if (!md) return null;
  if (md.jenis === 'document' && !c.izinDokumen) return 'Pengiriman dokumen lewat menfess dimatikan.';
  const size = Number(md.node?.fileLength?.low ?? md.node?.fileLength ?? 0);
  if (size > c.maxMediaMB * 1024 * 1024) return `Ukuran ${NAMA_JENIS[md.jenis]} terlalu besar (maks ${c.maxMediaMB} MB).`;
  if (md.caption) return cekIsi(md.caption, c);
  return null;
}
/** Unduh byte media. Media sekali-lihat dipakai dari cache yang sudah diunduh bot SAAT PESAN MASUK (cepat hilang dari server WhatsApp). */
async function unduhMedia(ctx, md) {
  const maks = cfg().maxMediaMB * 1024 * 1024;
  let buf = null;
  if (md.sekali) { const rec = cachedViewOnce(ctx.jid, md.id); if (rec) buf = rec.buffer || (await rec.ready); }
  if (!buf?.length) buf = await downloadMediaBuffer(md.node, `${md.jenis}Message`, ctx.sock);
  if (!buf?.length) throw new Error('media kosong');
  if (buf.length > maks) throw new Error('terlalu besar');
  return buf;
}
/** Kirim ulang media (byte baru, jadi tanpa jejak pengirim). Sekali-lihat tetap sekali-lihat. */
async function kirimMedia(sock, chat, md, buffer) {
  const n = md.node; const vo = md.sekali || cfg().mediaSekaliLihat ? { viewOnce: true } : {};
  const isi = {
    image: () => ({ image: buffer, ...vo }),
    video: () => ({ video: buffer, mimetype: n.mimetype || 'video/mp4', gifPlayback: !!n.gifPlayback, ...(n.gifPlayback ? {} : vo) }),
    audio: () => ({ audio: buffer, mimetype: n.mimetype || 'audio/ogg; codecs=opus', ptt: !!n.ptt, ...vo }),
    sticker: () => ({ sticker: buffer, isAnimated: !!n.isAnimated }),
    document: () => ({ document: buffer, mimetype: n.mimetype || 'application/octet-stream', fileName: n.fileName || 'file' }),
  }[md.jenis]();
  const r = await sock.sendMessage(chat, isi);
  markSent(r?.key?.id);
  return r;
}

/** Pesan + tombol cepat (quick_reply, id "cmd:<perintah>") ke chat mana pun. Gagal -> teks biasa + petunjuk perintah. Hasil punya .key.id */
async function kirimTombol(sock, chat, text, buttons = [], footer = 'Mora · Menfess') {
  const below = await sendBelow(sock, chat, { text, footer, buttons: buttons.map((b) => ({ name: 'quick_reply', params: { display_text: b.text, id: b.id } })) });
  if (below) { if (below?.key?.id) markSent(below.key.id); return below?.key ? below : { key: { id: null } }; }
  try {
    const B = await import('../Core/wa.js');
    const content = { viewOnceMessage: { message: { messageContextInfo: {}, interactiveMessage: {
      body: { text: moraStyle(text) }, footer: { text: footer },
      nativeFlowMessage: { buttons: buttons.map((b) => ({ name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: b.text, id: b.id }) })), messageParamsJson: '' },
    } } } };
    const msg = B.generateWAMessageFromContent(chat, content, { userJid: sock.user?.id });
    await sock.relayMessage(chat, msg.message, { messageId: msg.key.id });
    markSent(msg.key.id);
    return msg;
  } catch (e) {
    console.log('[MENFESS] tombol gagal, pakai teks biasa:', e?.message || e);
    const hint = buttons.map((b) => `> ◇ ${b.text} : ${mainPrefix()}${String(b.id).replace(/^cmd:/, '')}`).join('\n');
    return kirimTeks(sock, chat, `${text}\n${hint}`);
  }
}

// Tombol standar (id sudah memuat ID menfess, jadi user tidak perlu mengetik apa pun)
export const tombolPenerima = (id) => [
  { text: '✅ Terima', id: `cmd:mfterima ${id}` },
  { text: '❌ Tolak', id: `cmd:mftolak ${id}` },
  { text: '🚫 Blok pengirim', id: `cmd:blok ${id}` },
  { text: '🚨 Laporkan', id: `cmd:mflapor ${id}` },
];
export const tombolPengirim = (id) => [
  { text: '🗑️ Tarik pesan', id: `cmd:tarik ${id}` },
  { text: '🔓 Ungkap identitas', id: `cmd:ungkap ${id}` },
];
const tombolStop = (id) => [{ text: '⏹️ Stop chat', id: `cmd:mfstop ${id}` }];

// ───────── chat anonim: Terima → ronde (5 menit) → Lanjut / Stop ─────────
// d.status : undefined (menunggu) | 'diterima' | 'ditolak' | 'selesai'      d.chat : { mulai, sampai, ronde, selesai }
// Selama ronde aktif, SEMUA pesan (teks / media / stiker / sekali-lihat) kedua pihak diteruskan lewat consumeMenfess.
const chatAktif = (d, now = Date.now()) => d.status === 'diterima' && !!d.chat && !d.chat.selesai && d.chat.sampai > now && !d.tutup;
const timers = new Map();
const chatBerjalan = (ctx) => {   // chat aktif milik orang ini (yang terbaru), atau null
  const ids = idsOf(ctx); const now = Date.now(); let best = null;
  for (const [id, d] of Object.entries(D.pesan)) {
    if (!chatAktif(d, now)) continue;
    const me = sisiDari(d, ids, ctx.jid);
    if (me && (!best || d.chat.mulai > best.d.chat.mulai)) best = { id, d, me };
  }
  return best;
};
function jadwalkan(sock, id) {
  clearTimeout(timers.get(id));
  const d = D.pesan[id]; if (!d?.chat) return;
  const ronde = d.chat.ronde;
  const tm = setTimeout(() => akhiriRonde(sock, id, ronde).catch((e) => console.log('[MENFESS] akhiri ronde:', e?.message || e)), Math.max(0, d.chat.sampai - Date.now()) + 300);
  tm.unref?.(); timers.set(id, tm);
}
/** Waktu ronde habis: penerima diberi tombol Lanjut / Stop, pengirim diberi tahu. Aman dipanggil berkali-kali. */
async function akhiriRonde(sock, id, ronde) {
  const d = D.pesan[id];
  if (!d?.chat || d.status !== 'diterima' || d.chat.selesai || d.chat.ronde !== ronde || d.chat.sampai > Date.now()) return;
  d.chat.selesai = true; simpan();
  const m = cfg().chatMenit;
  await kirimTombol(sock, d.b.chat || pnJid(numOf(d.b.ids)), q([`「 ⏰ WAKTU CHAT HABIS #${id} 」`, '', `✦ Chat anonim ${m} menit sudah selesai.`, '◈ Mau lanjut atau berhenti?']),
    [{ text: `▶️ Lanjut ${m} menit lagi`, id: `cmd:mflanjut ${id}` }, ...tombolStop(id)], 'Pilih salah satu').catch(() => {});
  await kirimTeks(sock, d.a.chat || pnJid(numOf(d.a.ids)), info(`⏰ Waktu chat menfess #${id} habis. Menunggu penerima memilih lanjut atau stop.`)).catch(() => {});
}
/** Dipanggil scheduler tiap 30 detik: jaga-jaga kalau timer hilang (bot restart). */
export async function tickMenfess(sock) {
  for (const [id, d] of Object.entries(D.pesan)) if (d.status === 'diterima' && d.chat && !d.chat.selesai && d.chat.sampai <= Date.now()) await akhiriRonde(sock, id, d.chat.ronde);
}
const pihakLain = (d, me) => d[me === 'b' ? 'a' : 'b'].chat || pnJid(numOf(d[me === 'b' ? 'a' : 'b'].ids));
function cekBisaAtur(d, id) {
  if (d.tutup) return 'Menfess itu sudah ditarik.';
  if (!menfessAktif(d)) return `Menfess #${id} sudah kedaluwarsa.`;
  return null;
}

/** Penerima menekan ✅ Terima: chat anonim dibuka selama cfg().chatMenit menit. */
export async function terima(ctx, t) {
  const { id, d, me } = t; const m = cfg().chatMenit;
  if (me !== 'b') return { ok: false, msg: 'Hanya penerima menfess yang bisa menerima.' };
  const salah = cekBisaAtur(d, id); if (salah) return { ok: false, msg: salah };
  if (d.status === 'ditolak') return { ok: false, msg: `Menfess #${id} sudah kamu tolak.` };
  if (d.status === 'selesai') return { ok: false, msg: `Chat menfess #${id} sudah dihentikan.` };
  if (chatAktif(d)) return { ok: false, msg: `Chat menfess #${id} sedang berlangsung.` };
  if (d.status === 'diterima') return { ok: false, msg: `Menfess #${id} sudah diterima. Waktu habis? Pilih Lanjut di pesan "Waktu chat habis".` };
  const now = Date.now();
  d.status = 'diterima'; d.chat = { mulai: now, sampai: now + m * 60_000, ronde: 1, selesai: false }; d.last = now; simpan();
  jadwalkan(ctx.sock, id);
  await kirimTombol(ctx.sock, pihakLain(d, me), q([`「 ✅ DITERIMA #${id} 」`, '', '✦ Penerima menerima menfess-mu!', `◈ Chat dibuka ${m} menit: semua pesanmu (teks, foto, video, stiker, suara, dokumen) diteruskan.`]), tombolStop(id)).catch(() => {});
  return { ok: true, msg: L(`Menfess #${id} diterima.`, `Chat kamu selama ${m} menit akan diteruskan ke chat menfess.`, 'Kirim apa saja: teks, foto, video, stiker, suara, dokumen (sekali-lihat juga bisa).', 'Setelah waktu habis kamu bisa pilih lanjut atau stop.'), id };
}
/** Penerima menekan ❌ Tolak: menfess dibatalkan, pengirim diberi tahu. */
export async function tolakMenfess(ctx, t) {
  const { id, d, me } = t;
  if (me !== 'b') return { ok: false, msg: 'Hanya penerima menfess yang bisa menolak.' };
  const salah = cekBisaAtur(d, id); if (salah) return { ok: false, msg: salah };
  if (d.status === 'ditolak') return { ok: false, msg: `Menfess #${id} sudah kamu tolak.` };
  if (d.status === 'diterima' || d.status === 'selesai') return { ok: false, msg: `Menfess #${id} sudah pernah diterima. Pakai Stop untuk mengakhiri chat.` };
  d.status = 'ditolak'; d.last = Date.now(); simpan();
  await kirimTeks(ctx.sock, pihakLain(d, me), info(`❌ Menfess #${id} ditolak penerima.`)).catch(() => {});
  return { ok: true, msg: `Menfess #${id} ditolak. Pengirim sudah diberi tahu (identitasnya tetap tersembunyi).` };
}
/** Penerima memilih ▶️ Lanjut setelah waktu habis: ronde baru, pengirim diberi tahu. */
export async function lanjut(ctx, t) {
  const { id, d, me } = t; const m = cfg().chatMenit;
  if (me !== 'b') return { ok: false, msg: 'Hanya penerima yang bisa melanjutkan chat.' };
  const salah = cekBisaAtur(d, id); if (salah) return { ok: false, msg: salah };
  if (d.status !== 'diterima') return { ok: false, msg: d.status === 'selesai' ? `Chat menfess #${id} sudah dihentikan.` : `Menfess #${id} belum diterima.` };
  if (chatAktif(d)) return { ok: false, msg: `Chat menfess #${id} masih berlangsung.` };
  const now = Date.now();
  d.chat = { mulai: now, sampai: now + m * 60_000, ronde: (d.chat?.ronde || 1) + 1, selesai: false }; d.last = now; simpan();
  jadwalkan(ctx.sock, id);
  await kirimTombol(ctx.sock, pihakLain(d, me), q([`「 ▶️ DILANJUT #${id} 」`, '', '✦ Penerima memilih LANJUT.', `◈ Chat dibuka lagi ${m} menit.`]), tombolStop(id)).catch(() => {});
  return { ok: true, msg: L(`Dilanjut! Chat menfess #${id} dibuka lagi ${m} menit.`, 'Pesanmu kembali diteruskan.') };
}
/** Salah satu pihak menghentikan chat. Pihak lain diberi tahu. */
export async function berhenti(ctx, t) {
  const { id, d, me } = t;
  if (d.status !== 'diterima') return { ok: false, msg: d.status === 'selesai' ? `Chat menfess #${id} sudah dihentikan.` : `Chat menfess #${id} belum dimulai.` };
  d.status = 'selesai'; if (d.chat) d.chat.selesai = true; d.last = Date.now(); simpan();
  clearTimeout(timers.get(id)); timers.delete(id);
  await kirimTeks(ctx.sock, pihakLain(d, me), info(`⏹️ ${me === 'b' ? 'Penerima' : 'Pemenfess'} menghentikan chat menfess #${id}.`)).catch(() => {});
  return { ok: true, msg: `Chat menfess #${id} dihentikan.` };
}

// ───────── aksi ─────────

/** Cari id lengkap (nomor + LID) untuk penerima berdasarkan hasil onWhatsApp. */
async function idsTujuan(sock, tujuan, cek) {
  const ids = [pnJid(tujuan)];
  if (cek?.jid) ids.push(cek.jid);
  if (cek?.lid) ids.push(String(cek.lid).includes('@') ? cek.lid : `${cek.lid}@lid`);
  try {
    const lid = await sock.signalRepository?.lidMapping?.getLIDForPN?.(pnJid(tujuan));
    if (lid) ids.push(String(lid).includes('@') ? lid : `${lid}@lid`);
  } catch { /* tidak apa-apa */ }
  return expandIds(uniq(ids));
}

/** Kirim menfess baru. Hasil { ok, msg }. */
export async function kirim(ctx, nomor, pesan, md = null) {
  const c = cfg(); const sock = ctx.sock;
  const ids = idsOf(ctx);
  const ban = bans.find(ids);
  if (ban) return { ok: false, msg: bannedMsg(ban) };

  const tujuan = nomorValid(nomor);
  pesan = String(pesan || '').trim() || md?.caption || '';
  if (!tujuan || (!pesan && !md)) return { ok: false, usage: true };
  if (tujuan.length < 9 || tujuan.length > 15) return { ok: false, msg: 'Nomor tujuan tidak valid. Pakai format 628xxx atau 08xxx.' };
  const salah = (pesan ? cekIsi(pesan, c) : null) || cekMedia(md, c);
  if (salah) return { ok: false, msg: salah };
  if (sameUser(ids, [pnJid(tujuan)])) return { ok: false, msg: 'Masa kirim menfess ke diri sendiri~' };

  const me = userRec(ids);
  const batas = cekBatas(me, { owner: ctx.isOwner });
  if (batas) return { ok: false, msg: batas };

  const cek = await sock.onWhatsApp(pnJid(tujuan)).then((r) => r?.[0]).catch(() => null);
  if (cek && cek.exists === false) return { ok: false, msg: 'Nomor itu tidak terdaftar di WhatsApp.' };
  const idsB = await idsTujuan(sock, tujuan, cek);
  if (sameUser(ids, idsB)) return { ok: false, msg: 'Masa kirim menfess ke diri sendiri~' };

  const rb = userRec(idsB, false);
  if (rb && (rb.tolak || (rb.blokir || []).some((x) => sameUser(x, ids)))) return { ok: false, msg: 'Penerima tidak menerima menfess.' };

  const hari = hariIni();
  const keDia = Object.values(D.pesan).filter((d) => sameUser(d.a.ids, ids) && sameUser(d.b.ids, idsB) && hariIni(d.t) === hari).length;
  if (!ctx.isOwner && keDia >= c.maxPerTujuan) return { ok: false, msg: `Kamu sudah mengirim ${c.maxPerTujuan} menfess ke nomor itu hari ini. Coba lagi besok ya.` };

  const id = buatId();
  const chatB = cek?.jid || pnJid(tujuan);
  let buf = null;
  if (md) { try { buf = await unduhMedia(ctx, md); } catch (e) { return { ok: false, msg: `Gagal mengambil ${NAMA_JENIS[md.jenis]}-nya (${String(e?.message || e).slice(0, 80)}). Coba kirim ulang.` }; } }
  let sent; let sentM = null;
  try {
    if (md) sentM = await kirimMedia(sock, chatB, md, buf);
    sent = await kirimTombol(sock, chatB, kartuMasuk(id, me.nama, pesan, md), tombolPenerima(id));
  } catch { return { ok: false, msg: 'Gagal mengirim, penerima tidak bisa dihubungi.' }; }

  const now = Date.now();
  D.pesan[id] = { a: { ids: uniq(ids), chat: ctx.jid }, b: { ids: idsB, chat: chatB }, t: now, last: now, pesan: ringkas(pesan, md), log: [{ by: 'a', t: now, pesan: ringkas(pesan, md) }], kirim: [sentM?.key?.id, sent?.key?.id].filter(Boolean) };
  petakan(sentM?.key?.id, id, 'b'); petakan(sent?.key?.id, id, 'b');
  rapikan();
  catat(me, 'kirim');
  return { ok: true, id, tujuan, msg: L(`Menfess${md ? ` + ${lampiran(md)}` : ''} terkirim anonim ke ${tujuan}!`, `ID: *${id}*`, 'Menunggu penerima menekan Terima atau Tolak, kamu akan diberi tahu di chat ini.', `Kalau diterima, chat dibuka ${c.chatMenit} menit dan pesanmu diteruskan.`, 'Mau ditarik atau ungkap identitas? Pakai tombol di bawah.') };
}

/** Balas anonim dalam satu menfess. t = hasil cari(). */
export async function balas(ctx, t, pesan, md = null) {
  const c = cfg(); const sock = ctx.sock; const { id, d, me } = t;
  const ids = idsOf(ctx);
  const ban = bans.find(ids);
  if (ban) return { ok: false, msg: bannedMsg(ban) };
  if (d.tutup) return { ok: false, msg: 'Menfess itu sudah ditarik, tidak bisa dibalas lagi.' };
  if (!menfessAktif(d, c)) return { ok: false, msg: `Menfess #${id} sudah kedaluwarsa (lebih dari ${c.kedaluwarsaJam} jam tanpa aktivitas).` };
  if (d.status === 'ditolak') return { ok: false, msg: `Menfess #${id} sudah ditolak, tidak bisa dibalas.` };
  if (d.status === 'selesai') return { ok: false, msg: `Chat menfess #${id} sudah dihentikan.` };
  if (d.status !== 'diterima') return { ok: false, msg: me === 'b' ? `Tekan ✅ Terima dulu untuk mulai chat anonim (menfess #${id}).` : `Menunggu penerima menerima menfess #${id}.` };
  if (!chatAktif(d)) return { ok: false, msg: me === 'b' ? 'Waktu chat habis. Pilih ▶️ Lanjut di pesan "Waktu chat habis".' : 'Waktu chat habis. Menunggu penerima memilih lanjut atau stop.' };
  pesan = String(pesan || '').trim() || md?.caption || '';
  if (!pesan && !md) return { ok: false, msg: 'Pesan tidak boleh kosong.' };
  const salah = (pesan ? cekIsi(pesan, c) : null) || cekMedia(md, c);
  if (salah) return { ok: false, msg: salah };
  const rec = userRec(uniq([...ids, ...(d[me].ids || [])]));   // id yang sudah dipelajari dari menfess ini ikut dipakai (akun LID)
  const batas = cekBatas(rec, { balas: true, owner: ctx.isOwner });
  if (batas) return { ok: false, msg: batas };

  const ke = me === 'b' ? 'a' : 'b';
  if (me === 'a') {   // pengirim membalas: penerima mungkin sudah menolak / memblokir
    const rb = userRec(d.b.ids, false);
    if (rb && (rb.tolak || (rb.blokir || []).some((x) => sameUser(x, d.a.ids)))) return { ok: false, msg: 'Penerima tidak menerima menfess.' };
  }
  let buf = null;
  if (md) { try { buf = await unduhMedia(ctx, md); } catch (e) { return { ok: false, msg: `Gagal mengambil ${NAMA_JENIS[md.jenis]}-nya (${String(e?.message || e).slice(0, 80)}). Coba kirim ulang.` }; } }
  const chatKe = d[ke].chat || pnJid(numOf(d[ke].ids));
  let sent = null; let sentM = null;
  try {
    if (md) sentM = await kirimMedia(sock, chatKe, md, buf);
    if (pesan) sent = await kirimTeks(sock, chatKe, kartuChat(id, ke, rec.nama, pesan));   // media tanpa caption: cukup medianya
  } catch { return { ok: false, msg: 'Gagal mengirim, pihak lain tidak bisa dihubungi.' }; }

  const now = Date.now();
  d.log = d.log || [{ by: 'a', t: d.t, pesan: d.pesan }];
  d.log.push({ by: me, t: now, pesan: ringkas(pesan, md) });
  if (d.log.length > 50) d.log = d.log.slice(-50);
  d.last = now;
  if (ke === 'b') { d.kirim = d.kirim || []; d.kirim.push(...[sentM?.key?.id, sent?.key?.id].filter(Boolean)); }
  petakan(sentM?.key?.id, id, ke); petakan(sent?.key?.id, id, ke);
  catat(rec, 'balas');
  return { ok: true, msg: `Balasan${md ? ` + ${lampiran(md)}` : ''} terkirim anonim ke ${ke === 'a' ? 'pengirim' : 'penerima'} (menfess #${id}).` };
}

/** Balas tanpa command: reply pesan menfess dari bot di chat pribadi, tulis balasan, selesai. true = sudah ditangani. */
export async function consumeMenfess(ctx) {
  try {
    if (ctx.isGroup || ctx.m.key.fromMe) return false;
    const hit = ctx.quoted?.id && D.msg[ctx.quoted.id];
    const viaReply = !!hit && !!D.pesan[hit.id];
    const aktif = viaReply ? null : chatBerjalan(ctx);   // ronde chat sedang berjalan: semua pesan diteruskan
    if (!viaReply && !aktif) return false;
    if (!ctx.isOwner && (settings.mode === 'self' || settings.maintenance || banOf(ctx.sender.ids))) return false;
    if (!aktifFitur()) { await ctx.reply(err('Fitur menfess sedang dimatikan.')); return true; }
    const t = viaReply ? cari(ctx, { quotedId: ctx.quoted.id }) : aktif;
    if (!t) return false;
    const md = ambilMedia(ctx);
    const pesan = md ? md.caption : String(ctx.body || '').trim();
    if (!pesan && !md) {
      if (!viaReply) return false;   // pesan sistem / jenis lain saat chat berjalan: abaikan diam-diam
      await ctx.reply(info('Yang bisa dikirim lewat menfess: teks, gambar, video, audio, stiker, dokumen.')); return true;
    }
    const r = await balas(ctx, t, pesan, md);
    if (r.ok) { await ctx.react('✅'); return true; }   // cukup centang, tidak spam teks
    await ctx.reply(err(r.msg));
    return true;
  } catch (e) { console.log('[MENFESS] reply handler:', e?.message || e); return false; }
}

/** Tarik (hapus) menfess terkirim. */
export async function tarik(ctx, t) {
  const { id, d } = t;
  if (d.tutup) return { ok: false, msg: 'Menfess itu sudah ditarik.' };
  let terhapus = 0;
  for (const msgId of d.kirim || []) {
    const ok2 = await ctx.sock.sendMessage(d.b.chat, { delete: { remoteJid: d.b.chat, fromMe: true, id: msgId } }).then(() => true).catch(() => false);
    if (ok2) terhapus++;
  }
  d.tutup = true; simpan();
  return { ok: true, msg: L(`Menfess #${id} ditarik. ${terhapus} pesan dihapus dari chat penerima.`, 'Kalau sudah terlalu lama WhatsApp bisa menolak hapus, tapi menfess ini tidak bisa dibalas lagi.') };
}

/** Pengirim membuka identitasnya ke penerima (pilihan sendiri). */
export async function ungkap(ctx, t) {
  const { id, d } = t;
  if (d.tutup) return { ok: false, msg: 'Menfess itu sudah ditarik.' };
  if (d.terungkap) return { ok: false, msg: 'Identitasmu sudah pernah kamu ungkap di menfess itu.' };
  const nomor = numOf(idsOf(ctx));
  if (!nomor) return { ok: false, msg: 'Nomor WhatsApp-mu belum terbaca bot (akun LID). Coba kirim satu pesan biasa dulu lalu ulangi.' };
  try { await kirimTeks(ctx.sock, d.b.chat, q([`「 🔓 PENGUNGKAPAN #${id} 」`, '', '✦ Pengirim menfess ini membuka identitasnya', `◇ wa.me/${nomor}`])); } catch { return { ok: false, msg: 'Gagal mengirim, penerima tidak bisa dihubungi.' }; }
  d.terungkap = true; simpan();
  return { ok: true, msg: 'Identitasmu sudah diberikan ke penerima.' };
}

/** Blok / buka blokir satu pengirim anonim (dilakukan penerima). */
export function blok(ctx, t) {
  const rec = userRec(uniq([...idsOf(ctx), ...(t.d[t.me].ids || [])]));
  const idx = (rec.blokir || []).findIndex((x) => sameUser(x, t.d.a.ids));
  if (idx >= 0) { rec.blokir.splice(idx, 1); simpan(); return { ok: true, msg: `Blokir pengirim menfess #${t.id} dibuka.` }; }
  rec.blokir = [...(rec.blokir || []), uniq(t.d.a.ids)]; simpan();
  return { ok: true, msg: L(`Pengirim menfess #${t.id} diblok. Dia tidak bisa mengirim menfess lagi padamu (dia tidak diberi tahu).`, 'Mau dibuka lagi? Tekan tombol di bawah.') };
}

/** Tolak / terima semua menfess. */
export function tolak(ctx) {
  const rec = userDari(ctx);
  rec.tolak = !rec.tolak; simpan();
  return { ok: true, msg: rec.tolak ? L('Oke, kamu tidak akan menerima menfess lagi.', 'Mau dibuka lagi? Tekan tombol di bawah.') : 'Menfess untukmu dibuka lagi~', tolak: rec.tolak };
}

/** Atur nama samaran. */
export function samaran(ctx, nama) {
  const rec = userDari(ctx);
  const n = String(nama || '').trim();
  const p = mainPrefix();
  if (!n) return { ok: true, info: true, msg: L(`Samaran saat ini: *${rec.nama || 'Seseorang'}*`, `Ubah: ${p}samaran Bintang Malam`, `Hapus: ${p}samaran hapus`) };
  if (/^(hapus|reset|off)$/i.test(n)) { rec.nama = ''; simpan(); return { ok: true, msg: 'Samaran dihapus, menfess-mu tampil sebagai *Seseorang*.' }; }
  if (n.length > 20) return { ok: false, msg: 'Samaran maksimal 20 karakter.' };
  if (/[*_~`\n]/.test(n)) return { ok: false, msg: 'Samaran tidak boleh memakai karakter format (* _ ~ `).' };
  const salah = cekIsi(n, { ...cfg(), maxPanjang: 20 });
  if (salah) return { ok: false, msg: salah };
  rec.nama = n; simpan();
  return { ok: true, msg: L(`Samaran diatur: *${n}*`, 'Menfess berikutnya tampil dari nama itu (identitas aslimu tetap tersembunyi).') };
}

/** Penerima melaporkan menfess ke owner. Pengirim otomatis diban setelah beberapa laporan. */
export async function lapor(ctx, t, alasan = '') {
  const c = cfg(); const { id, d } = t;
  if (d.dilapor) return { ok: false, msg: 'Menfess ini sudah pernah dilaporkan.' };
  const pengirim = userRec(d.a.ids);
  pengirim.lapor = (pengirim.lapor || 0) + 1;
  d.dilapor = true; d.alasanLapor = alasan || '-';
  let diban = false;
  if (c.laporBan > 0 && pengirim.lapor >= c.laporBan && !bans.find(d.a.ids)) {
    bans.set({ ids: d.a.ids, name: pengirim.nama || '', reason: `Dilaporkan ${pengirim.lapor} kali`, at: Date.now(), until: null, by: { name: 'sistem' } });
    diban = true;
  }
  simpan();
  const p = mainPrefix();
  const teks = q([`「 🚨 LAPORAN MENFESS #${id} 」`, '', `◇ Pelapor : ${numOf(idsOf(ctx)) || userPart(ctx.sender.jid)}`, `◇ Pengirim : ${numOf(d.a.ids) || userPart(d.a.ids[0])}`, `◇ Alasan : ${alasan || '-'}`,
    `◇ Total laporan ke pengirim : ${pengirim.lapor}${diban ? ' (otomatis diban)' : ''}`, '', `◈ Lihat isi: ${p}mfcek ${id}`]);
  const tujuan = uniq([...mainOwnerNumbers().map(pnJid), ...Object.values(owners.users).map((r) => r.jid)]);
  for (const j of tujuan) await kirimTeks(ctx.sock, j, teks).catch(() => {});
  return { ok: true, msg: 'Laporan sudah dikirim ke owner. Terima kasih sudah melapor.' };
}

// ───────── daftar & ringkasan ─────────

export function kotak(ctx, jenis) {   // jenis: 'inbox' | 'outbox'
  const ids = idsOf(ctx); const c = cfg(); const sisi = jenis === 'inbox' ? 'b' : 'a';
  const list = Object.entries(D.pesan).filter(([, d]) => sameUser(d[sisi].ids, ids) || d[sisi].chat === ctx.jid)
    .sort((x, y) => (y[1].last || y[1].t) - (x[1].last || x[1].t));
  const status = (d) => (d.tutup ? '🗑 ditarik' : d.status === 'ditolak' ? '❌ ditolak' : d.status === 'selesai' ? '⏹ chat selesai' : chatAktif(d) ? '💬 chat berlangsung' : d.status === 'diterima' ? '⏸ menunggu lanjut/stop' : menfessAktif(d, c) ? '🟡 menunggu terima/tolak' : '⏳ kedaluwarsa');
  return { total: list.length, rows: list.slice(0, 10).map(([id, d]) => ({ id, waktu: jam(d.last || d.t), n: (d.log || [1]).length, status: status(d), isi: potong(d.pesan) })) };
}

export function ringkasan(ctx) {
  const c = cfg(); const ids = idsOf(ctx);
  const rec = hitungHari(userDari(ctx));
  const masuk = Object.values(D.pesan).filter((d) => isParty(d.b, ids, ctx.jid)).length;
  const keluar = Object.values(D.pesan).filter((d) => isParty(d.a, ids, ctx.jid)).length;
  return { c, rec, masuk, keluar, ban: bans.find(ids), diblok: (rec.blokir || []).length };
}

// ───────── moderasi owner ─────────

export function cekPesan(id) { return D.pesan[String(id || '').toUpperCase()] || null; }
export function stat() {
  const semua = Object.values(D.pesan); const hari = hariIni();
  return { tersimpan: semua.length, hariIni: semua.filter((d) => hariIni(d.t) === hari).length, ditarik: semua.filter((d) => d.tutup).length, dilapor: semua.filter((d) => d.dilapor).length,
    laporan: Object.values(D.users).reduce((a, r) => a + (r.lapor || 0), 0), diban: bans.list().length, menolak: Object.values(D.users).filter((r) => r.tolak).length, user: Object.keys(D.users).length };
}
/** Target moderasi owner: ID menfess (pengirimnya), nomor (08xx / 628xx), atau @tag / reply. */
export async function targetMod(ctx) {
  const a = ctx.args[0] || '';
  const d = /^[A-Za-z0-9]{5}$/.test(a) ? cekPesan(a) : null;
  if (d) return { ids: d.a.ids, rest: ctx.args.slice(1), label: `pengirim #${a.toUpperCase()}` };
  if (/^\+?\d{8,}$/.test(a)) { const n = nomorValid(a); return { ids: expandIds([pnJid(n)]), rest: ctx.args.slice(1), label: n }; }
  const t = await ctx.target();
  return t ? { ids: t.ids, rest: t.rest, label: t.number || userPart(t.ids[0]) } : null;
}
/** Hapus hitungan laporan seseorang (dipakai saat unban). */
export function resetLapor(ids) { const r = userRec(ids, false); if (r) { r.lapor = 0; simpan(); } }
