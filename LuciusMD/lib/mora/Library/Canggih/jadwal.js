// Pengingat, notif adzan, notif gempa BMKG, notif RSS. Dijalankan croner.
import { db, save } from '../Core/database.js';
import { safeFetch, safeJSON } from '../Core/Jaringan/safefetch.js';
import { muat, atur } from './util.js';

export const data = () => db('canggih/data', { ingat: [], adzan: {}, gempa: {}, rss: {} });
export const simpan = () => save('canggih/data');

// nama: [lat, lon, offset zona]
export const KOTA = {
  jakarta: [-6.2, 106.82, 7], bogor: [-6.6, 106.8, 7], depok: [-6.4, 106.82, 7], tangerang: [-6.18, 106.63, 7], bekasi: [-6.24, 107, 7],
  bandung: [-6.91, 107.61, 7], cirebon: [-6.73, 108.55, 7], semarang: [-6.97, 110.42, 7], solo: [-7.57, 110.83, 7], yogyakarta: [-7.8, 110.37, 7],
  surabaya: [-7.26, 112.75, 7], malang: [-7.98, 112.63, 7], denpasar: [-8.65, 115.22, 8], mataram: [-8.58, 116.1, 8], kupang: [-10.17, 123.6, 8],
  medan: [3.59, 98.67, 7], 'banda aceh': [5.55, 95.32, 7], padang: [-0.95, 100.35, 7], pekanbaru: [0.51, 101.45, 7], batam: [1.13, 104.05, 7],
  jambi: [-1.61, 103.61, 7], palembang: [-2.99, 104.76, 7], lampung: [-5.45, 105.27, 7], pontianak: [-0.03, 109.33, 7],
  banjarmasin: [-3.32, 114.59, 8], balikpapan: [-1.27, 116.83, 8], samarinda: [-0.5, 117.15, 8], makassar: [-5.15, 119.43, 8],
  manado: [1.47, 124.84, 8], palu: [-0.9, 119.87, 8], kendari: [-3.97, 122.51, 8], ambon: [-3.7, 128.18, 9], jayapura: [-2.53, 140.72, 9],
};
export const ZONA = { 7: 'WIB', 8: 'WITA', 9: 'WIT' };
export const jamLokal = (date, off) => new Date(date.getTime() + off * 3600_000).toISOString().slice(11, 16);

export async function jadwalSholat(kota, date = new Date()) {
  const k = KOTA[kota]; if (!k) return null;
  const A = await muat('adhan'); const lib = A.default || A;
  const p = lib.CalculationMethod.Other(); p.fajrAngle = 20; p.ishaAngle = 18;
  p.adjustments = { fajr: 2, sunrise: -2, dhuhr: 3, asr: 2, maghrib: 2, isha: 2 };   // ihtiyat (perkiraan cara Kemenag)
  const lokal = new Date(date.getTime() + k[2] * 3600_000);
  const t = new lib.PrayerTimes(new lib.Coordinates(k[0], k[1]), new Date(lokal.getUTCFullYear(), lokal.getUTCMonth(), lokal.getUTCDate(), 12), p);
  return { off: k[2], waktu: { Subuh: t.fajr, Terbit: t.sunrise, Dzuhur: t.dhuhr, Ashar: t.asr, Maghrib: t.maghrib, Isya: t.isha } };
}

export async function gempaTerbaru() {
  const j = await safeJSON('https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json');
  return j.Infogempa.gempa;
}
export const teksGempa = (g) => `*GEMPA TERKINI (BMKG)*\n◇ ${g.Tanggal} ${g.Jam}\n◇ Magnitudo : ${g.Magnitude}\n◇ Kedalaman : ${g.Kedalaman}\n◇ Lokasi : ${g.Wilayah}\n◇ ${g.Potensi}${g.Dirasakan ? `\n◇ Dirasakan : ${g.Dirasakan}` : ''}`;

export async function bacaRss(url) {
  const m = await muat('rss-parser'); const Parser = m.default || m;
  const r = await safeFetch(url, { maxBytes: 3 * 1048576 });
  if (r.status !== 200) throw new Error(`Feed HTTP ${r.status}`);
  return new Parser().parseString(r.buffer.toString('utf8'));
}

let sock = null, job = null, n = 0, sibuk = false;
const kirim = (jid, text, mentions) => sock.sendMessage(jid, { text, mentions }).then(() => true).catch((e) => { console.log('[JADWAL]', e.message); return false; });

