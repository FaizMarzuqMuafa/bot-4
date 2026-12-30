// Cari repo GitHub + cari web, dipakai command .carirepo/.repo/.cariweb dan bahasa sehari-hari Mora.
import * as cheerio from 'cheerio';
import { safeFetch, safeJSON } from '../Core/Jaringan/safefetch.js';
import { atur } from '../Canggih/util.js';

/* ---------- ingatan daftar terakhir per chat (30 menit) ---------- */
const terakhir = new Map();
export const simpanRepo = (jid, list) => { terakhir.set(jid, { list, t: Date.now() }); if (terakhir.size > 500) terakhir.delete(terakhir.keys().next().value); };
export const daftarRepo = (jid) => { const x = terakhir.get(jid); return x && Date.now() - x.t < 1_800_000 ? x.list : null; };

/* ---------- GitHub ---------- */
export async function gh(path, token = '') {
  try {
    return await safeJSON(`https://api.github.com${path}`, { headers: { accept: 'application/vnd.github+json', ...(token ? { authorization: `Bearer ${token}` } : {}) } });
  } catch (e) {
    if (e.status === 403 || e.status === 429) throw new Error('GitHub lagi membatasi permintaan. Tunggu sebentar, atau owner isi token di Setting/baseapi.js.');
    if (e.status === 404) throw new Error('Repo tidak ditemukan.');
    throw e;
  }
}
export const cariRepo = async (q, token) => (await gh(`/search/repositories?per_page=5&sort=stars&q=${encodeURIComponent(`${q} in:name,description,topics archived:false`)}`, token)).items || [];
export async function detailRepo(nama, token) {
  const info = await gh(`/repos/${nama}`, token);
  let readme = '';
  try { readme = Buffer.from((await gh(`/repos/${nama}/readme`, token)).content || '', 'base64').toString('utf8'); } catch { /* repo tanpa README */ }
  readme = readme.replace(/<!--[\s\S]*?-->|<[^>]+>|!\[[^\]]*\]\([^)]*\)|\[!\[[\s\S]*?\)\]\([^)]*\)/g, '').replace(/\n{3,}/g, '\n\n').trim();
  return { info, readme };
}

/* ---------- web: SearXNG bila diisi, kalau kosong/gagal pakai DuckDuckGo ---------- */
export function bacaDDG(html) {
  const $ = cheerio.load(html), out = [];
  $('.result:not(.result--ad)').each((_, el) => {
    const a = $(el).find('a.result__a').first();
    let url = a.attr('href') || '';
    const m = url.match(/[?&]uddg=([^&]+)/); if (m) url = decodeURIComponent(m[1]);
    if (/^https?:\/\//.test(url) && !/duckduckgo\.com\/y\.js/.test(url)) out.push({ title: a.text().trim(), url, content: $(el).find('.result__snippet').text().trim() });
  });
  return out.slice(0, 5);
}
export async function cariWeb(q) {
  const base = String(atur('searxngUrl')).replace(/\/$/, '');
  if (base) {
    try { const r = (await safeJSON(`${base}/search?format=json&safesearch=2&q=${encodeURIComponent(q)}`)).results?.slice(0, 5); if (r?.length) return r; }
    catch (e) { console.log('[CARIWEB] searxng gagal:', e.message); }
  }
  const r = await safeFetch(`https://html.duckduckgo.com/html/?kp=1&q=${encodeURIComponent(q)}`, { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126 Safari/537.36' }, maxBytes: 2 * 1048576 });
  const hasil = r.status === 200 ? bacaDDG(r.buffer.toString('utf8')) : [];
  if (!hasil.length) throw new Error('Mesin pencari tidak memberi hasil (bisa jadi server diblokir). Coba lagi, atau owner isi searxngUrl.');
  return hasil;
}

/* ---------- bahasa sehari-hari ---------- */
const VERB = '(?:cari|carikan|cariin|cariin\\s+gw|carikan\\s+aku|temukan|temuin|rekomendasikan|rekomendasiin|rekomen(?:in)?|kasih)';
const BUANG = /\b(?:github|git\s*hub|repo(?:sitory|sitori|nya)?|open\s*-?\s*source|yang|yg|tentang|soal|buat|untuk|dong|donk|ya|aja|saja|di|dari|link(?:nya)?|bagus|terbaik|dan|jelaskan|jelasin)\b/g;

/** return { cmd, text } atau null. */
export function intentCari(pesan, jid) {
  const t = String(pesan || '').toLowerCase().replace(/^\s*(?:mor|mora|moraa)\b[\s,]*/, '').replace(/^(?:tolong|coba|bisa)\s+/, '').trim();
  if (!t || /https?:\/\/|github\.com\//.test(t)) return null;
  let m;
  const list = daftarRepo(jid);
  if (list) {
    m = t.match(/^(?:jelas(?:in|kan)|terangin|terangkan|detail(?:in)?|apa itu|cara (?:install|pasang|pakai)(?:nya)?)\b.*?\b(?:repo|nomor|nomer|no)\.?\s*(?:nomor|nomer|no)?\.?\s*([1-9])\b/)
      || t.match(/^(?:nomor|nomer|no)\.?\s*([1-9])\b/);
    if (m && list[m[1] - 1]) return { cmd: 'repo', text: `${list[m[1] - 1].full_name} ${t}` };
  }
  m = t.match(/^(?:jelas(?:in|kan)|terangin|terangkan)\s+(?:repo\s+)?([\w.-]+\/[\w.-]+)(.*)$/);
  if (m) return { cmd: 'repo', text: `${m[1]}${m[2]}` };
  if (new RegExp(`^${VERB}\\b`).test(t) && /\b(?:repo\w*|github|git\s*hub)\b/.test(t)) {
    const q = t.replace(new RegExp(`^${VERB}\\b`), '').replace(BUANG, ' ').replace(/[^\p{L}\p{N}.+#-]+/gu, ' ').trim();
    return { cmd: 'carirepo', text: q };
  }
  m = t.match(/^(?:cari|carikan|cariin|search|googling|gugling)\s+(?:di\s+)?(?:web|internet|google)\s+(?:tentang\s+|soal\s+)?(.+)$/) || t.match(/^(?:googling|gugling|browsing)\s+(.+)$/);
  return m ? { cmd: 'cariweb', text: m[1] } : null;
}
