/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .cariloker [posisi] <kota> : loker Indonesia per kota (JobStreet, cadangan Kalibrr). Tidak pernah dicampur loker luar negeri.
// .cariloker remote <posisi>  : kerja remote luar negeri (Himalayas, cadangan Remotive).
import { card, err, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { fetchJSON } from '../../Library/Core/Jaringan/netutil.js';
import S from '../../Library/Core/setting.js';

const money = (n) => (n != null && n !== '' && Number(n) > 0 ? Number(n).toLocaleString('id-ID') : '?');

async function himalayas(kw) {
  const d = await fetchJSON(`${S.url('layanan.loker.himalayas')}/jobs/api/search?q=${encodeURIComponent(kw)}&sort=recent&page=1`, { timeout: 20_000 });
  return (Array.isArray(d?.jobs) ? d.jobs : []).map((j) => {
    const link = j.applicationLink || j.url || j.guid || (j.slug ? `${S.url('layanan.loker.himalayas')}/jobs/${j.slug}` : '');
    const gaji = j.salary || ((j.minSalary != null || j.maxSalary != null) ? `${money(j.minSalary)} - ${money(j.maxSalary)}${j.currency ? ' ' + j.currency : ''}` : '');
    return {
      title: j.title || j.name || 'Tanpa judul', company: j.companyName || j.company?.name || 'Tidak diketahui',
      where: j.location || (Array.isArray(j.locationRestrictions) ? j.locationRestrictions.join(', ') : '') || 'Remote',
      gaji, url: String(link).startsWith('http') ? link : link ? `${S.url('layanan.loker.himalayas')}/jobs/${link}` : '',
    };
  });
}
async function remotive(kw) {
  const d = await fetchJSON(`${S.url('layanan.loker.remotive')}/api/remote-jobs?search=${encodeURIComponent(kw)}&limit=10`, { timeout: 20_000 });
  return (Array.isArray(d?.jobs) ? d.jobs : []).map((j) => ({ title: j.title || 'Tanpa judul', company: j.company_name || 'Tidak diketahui', where: j.candidate_required_location || 'Remote', gaji: j.salary || '', url: j.url || '' }));
}

// Kota / kabupaten yang dikenali tanpa perlu kata "di"
const KOTA = ('cimahi|bandung barat|bandung|jakarta selatan|jakarta barat|jakarta timur|jakarta utara|jakarta pusat|jakarta|bogor|depok|tangerang selatan|tangerang|bekasi|cikarang|karawang|purwakarta|subang|sumedang|garut|tasikmalaya|ciamis|banjar|cirebon|indramayu|majalengka|kuningan|sukabumi|cianjur|soreang|padalarang|lembang|serang|cilegon|semarang|solo|surakarta|yogyakarta|jogja|sleman|bantul|magelang|salatiga|pekalongan|tegal|purwokerto|cilacap|kudus|klaten|surabaya|sidoarjo|gresik|mojokerto|malang|kediri|madiun|jember|banyuwangi|pasuruan|probolinggo|blitar|denpasar|badung|mataram|kupang|medan|binjai|deli serdang|padang|pekanbaru|batam|tanjungpinang|jambi|palembang|bengkulu|bandar lampung|lampung|pangkalpinang|banda aceh|pontianak|banjarmasin|banjarbaru|balikpapan|samarinda|palangkaraya|tarakan|makassar|manado|palu|kendari|gorontalo|ambon|ternate|jayapura|sorong').split('|');
const judul = (t) => t.replace(/\b\w/g, (c) => c.toUpperCase());

/** "admin cimahi" / "admin di cimahi" -> { posisi: 'admin', kota: 'cimahi' } */
export function pisahKota(teks) {
  const t = String(teks || '').toLowerCase().replace(/[?!.,]+/g, ' ').replace(/\b(?:kota|kabupaten|kab|daerah|area|sekitar|dong|ya|sih|si|ga|gak|nih)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const di = t.match(/^(.*?)\s*\bdi\s+(.+)$/);
  if (di) return { posisi: di[1].trim(), kota: di[2].trim() };
  const kota = KOTA.find((k) => new RegExp(`(^|\\s)${k}(\\s|$)`).test(t));
  if (!kota) return { posisi: t, kota: '' };
  return { posisi: t.replace(kota, ' ').replace(/\s+/g, ' ').trim(), kota };
}

const WEB = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36', Accept: 'application/json', 'Accept-Language': 'id-ID,id;q=0.9' };
async function jobstreet({ posisi, kota }) {
  const q = new URLSearchParams({ siteKey: 'ID-Main', keywords: posisi, where: kota === 'jogja' ? 'Yogyakarta' : kota, page: '1', pageSize: '25', locale: 'id-ID', sortmode: 'ListedDate' });
  const d = await fetchJSON(`https://id.jobstreet.com/api/jobsearch/v5/search?${q}`, { timeout: 15_000, headers: WEB });
  return (Array.isArray(d?.data) ? d.data : []).map((j) => ({
    title: j.title || 'Tanpa judul', company: j.companyName || j.advertiser?.description || 'Tidak diketahui',
    where: (j.locations || []).map((l) => l.label).join(', ') || j.location || '', gaji: j.salaryLabel || j.salary || '',
    url: j.id ? `https://id.jobstreet.com/id/job/${j.id}` : '',
  }));
}
async function kalibrr({ posisi, kota }) {
  const q = new URLSearchParams({ limit: '100', offset: '0', text: [posisi, kota].filter(Boolean).join(' '), country: 'Indonesia' });
  const d = await fetchJSON(`https://www.kalibrr.com/kjs/job_board/search?${q}`, { timeout: 15_000, headers: WEB });
  return (Array.isArray(d?.jobs) ? d.jobs : []).map((j) => {
    const a = j.google_location?.address_components || {};
    return { title: j.name || 'Tanpa judul', company: j.company_name || j.company?.name || 'Tidak diketahui', where: [a.city, a.region, a.country].filter(Boolean).join(', '), country: a.country, gaji: '',
      url: j.company?.code && j.id ? `https://www.kalibrr.com/c/${j.company.code}/jobs/${j.id}/${j.slug || ''}` : '' };
  }).filter((j) => j.country === 'Indonesia' && (!kota || j.where.toLowerCase().includes(kota)));
}

const linkCari = ({ posisi, kota }) => {
  const slug = (x) => x.replace(/\s+/g, '-');
  return [
    `◇ JobStreet : https://id.jobstreet.com/id/${posisi ? `${slug(posisi)}-` : ''}jobs${kota ? `/in-${slug(judul(kota))}` : ''}`,
    `◇ Google : https://www.google.com/search?q=${encodeURIComponent(['loker', posisi, kota, 'terbaru'].filter(Boolean).join(' '))}&udm=8`,
  ];
};

async function lokerIndonesia(ctx, cari) {
  const tempat = cari.kota ? judul(cari.kota) : 'Indonesia';
  let jobs = [], source = '';
  for (const [name, fn] of [['JobStreet', jobstreet], ['Kalibrr', kalibrr]]) {
    try { jobs = await fn(cari); if (jobs.length) { source = name; break; } } catch (e) { console.log(`[CARILOKER] ${name}:`, e?.message || e); }
  }
  if (!jobs.length) return ctx.reply(card('CARI LOKER', [`Belum bisa ambil loker ${cari.posisi} di ${tempat} (kosong / sumbernya lagi memblokir bot).`.replace('  ', ' '), 'Cek langsung di sini ya:', ...linkCari(cari)]));
  const pas = cari.kota ? jobs.filter((j) => j.where.toLowerCase().includes(cari.kota === 'jogja' ? 'yogyakarta' : cari.kota)) : jobs;
  const list = (pas.length ? pas : jobs).slice(0, 8);
  const body = [row('Posisi', cari.posisi || 'semua'), row('Lokasi', pas.length ? tempat : `sekitar ${tempat} (yang pas di ${tempat} belum ada)`), row('Hasil', `${list.length} lowongan`), ''];
  list.forEach((j, i) => {
    body.push(`◈ ${i + 1}. ${j.title}`, row('Perusahaan', j.company), row('Lokasi', j.where));
    if (j.gaji) body.push(row('Gaji', j.gaji));
    if (j.url) body.push(`⤷ ${j.url}`);
    body.push('');
  });
  body.push(`> Sumber: ${source}. Jangan pernah bayar apa pun untuk melamar.`);
  return ctx.reply(card('CARI LOKER', body));
}

export default {
  sec: 'Pekerjaan', slow: true, cooldown: 5, name: 'cariloker', alias: ['loker'],
  desc: 'Cari lowongan kerja per kota (atau remote)', usage: '[posisi] <kota> | remote <posisi>',
  async run(ctx) {
    const p = mainPrefix();
    let kw = ctx.text.trim();
    if (!kw) return ctx.reply(card('CARI LOKER', ['Cari loker per kota di Indonesia.', '', '◈ Contoh:', `◇ ${p}loker cimahi`, `◇ ${p}loker admin cimahi`, `◇ ${p}loker kasir di bandung`, `◇ ${p}loker remote programmer`]));
    if (kw.length > 60) return ctx.reply(err('Kata kuncinya kepanjangan, maksimal 60 huruf.'));

    if (!/\b(?:remote|wfh|luar negeri)\b/i.test(kw)) return lokerIndonesia(ctx, pisahKota(kw));
    kw = kw.replace(/\b(?:remote|wfh|luar negeri)\b/gi, ' ').replace(/\s+/g, ' ').trim() || 'admin';

    let jobs = [], source = '';
    for (const [name, fn] of [['Himalayas', himalayas], ['Remotive', remotive]]) {
      try { jobs = await fn(kw); if (jobs.length) { source = name; break; } } catch (e) { console.log(`[CARILOKER] ${name}:`, e?.message || e); }
    }
    if (!jobs.length) return ctx.reply(err(`Tidak ada lowongan untuk "${kw}" (atau server sumber sedang sibuk).\n> Coba kata kunci lain, misalnya: programmer, designer, marketing, admin.`));

    const list = jobs.slice(0, 8);
    const body = [row('Kata kunci', kw), row('Jenis', 'Remote / Work From Home'), row('Hasil', `${list.length} lowongan`), ''];
    list.forEach((j, i) => {
      body.push(`◈ ${i + 1}. ${j.title}`, row('Perusahaan', j.company), row('Lokasi', j.where));
      if (j.gaji) body.push(row('Gaji', j.gaji));
      if (j.url) body.push(`⤷ ${j.url}`);
      body.push('');
    });
    body.push(`> Sumber: ${source}. Pastikan lowongan asli sebelum kirim data pribadi.`);
    await ctx.reply(card('CARI LOKER', body));
  },
};
