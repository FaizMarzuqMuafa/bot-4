/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 */
// Library/Stalk/ttstalk.js — stalk TikTok tanpa API key (versi Zammsdev, ditulis ulang dari nol).
// Sumber: data yang ditanam di halaman profil (UNIVERSAL_DATA / SIGI_STATE). Hasil: profil lengkap + statistik + video terbaru yang ikut tertanam.
import { Blocked, nf, user, http } from './stalkutil.js';

const UA_DESK = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36';
const N = (...v) => { for (const x of v) { if (x == null || x === '') continue; const n = Number(x); if (Number.isFinite(n)) return n; } return null; };
const iso = (t) => { const n = N(t); return n ? new Date(n * 1000).toISOString() : null; };
const scriptJson = (html, id) => { const m = new RegExp(`<script[^>]*id="${id}"[^>]*>([\\s\\S]*?)</script>`, 'i').exec(html); if (!m) return null; try { return JSON.parse(m[1]); } catch { return null; } };
// id TikTok menyimpan waktu dibuat di 32 bit teratas
const waktuDariId = (id) => { try { const t = Number(BigInt(id) >> 32n); return t > 1.4e9 && t < Date.now() / 1000 + 86400 ? new Date(t * 1000).toISOString() : null; } catch { return null; } };

function cariVideo(root) {
  const out = [], seen = new Set();
  const jalan = (n, d) => {
    if (!n || typeof n !== 'object' || d > 40) return;
    if (Array.isArray(n)) { for (const x of n) jalan(x, d + 1); return; }
    if (n.id && n.desc !== undefined && (n.video || n.imagePost)) { if (!seen.has(String(n.id))) { seen.add(String(n.id)); out.push(n); } return; }
    for (const k of Object.keys(n)) jalan(n[k], d + 1);
  };
  jalan(root, 0);
  return out;
}
function bentukVideo(it, uname) {
  const s2 = it.statsV2 || {}, s = it.stats || {}, v = it.video || {};
  const hit = (k) => N(s2[k], s[k]);
  const id = String(it.id);
  return {
    id, url: `https://www.tiktok.com/@${it.author?.uniqueId || (typeof it.author === 'string' ? it.author : '') || uname}/video/${id}`,
    desc: String(it.desc || '').trim(), createdAt: iso(it.createTime), durasi: N(v.duration), cover: v.cover || v.originCover || null, foto: !!it.imagePost,
    plays: hit('playCount'), likes: hit('diggCount'), comments: hit('commentCount'), shares: hit('shareCount'), saves: hit('collectCount'),
    pinned: !!it.isPinnedItem, musik: it.music ? [it.music.title, it.music.authorName].filter(Boolean).join(' — ') : '',
  };
}

/** Profil TikTok. Return objek datar (nama kunci sama seperti sebelumnya, dipakai spesifikasi .stalktt) + videos[] + detail tambahan. */
export async function tiktok(p) {
  const u = user(p);
  const r = await http(`https://www.tiktok.com/@${encodeURIComponent(u)}`, { ua: UA_DESK, headers: { referer: 'https://www.tiktok.com/', 'cache-control': 'no-cache' } });
  const uni = scriptJson(r.text, '__UNIVERSAL_DATA_FOR_REHYDRATION__');
  const sigi = !uni ? scriptJson(r.text, 'SIGI_STATE') : null;
  if (!uni && !sigi) throw new Blocked('tiktok: halaman tanpa data (captcha / diblokir)');

  let info, root;
  if (uni) { root = uni.__DEFAULT_SCOPE__; const d = root?.['webapp.user-detail']; if ([10221, 10202, 10201].includes(d?.statusCode)) throw nf(`Akun TikTok "${u}"`); info = d?.userInfo; }
  else {
    root = sigi; const key = Object.keys(sigi.UserModule?.users || {})[0];
    if (!key) throw nf(`Akun TikTok "${u}"`);
    info = { user: sigi.UserModule.users[key], stats: sigi.UserModule.stats?.[key] };
  }
  if (!info?.user) throw new Blocked('tiktok: bentuk data berubah');

  const us = info.user, st = { ...(info.stats || {}), ...(info.statsV2 || {}) };
  const hit = (k) => N(info.statsV2?.[k], info.stats?.[k]);
  const videos = cariVideo(uni || sigi.ItemModule || sigi).map((x) => bentukVideo(x, us.uniqueId || u))
    .filter((x) => !x.url.includes('/video/undefined')).sort((a, b) => Number(b.pinned) - Number(a.pinned) || String(b.createdAt).localeCompare(String(a.createdAt)));
  const biolink = us.bioLink?.link || null;
  return {
    id: us.id ? String(us.id) : null, uniqueId: us.uniqueId || u, nickname: us.nickname || '', signature: us.signature || '',
    avatarLarger: us.avatarLarger || us.avatarMedium || us.avatarThumb || null,
    verified: !!us.verified, privateAccount: !!(us.privateAccount ?? us.secret), region: us.region || '', language: us.language || '',
    createTime: us.createTime ? N(us.createTime) : null, createdIso: iso(us.createTime) || (us.id ? waktuDariId(us.id) : null),
    followerCount: hit('followerCount'), followingCount: hit('followingCount'), heartCount: hit('heartCount') ?? hit('heart'), videoCount: hit('videoCount'),
    friendCount: hit('friendCount'), diggCount: hit('diggCount'),
    bioLink: biolink, isSeller: !!us.ttSeller, isOrganization: !!us.isOrganization, category: us.commerceUserInfo?.category || '',
    isLive: !!(us.roomId && String(us.roomId) !== '0'),
    usernameChangedAt: iso(us.uniqueIdModifyTime), nicknameChangedAt: iso(us.nickNameModifyTime),
    videos: videos.slice(0, 12), _stats: st,
  };
}
