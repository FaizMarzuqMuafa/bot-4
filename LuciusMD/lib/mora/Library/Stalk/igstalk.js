/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 */
// Library/Stalk/igstalk.js — stalk Instagram TANPA API key & tanpa library tambahan (fetch bawaan Node + cookie jar sendiri).
// Sumber utama: halaman publik insta-stories-viewer.com (profil + story lewat socket.io polling). Cadangan: endpoint web_profile_info Instagram.
// Hanya akun PUBLIK. Bergantung pada situs pihak ketiga, jadi bisa berubah / diblokir sewaktu-waktu.
import { FriendlyError } from '../Core/Jaringan/netutil.js';

export class IgBlocked extends Error { constructor(m) { super(m); this.name = 'IgBlocked'; } }
const HOST = 'https://insta-stories-viewer.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:152.0) Gecko/20100101 Firefox/152.0';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dec = (s) => String(s ?? '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const toNum = (t) => { const m = /([\d.,]+)\s*([KMB])?/i.exec(String(t ?? '').replace(/\s/g, '')); if (!m) return null; const n = parseFloat(m[1].replace(/,(?=\d{3}\b)/g, '').replace(',', '.')); return Number.isFinite(n) ? Math.round(n * ({ K: 1e3, M: 1e6, B: 1e9 }[String(m[2] || '').toUpperCase()] || 1)) : null; };

/** Klien kecil dengan cookie jar (satu per permintaan stalk, jadi sesi tidak bocor antar pengguna). */
function session() {
  const jar = new Map();
  const store = (h) => { for (const c of (typeof h.getSetCookie === 'function' ? h.getSetCookie() : [])) { const [kv] = c.split(';'); const i = kv.indexOf('='); if (i > 0) jar.set(kv.slice(0, i).trim(), kv.slice(i + 1).trim()); } };
  return async (url, { method = 'GET', body, headers = {} } = {}) => {
    const ck = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    const res = await fetch(url, { method, body, redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'user-agent': UA, 'accept-language': 'en-US,en;q=0.9', origin: HOST, ...(ck ? { cookie: ck } : {}), ...headers } });
    store(res.headers);
    return { status: res.status, text: await res.text() };
  };
}

async function viewer(username) {
  const get = session(), ref = `${HOST}/${username}/`;
  const xhr = { referer: ref, accept: '*/*', 'sec-fetch-dest': 'empty', 'sec-fetch-mode': 'cors', 'sec-fetch-site': 'same-origin' };
  const t = () => `O${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
  const poll = (sid) => `${HOST}/socket.io/?EIO=4&transport=polling&t=${t()}${sid ? `&sid=${sid}` : ''}`;

  const page = await get(ref, { headers: { accept: 'text/html,application/xhtml+xml,*/*;q=0.8', 'sec-fetch-dest': 'document', 'sec-fetch-mode': 'navigate', 'upgrade-insecure-requests': '1' } });
  if (page.status === 404) throw new FriendlyError(`Akun Instagram "${username}" tidak ditemukan.`);
  if (page.status !== 200) throw new IgBlocked(`viewer: HTTP ${page.status}`);
  const pick = (re) => { const m = re.exec(page.text); return m ? dec(m[1]).trim() : null; };
  const profile = {
    posts: toNum(pick(/profile__stats-posts">([^<]+)</)), followers: toNum(pick(/profile__stats-followers">([^<]+)</)), following: toNum(pick(/profile__stats-follows">([^<]+)</)),
    avatar: pick(/<img class="profile__avatar-pic" src="([^"]+)"/),
  };
  if (profile.followers === null && profile.posts === null && !profile.avatar) throw new IgBlocked('viewer: halaman profil tidak dikenali (situs berubah / akun tidak tersedia)');

  // story (opsional): kegagalan di sini tidak boleh menggagalkan profil
  let stories = [];
  try {
    const conn = await get(`${HOST}/connect/`, { headers: xhr });
    const token = JSON.parse(conn.text)?.token; if (!token) throw new Error('tanpa token');
    const hs = await get(poll(), { headers: xhr });
    const sid = /"sid":"([^"]+)"/.exec(hs.text)?.[1]; if (!sid) throw new Error('tanpa sid');
    const plain = { ...xhr, 'content-type': 'text/plain;charset=UTF-8' };
    await get(poll(sid), { method: 'POST', body: '40', headers: plain });
    await get(poll(sid), { headers: xhr }); await get(poll(sid), { headers: xhr });
    await get(poll(sid), { method: 'POST', body: `42${JSON.stringify(['search', { username, date: Date.now(), token }])}`, headers: plain });
    for (let i = 0; i < 6 && !stories.length; i++) {
      const r = await get(poll(sid), { headers: xhr });
      for (const pk of r.text.split('\x1e')) {
        if (!pk.startsWith('42')) continue;
        try { const arr = JSON.parse(pk.slice(2)); if (Array.isArray(arr) && Array.isArray(arr[1])) { stories = arr[1]; break; } } catch { /* paket lain */ }
      }
      if (!stories.length) await sleep(1200);
    }
  } catch (e) { console.log('[IGSTALK] story dilewati:', e?.message || e); }

  return { username, profile_pic_url_hd: profile.avatar, followers: profile.followers, following: profile.following, posts: profile.posts, stories };
}

/** Cadangan: endpoint web Instagram (sering ditolak dari IP server). */
async function webProfile(username) {
  const res = await fetch(`https://i.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`, { headers: { 'x-ig-app-id': '936619743392459', 'user-agent': 'Instagram 275.0.0.27.98 Android (33/13; 420dpi; 1080x2400; Google; Pixel 7; panther; tensor; en_US; 458229237)', accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
  if (res.status === 404) throw new FriendlyError(`Akun Instagram "${username}" tidak ditemukan.`);
  const d = (await res.json().catch(() => null))?.data?.user; if (!d) throw new IgBlocked(`web: HTTP ${res.status}`);
  return { username: d.username, full_name: d.full_name, biography: d.biography, profile_pic_url_hd: d.profile_pic_url_hd, followers: d.edge_followed_by?.count, following: d.edge_follow?.count, posts: d.edge_owner_to_timeline_media?.count, is_verified: d.is_verified, is_private: d.is_private, is_business_account: d.is_business_account, category: d.category_name, external_url: d.external_url, stories: [] };
}

export async function instagram(p) {
  const u = String(p.username ?? '').trim().replace(/^@/, '');
  if (!/^[\w.]{1,30}$/.test(u)) throw new FriendlyError('Username Instagram tidak valid.');
  try { return await viewer(u); } catch (e) {
    if (e instanceof FriendlyError) throw e;
    console.log('[IGSTALK] viewer gagal, coba cadangan:', e?.message || e);
    return webProfile(u);   // gagal lagi -> IgBlocked, ditangani stalk.js
  }
}
export default { instagram, IgBlocked };