export async function tick(now = Date.now()) {
  if (atur('uptimePushUrl') && n % 2 === 0) safeFetch(atur('uptimePushUrl'), { timeout: 8000 }).catch(() => {});   // Uptime Kuma
  const d = data(); let ubah = false;
  for (const r of d.ingat.filter((x) => x.at <= now)) {
    if (await kirim(r.jid, `⏰ @${r.who.split('@')[0]} pengingat: ${r.teks}`, [r.who])) { d.ingat.splice(d.ingat.indexOf(r), 1); ubah = true; }
  }
  for (const [jid, a] of Object.entries(d.adzan)) {
    const j = await jadwalSholat(a.kota, new Date(now)); if (!j) continue;
    for (const [nama, t] of Object.entries(j.waktu)) {
      const id = `${nama}-${t.toISOString().slice(0, 10)}`;
      if (nama !== 'Terbit' && now >= t.getTime() && now - t.getTime() < 5 * 60_000 && a.done !== id) {
        a.done = id; ubah = true; await kirim(jid, `🕌 Waktu *${nama}* untuk ${a.kota} dan sekitarnya (${jamLokal(t, j.off)} ${ZONA[j.off]}).`);
      }
    }
  }
  if (n % 4 === 0 && Object.keys(d.gempa).length) {   // tiap 2 menit
    try {
      const g = await gempaTerbaru();
      for (const [jid, s] of Object.entries(d.gempa)) if (s.last !== g.DateTime) {
        if (s.last) await kirim(jid, teksGempa(g));
        s.last = g.DateTime; ubah = true;
      }
    } catch (e) { console.log('[GEMPA]', e.message); }
  }
  if (n % 30 === 0) for (const [jid, list] of Object.entries(d.rss)) for (const f of list) {   // tiap 15 menit
    try {
      const feed = await bacaRss(f.url);
      const ids = feed.items.slice(0, 20).map((i) => i.guid || i.link || i.title);
      const baru = feed.items.slice(0, 20).filter((i) => !f.seen.includes(i.guid || i.link || i.title)).slice(0, 3);
      for (const i of baru.reverse()) await kirim(jid, `📰 *${feed.title || 'RSS'}*\n${i.title}\n${i.link || ''}`);
      f.seen = [...new Set([...ids, ...f.seen])].slice(0, 100); ubah = true;
    } catch (e) { console.log('[RSS]', f.url, e.message); }
  }
  n++;
  if (ubah) simpan();
}

export async function startJadwal(s) {
  sock = s; if (job) return;
  try {
    const { Cron } = await muat('croner');
    job = new Cron('*/30 * * * * *', { unref: true }, async () => { if (sibuk) return; sibuk = true; try { await tick(); } catch (e) { console.log('[JADWAL]', e.message); } finally { sibuk = false; } });
  } catch (e) { console.log('[JADWAL]', e.message); }
}

/** "10m", "2j", "besok 7", "jam 19.30" (WIB) -> { at, sisa } */
export function bacaWaktu(teks, now = Date.now()) {
  const s = String(teks).trim();
  let m = s.match(/^(?:dalam\s+)?(\d+)\s*(detik|dtk|menit|mnt|m|jam|j|hari|h)(?:\s+lagi)?\b\s*/i);
  if (m) { const u = m[2].toLowerCase(); const kali = /^d/.test(u) ? 1e3 : /^(m|mnt|menit)$/.test(u) ? 6e4 : /^(j|jam)$/.test(u) ? 36e5 : 864e5; return { at: now + Number(m[1]) * kali, sisa: s.slice(m[0].length) }; }
  m = s.match(/^(besok\s+)?(?:(?:jam|pukul)\s+)?(\d{1,2})(?:[.:](\d{2}))?(?:\s+(pagi|siang|sore|malam))?\b\s*/i);
  if (!m) return null;
  let h = Number(m[2]); const mi = Number(m[3] || 0), bagian = (m[4] || '').toLowerCase();
  if (h > 23 || mi > 59) return null;
  if ((bagian === 'sore' || bagian === 'malam') && h < 12) h += 12;
  if (bagian === 'siang' && h < 6) h += 12;
  const w = new Date(now + 7 * 36e5);
  let at = Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate() + (m[1] ? 1 : 0), h - 7, mi);
  if (at <= now) at += 864e5;
  return { at, sisa: s.slice(m[0].length) };
}
