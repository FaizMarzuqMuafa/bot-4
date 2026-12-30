/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// MENU STALK (.menu stalk) — cek profil / data akun lewat API Theresav (/api/stalk/*). Pengecualian: .stalkml (Plugins/Stalk/stalkml.js) tanpa API key.
// Semua memakai KARTU PROSES (slow: true): kartu "Memproses..." lalu di-edit jadi hasil. Kalau ada foto, foto dikirim bersama kartu hasil
// (gambar + caption bergaya Mora, awalan ">"). API key: layanan.theresav.key di Setting/.

// Fitur ini SATU FILE: kode pendukung (dulu lib/stalk.js) sudah digabung di bawah.

import { card, err, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { apiGet, download, collectUrls } from '../../Library/Musik/theresav.js';
import { service } from '../../Library/Core/Jaringan/api.js';
import { PUBLIK } from '../../Library/Stalk/publik.js';   // sumber publik TANPA API key (dicoba dulu)

// ─── digabung dari lib/stalk.js ───
const norm = (k) => String(k).toLowerCase().replace(/[^a-z0-9]/g, '');
export const cut = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

/* ---------- baca JSON bebas ---------- */
/** Buka pembungkus { status, result | data } sampai ke isi data. */
export function unwrap(json) {
  let o = json;
  for (let i = 0; i < 3; i++) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) break;
    const inner = o.result ?? o.data ?? o.results ?? o.response;
    if (inner && typeof inner === 'object' && !Array.isArray(inner)) o = inner; else if (Array.isArray(inner) && inner.length && typeof inner[0] === 'object') { o = inner[0]; } else break;
  }
  return o;
}

const isPrim = (v) => ['string', 'number', 'boolean'].includes(typeof v);
/** Nilai sederhana dari sebuah nilai: angka/teks/boolean, atau objek { count|total|value|name|title|text } */
function simple(v) {
  if (v == null) return undefined;
  if (isPrim(v)) return typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim()) : v;
  if (Array.isArray(v)) {
    const p = v.map(simple).filter((x) => x !== undefined && typeof x !== 'object');
    return p.length ? p.join(', ') : undefined;
  }
  if (typeof v === 'object') {
    for (const k of ['count', 'total', 'value', 'name', 'title', 'text', 'username', 'login', 'label', 'display']) if (isPrim(v[k]) && v[k] !== '') return v[k];
  }
  return undefined;
}

/** Cari nilai pertama untuk salah satu nama kunci (aliases), lapisan luar dulu (BFS, tidak masuk ke array). */
export function dig(obj, aliases, rawArray = false) {
  const want = aliases.map(norm);
  let level = [obj];
  for (let depth = 0; depth < 4 && level.length; depth++) {
    const next = [];
    for (const o of level) {
      if (!o || typeof o !== 'object' || Array.isArray(o)) continue;
      const keys = Object.keys(o).map((k) => [norm(k), k]);
      for (const w of want) {
        const hit = keys.find(([nk]) => nk === w);
        if (hit) { if (rawArray && Array.isArray(o[hit[1]])) return o[hit[1]]; const v = simple(o[hit[1]]); if (v !== undefined) return v; }
      }
      for (const v of Object.values(o)) if (v && typeof v === 'object' && !Array.isArray(v)) next.push(v);
    }
    level = next;
  }
  return undefined;
}
/** Seperti dig, tapi mengembalikan array pertama yang ketemu (untuk daftar tweet, repo, dll). */
export function digList(obj, aliases) {
  const want = aliases.map(norm);
  let level = [obj];
  for (let depth = 0; depth < 4 && level.length; depth++) {
    const next = [];
    for (const o of level) {
      if (!o || typeof o !== 'object' || Array.isArray(o)) continue;
      for (const [k, v] of Object.entries(o)) {
        if (want.includes(norm(k)) && Array.isArray(v) && v.length) return v;
        if (v && typeof v === 'object' && !Array.isArray(v)) next.push(v);
      }
    }
    level = next;
  }
  return undefined;
}

/* ---------- format nilai ---------- */
const ID = new Intl.NumberFormat('id-ID');
const YES = ['true', 'ya', 'yes'];
export function fmt(v, kind = 'text') {
  if (v === undefined || v === null || v === '') return '';
  if (kind === 'bool') return (v === true || YES.includes(String(v).toLowerCase())) ? 'Ya' : 'Tidak';
  if (typeof v === 'boolean') return v ? 'Ya' : 'Tidak';
  if (kind === 'num') {
    const n = Number(String(v).replace(/[.,\s](?=\d{3}\b)/g, ''));
    return Number.isFinite(n) ? ID.format(n) : String(v);
  }
  if (kind === 'date') {
    let d;
    if (typeof v === 'number' || /^\d{9,13}$/.test(String(v))) { const n = Number(v); d = new Date(n > 1e12 ? n : n * 1000); } else d = new Date(v);
    if (Number.isNaN(d.getTime())) return String(v);
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
  }
  if (kind === 'url') return String(v);
  return String(v);
}

/* ---------- gambar ---------- */
const IMG_EXT = /\.(jpe?g|png|webp|gif|avif)(\?|$)/i;
/** Ambil gambar dari URL / data-URI / base64 mentah. Return Buffer atau null. */
export async function pullImage(v, cap = 8 * 1024 * 1024) {
  if (!v || typeof v !== 'string') return null;
  const s = v.trim();
  try {
    if (/^data:image\//i.test(s)) return Buffer.from(s.split(',')[1] || '', 'base64');
    if (/^https?:\/\//i.test(s)) {
      const d = await download(s, cap);
      return d?.buffer && String(d.mime || '').startsWith('image/') ? d.buffer : null;
    }
    if (/^[A-Za-z0-9+/=\s]{400,}$/.test(s)) { const b = Buffer.from(s.replace(/\s/g, ''), 'base64'); return b.length > 500 ? b : null; }
  } catch { /* tanpa foto */ }
  return null;
}
/** Cari kandidat foto: kunci yang cocok dengan alias dulu, lalu URL gambar apa pun dengan nama kunci mirip foto profil. */
export function imageCandidates(obj, aliases) {
  const out = [];
  const want = aliases.map(norm);
  const walk = (o, depth) => {
    if (!o || typeof o !== 'object' || depth > 4) return;
    if (Array.isArray(o)) return;
    for (const w of want) {
      const k = Object.keys(o).find((x) => norm(x) === w);
      if (k) { const v = typeof o[k] === 'string' ? o[k] : (o[k]?.url || o[k]?.src || ''); if (v) out.push(v); }
    }
    for (const v of Object.values(o)) walk(v, depth + 1);
  };
  walk(obj, 0);
  for (const c of collectUrls(obj)) {
    if (/avatar|photo|picture|profile|pp|image|thumb|poster|cover|icon/i.test(c.path.join('.')) && !/video|mp4|story|post|media/i.test(c.path.join('.'))) out.push(c.url);
  }
  return [...new Set(out)];
}
export async function firstImage(obj, aliases) {
  for (const u of imageCandidates(obj, aliases).slice(0, 5)) { const b = await pullImage(u); if (b) return b; }
  return null;
}

/* ---------- spesifikasi tiap platform ---------- */
// f = [label, [alias kunci], jenis(text|num|bool|date|url)]
const L = (label, aliases, kind = 'text') => ({ label, aliases, kind });

export const SPECS = {
  instagram: {
    path: '/api/stalk/instagram', title: 'INSTAGRAM STALK', icon: '📸',
    avatar: ['profile_pic_url_hd', 'hd_profile_pic_url_info', 'profile_pic_url', 'profilePic', 'profile_picture', 'avatar', 'pp', 'picture', 'image', 'photo'],
    name: ['full_name', 'fullname', 'name', 'nickname'], user: ['username', 'user_name', 'handle'], bio: ['biography', 'bio', 'description'],
    fields: [
      L('Followers', ['followers', 'follower_count', 'followers_count', 'edge_followed_by'], 'num'), L('Following', ['following', 'following_count', 'edge_follow'], 'num'),
      L('Postingan', ['posts', 'post_count', 'media_count', 'posts_count'], 'num'), L('Terverifikasi', ['is_verified', 'verified'], 'bool'),
      L('Akun privat', ['is_private', 'private'], 'bool'), L('Akun bisnis', ['is_business_account', 'is_business'], 'bool'),
      L('Kategori', ['category', 'category_name', 'business_category_name']), L('Link', ['external_url', 'website', 'link', 'bio_link'], 'url'),
    ],
    link: (u) => `https://instagram.com/${u}`,
  },
  tiktok: {
    path: '/api/stalk/tiktok', title: 'TIKTOK STALK', icon: '🎵',
    avatar: ['avatarLarger', 'avatar_larger', 'avatarMedium', 'avatar', 'avatarThumb', 'profile_pic', 'profilePicture', 'image', 'photo'],
    name: ['nickname', 'name', 'display_name', 'full_name'], user: ['uniqueId', 'unique_id', 'username', 'handle'], bio: ['signature', 'bio', 'description'],
    fields: [
      L('Followers', ['followerCount', 'followers', 'follower_count', 'fans'], 'num'), L('Following', ['followingCount', 'following', 'following_count'], 'num'),
      L('Total like', ['heartCount', 'heart', 'likes', 'like_count', 'total_likes', 'diggCount'], 'num'), L('Video', ['videoCount', 'videos', 'video_count'], 'num'),
      L('Terverifikasi', ['verified', 'is_verified'], 'bool'), L('Akun privat', ['privateAccount', 'private', 'is_private'], 'bool'),
      L('Wilayah', ['region', 'country']), L('Bahasa', ['language']), L('Dibuat', ['createTime', 'created_at', 'create_time'], 'date'),
    ],
    link: (u) => `https://tiktok.com/@${u}`,
  },
  twitter: {
    path: '/api/stalk/twitter', title: 'TWITTER / X STALK', icon: '🐦',
    avatar: ['profile_image_url_https', 'profile_image_url', 'profile_image', 'avatar', 'profilePic', 'image', 'photo', 'pp'],
    name: ['name', 'display_name', 'full_name'], user: ['screen_name', 'username', 'handle'], bio: ['description', 'bio', 'about'],
    fields: [
      L('Followers', ['followers_count', 'followers', 'follower_count'], 'num'), L('Following', ['friends_count', 'following_count', 'following'], 'num'),
      L('Tweet', ['statuses_count', 'tweets_count', 'tweets', 'tweet_count', 'posts'], 'num'), L('Like', ['favourites_count', 'likes', 'favorites_count'], 'num'),
      L('Lokasi', ['location']), L('Terverifikasi', ['verified', 'is_blue_verified', 'is_verified'], 'bool'), L('Bergabung', ['created_at', 'joined', 'join_date'], 'date'), L('Link', ['url', 'website', 'expanded_url'], 'url'),
    ],
    list: { aliases: ['tweets', 'recent_tweets', 'timeline', 'posts'], label: 'TWEET TERBARU', text: ['full_text', 'text', 'content', 'tweet'], n: 3 },
    link: (u) => `https://x.com/${u}`,
  },
  youtube: {
    path: '/api/stalk/youtube', title: 'YOUTUBE STALK', icon: '▶️',
    avatar: ['avatar', 'thumbnail', 'profile_image', 'image', 'photo', 'thumbnails', 'logo'],
    name: ['title', 'name', 'channel_name', 'channelName'], user: ['handle', 'customUrl', 'custom_url', 'username', 'channel_handle'], bio: ['description', 'bio', 'about'],
    fields: [
      L('Subscriber', ['subscribers', 'subscriber_count', 'subscriberCount', 'subs'], 'num'), L('Video', ['videos', 'video_count', 'videoCount', 'videosCount'], 'num'),
      L('Total views', ['views', 'view_count', 'viewCount', 'total_views'], 'num'), L('Negara', ['country', 'location']),
      L('Bergabung', ['joined', 'published_at', 'publishedAt', 'created_at', 'joinedDate'], 'date'), L('ID kanal', ['channel_id', 'channelId', 'id']), L('Link', ['url', 'channel_url', 'link'], 'url'),
    ],
    link: (u) => `https://youtube.com/@${u.replace(/^@/, '')}`,
  },
  pinterest: {
    path: '/api/stalk/pinterest', title: 'PINTEREST STALK', icon: '📌',
    avatar: ['image_xlarge_url', 'image_large_url', 'image_medium_url', 'avatar', 'profile_image', 'image', 'photo', 'pp'],
    name: ['full_name', 'fullname', 'name', 'display_name'], user: ['username', 'handle'], bio: ['about', 'bio', 'description'],
    fields: [
      L('Followers', ['follower_count', 'followers', 'followers_count'], 'num'), L('Following', ['following_count', 'following', 'followings'], 'num'),
      L('Pin', ['pin_count', 'pins', 'pins_count'], 'num'), L('Board', ['board_count', 'boards', 'boards_count'], 'num'),
      L('Terverifikasi', ['verified_identity', 'is_verified', 'verified'], 'bool'), L('Website', ['website_url', 'website', 'domain_url'], 'url'), L('Lokasi', ['location', 'country']),
    ],
    link: (u) => `https://pinterest.com/${u}`,
  },
  telegram: {
    path: '/api/stalk/telegram', title: 'TELEGRAM STALK', icon: '✈️',
    avatar: ['avatar', 'photo', 'image', 'profile_photo', 'picture', 'pp', 'avatar_url'],
    name: ['name', 'title', 'first_name', 'full_name', 'display_name'], user: ['username', 'handle'], bio: ['bio', 'description', 'about'],
    fields: [
      L('Tipe', ['type', 'kind']), L('Label', ['label']), L('Terverifikasi', ['verified', 'is_verified'], 'bool'), L('Scam', ['scam', 'is_scam'], 'bool'),
      L('Fake', ['fake', 'is_fake'], 'bool'), L('Bot', ['bot', 'is_bot'], 'bool'), L('Premium', ['premium', 'is_premium'], 'bool'),
      L('Subscriber', ['subscribers', 'members', 'member_count', 'subscriber_count'], 'num'), L('ID', ['id', 'user_id']),
    ],
    link: (u) => `https://t.me/${u.replace(/^@/, '')}`,
  },
  tgnft: {
    path: '/api/stalk/tgnft', title: 'TELEGRAM NFT STALK', icon: '🎁',
    avatar: ['image', 'thumbnail', 'preview', 'photo', 'model_image', 'picture', 'url', 'img', 'sticker'],
    name: ['name', 'title', 'gift', 'gift_name', 'slug'], user: [], bio: ['description'],
    fields: [
      L('Slug', ['slug']), L('Nomor', ['number', 'num', 'id', 'serial']), L('Model', ['model']), L('Latar', ['backdrop', 'background']), L('Simbol', ['symbol', 'pattern']),
      L('Pemilik', ['owner', 'owner_name', 'ownerName']), L('Jumlah terbit', ['quantity', 'issued', 'supply', 'total'], 'num'), L('Harga', ['price', 'value', 'floor']),
      L('Tersedia', ['availability', 'available']), L('Link', ['link', 'url', 'nft_url'], 'url'),
    ],
    link: (u) => (/^https?:|^t\.me/i.test(u) ? u : `https://t.me/nft/${u}`),
  },
  github: {
    path: '/api/stalk/github', title: 'GITHUB STALK', icon: '🐙',
    avatar: ['avatar_url', 'avatar', 'avatarUrl', 'image', 'photo', 'picture'],
    name: ['name', 'full_name', 'display_name'], user: ['login', 'username'], bio: ['bio', 'description'],
    fields: [
      L('Repo publik', ['public_repos', 'repos', 'repositories', 'repo_count'], 'num'), L('Gist', ['public_gists', 'gists'], 'num'),
      L('Followers', ['followers', 'followers_count'], 'num'), L('Following', ['following', 'following_count'], 'num'),
      L('Perusahaan', ['company']), L('Lokasi', ['location']), L('Email', ['email']), L('Blog', ['blog', 'website'], 'url'),
      L('Twitter', ['twitter_username', 'twitter']), L('Tipe', ['type']), L('Bergabung', ['created_at', 'joined'], 'date'), L('Update', ['updated_at'], 'date'),
    ],
    link: (u) => `https://github.com/${u}`,
  },
  npm: {
    path: '/api/stalk/npm', title: 'NPM STALK', icon: '📦',
    avatar: [], name: ['name', 'package', 'package_name'], user: [], bio: ['description'],
    fields: [
      L('Versi terbaru', ['version', 'latest', 'latest_version', 'dist_tags_latest', 'latest_tag']), L('Lisensi', ['license']),
      L('Author', ['author', 'author_name', 'publisher', 'maintainers']), L('Download mingguan', ['weekly_downloads', 'weekly', 'downloads_weekly', 'downloads'], 'num'),
      L('Download bulanan', ['monthly_downloads', 'monthly', 'downloads_monthly'], 'num'), L('Total versi', ['versions_count', 'total_versions'], 'num'),
      L('Dibuat', ['created', 'created_at', 'time_created'], 'date'), L('Update terakhir', ['modified', 'updated_at', 'last_publish', 'time_modified'], 'date'),
      L('Homepage', ['homepage'], 'url'), L('Repository', ['repository', 'repo', 'repository_url'], 'url'), L('Kata kunci', ['keywords']),
    ],
    link: (u) => `https://www.npmjs.com/package/${u}`,
  },
  mlbb: {
    path: '/api/stalk/mlbb', title: 'MOBILE LEGENDS STALK', icon: '⚔️',
    avatar: ['poster', 'canvas', 'card', 'image', 'poster_url', 'canvas_url', 'avatar', 'profile_image', 'photo', 'picture'],
    name: ['nickname', 'name', 'username', 'ign', 'role_name'], user: [], bio: [],
    fields: [
      L('User ID', ['userId', 'user_id', 'id', 'roleId']), L('Server', ['serverId', 'server_id', 'zoneId', 'zone', 'server']), L('Level', ['level', 'lv'], 'num'),
      L('Rank', ['rank', 'tier', 'rank_name', 'current_rank']), L('Rank tertinggi', ['highest_rank', 'max_rank', 'peak_rank']), L('Wilayah', ['region', 'country']),
      L('Total match', ['total_match', 'totalMatch', 'matches', 'total_matches', 'match_count'], 'num'), L('Win rate', ['win_rate', 'winrate', 'winRate']),
      L('Hero favorit', ['favorite_hero', 'most_used_hero', 'main_hero', 'top_hero']), L('Total skin', ['skin_count', 'skins_count', 'total_skins', 'skins'], 'num'),
      L('Total hero', ['hero_count', 'heroes_count', 'total_hero', 'heroes'], 'num'), L('MVP', ['mvp', 'mvp_count'], 'num'), L('Savage', ['savage'], 'num'),
      L('Maniac', ['maniac'], 'num'), L('Squad', ['squad', 'guild', 'squad_name']),
    ],
    link: () => '',
  },
  coc: {
    path: '/api/stalk/coc', title: 'CLASH OF CLANS STALK', icon: '🛡️',
    avatar: ['league_icon', 'leagueIcon', 'icon', 'avatar', 'image', 'badge', 'photo'],
    name: ['name', 'player_name', 'nickname'], user: ['tag', 'player_tag', 'id'], bio: [],
    fields: [
      L('Town Hall', ['townHallLevel', 'town_hall', 'townhall', 'th', 'town_hall_level'], 'num'), L('Level XP', ['expLevel', 'exp_level', 'level'], 'num'),
      L('Trofi', ['trophies', 'trophy'], 'num'), L('Trofi terbaik', ['bestTrophies', 'best_trophies', 'highest_trophies'], 'num'),
      L('Liga', ['league', 'league_name', 'leagueName']), L('Bintang war', ['warStars', 'war_stars'], 'num'),
      L('Serangan menang', ['attackWins', 'attack_wins'], 'num'), L('Bertahan menang', ['defenseWins', 'defense_wins'], 'num'),
      L('Donasi', ['donations'], 'num'), L('Donasi diterima', ['donationsReceived', 'donations_received'], 'num'),
      L('Klan', ['clan', 'clan_name', 'clanName']), L('Peran', ['role', 'clan_role']), L('Builder Hall', ['builderHallLevel', 'builder_hall'], 'num'),
    ],
    link: () => '',
  },
};

/* ---------- menyusun isi kartu ---------- */
const SKIP_GENERIC = /token|secret|password|key$|signature_?hash|html|raw|__/i;
/** Cadangan bila data khusus tidak ketemu: tampilkan nilai-nilai sederhana di lapisan paling luar. */
function genericLines(data, row, used) {
  const out = [];
  if (!data || typeof data !== 'object') return out;
  for (const [k, v] of Object.entries(data)) {
    if (out.length >= 14) break;
    if (used.has(norm(k)) || SKIP_GENERIC.test(k)) continue;
    const s = simple(v);
    if (s === undefined || typeof s === 'object') continue;
    if (typeof s === 'string' && ((/^https?:\/\//.test(s) && IMG_EXT.test(s)) || s.length > 300 || /^data:/i.test(s))) continue;
    out.push(row(cut(k.replace(/[_-]+/g, ' ').replace(/^./, (c) => c.toUpperCase()), 22), typeof s === 'number' ? ID.format(s) : cut(s, 90)));
  }
  return out;
}

/**
 * Susun hasil jadi { lines, photo, linkUrl, title, desc } dari JSON API.
 * row = fungsi baris dari Library/Core/ui.js.
 */
export async function buildProfile(kind, json, input, row) {
  const spec = SPECS[kind];
  const data = unwrap(json);
  if (!data || typeof data !== 'object' || !Object.keys(data).length) throw new FriendlyError(`Data ${spec.title.replace(' STALK', '')} untuk "${cut(input, 40)}" tidak ditemukan.`);

  const name = spec.name.length ? dig(data, spec.name) : undefined;
  const user = spec.user.length ? dig(data, spec.user) : undefined;
  const bio = spec.bio.length ? dig(data, spec.bio) : undefined;
  const lines = [];
  const used = new Set([...spec.name, ...spec.user, ...spec.bio, ...spec.avatar].map(norm));

  if (name !== undefined) lines.push(row('Nama', cut(name, 80)));
  if (user !== undefined && String(user) !== String(name)) lines.push(row(kind === 'coc' ? 'Tag' : 'Username', (kind === 'coc' || kind === 'tgnft') ? cut(user, 40) : `@${String(user).replace(/^@/, '')}`));
  let found = 0;
  for (const f of spec.fields) {
    let v = dig(data, f.aliases, f.kind === 'num');
    if (Array.isArray(v)) v = v.length;   // daftar (badge, grup, teman, ...) -> tampilkan jumlahnya
    f.aliases.forEach((a) => used.add(norm(a)));
    if (v === undefined) continue;
    if (kind === 'coc' && f.label === 'Tag') continue;
    let text = fmt(v, f.kind);
    if (f.label === 'Win rate' && /^\d+(\.\d+)?$/.test(text) && !/%/.test(text)) text += '%';
    if (!text) continue;
    if (user !== undefined && f.label === 'ID' && String(v) === String(user)) continue;
    lines.push(row(f.label, cut(text, 90)));
    found++;
  }
  if (found < 2) {   // data khusus hampir tidak ketemu: tampilkan nilai dasar apa adanya
    const extra = genericLines(data, row, used);
    if (extra.length) lines.push(...extra);
  }
  if (!lines.length) throw new FriendlyError(`Data ${spec.title.replace(' STALK', '')} untuk "${cut(input, 40)}" tidak ditemukan.`);
  if (bio !== undefined) lines.push('', '◈ Bio', `⤷ ${cut(bio, 400)}`);

  if (spec.list) {
    const arr = digList(data, spec.list.aliases);
    if (arr) {
      const items = arr.map((x) => (typeof x === 'string' ? x : dig(x, spec.list.text))).filter(Boolean).slice(0, spec.list.n);
      if (items.length) { lines.push('', `◈ ${spec.list.label}`); items.forEach((t, i) => lines.push(`⤷ ${i + 1}. ${cut(t, 140)}`)); }
    }
  }
  const handle = user !== undefined ? String(user).replace(/^@/, '') : String(input);
  const linkUrl = spec.link(kind === 'coc' ? String(input) : handle);
  if (linkUrl) lines.push('', row('Profil', linkUrl));

  const photo = spec.avatar.length ? await firstImage(data, spec.avatar) : null;
  return { lines, photo, linkUrl, title: name !== undefined ? String(name) : spec.title, found };
}

/* ---------- ambil dari API ---------- */
/** Kembalikan { json } atau { buffer } (kalau API mengirim gambar langsung, mis. poster MLBB). */
export async function callStalk(kind, params) {
  const spec = SPECS[kind];
  // 1) jalur publik tanpa key (Library/Stalk/publik.js). Tidak ketemu = final. Diblokir / berubah = lanjut ke API Theresav bila key terisi.
  if (PUBLIK[kind]) {
    try { return { json: await PUBLIK[kind](params) }; } catch (e) {
      if (e instanceof FriendlyError) throw e;
      console.log(`[STALK ${kind}] jalur publik gagal:`, e?.message || e);
      if (!service('theresav').ready) throw new FriendlyError(`Sumber publik ${spec.title.replace(' STALK', '')} sedang menolak / berubah (${String(e?.message || 'gagal').slice(0, 70)}). Coba lagi nanti.`);
    }
  }
  // 2) cadangan: API Theresav (butuh key)
  const r = await apiGet(spec.path, params, 60_000);
  if (r.buffer) return r;
  if (r.text) throw new FriendlyError('Server membalas dengan data yang tidak dikenali. Coba lagi sebentar.');
  const j = r.json;
  const d = unwrap(j);
  if (d == null || (typeof d === 'object' && !Object.keys(d).length)) throw new FriendlyError('Data tidak ditemukan. Cek lagi tulisannya.');
  return r;
}

/* ---------- membersihkan input ---------- */
/** Ambil username dari teks / link profil. */
export function cleanUser(text, hosts = []) {
  let s = String(text || '').trim().split(/\s+/)[0] || '';
  s = s.replace(/^<|>$/g, '');
  const m = s.match(/^(?:https?:\/\/)?(?:www\.|m\.|mobile\.)?([a-z0-9.-]+\.[a-z]{2,})\/(.+)$/i);
  if (m && (!hosts.length || hosts.some((h) => m[1].toLowerCase().endsWith(h)))) {
    const seg = m[2].split(/[?#]/)[0].split('/').filter(Boolean);
    s = (seg[0] === 'user' || seg[0] === 'channel' || seg[0] === 'c') && seg[1] ? seg[1] : seg[0] || '';
  }
  return s.replace(/^@/, '').replace(/[?#].*$/, '');
}
/** MLBB: "123456 1234", "123456(1234)", "123456|1234", "123456,1234" */
export function parseMlbb(text) {
  const m = String(text || '').match(/(\d{5,})\D+(\d{3,6})/);
  return m ? { userId: m[1], serverId: m[2] } : null;
}
/** COC: tag pemain, huruf PYLQGRJCUV0289 (boleh pakai #) */
export function parseCoc(text) {
  const t = String(text || '').trim().replace(/^#/, '').replace(/\s+/g, '').toUpperCase().replace(/O/g, '0');
  return /^[0289PYLQGRJCUV]{3,15}$/.test(t) ? t : '';
}
export const parseNpm = (text) => {
  const t = String(text || '').trim().split(/\s+/)[0].replace(/^https?:\/\/(www\.)?npmjs\.com\/package\//i, '').replace(/[?#].*$/, '').replace(/\/$/, '');
  return /^(@[a-z0-9~._-]+\/)?[a-z0-9~._-]+$/i.test(t) ? t : '';
};
export const parseNft = (text) => {
  const t = String(text || '').trim().split(/\s+/)[0].replace(/^<|>$/g, '');
  const m = t.match(/(?:t\.me|telegram\.me)\/nft\/([A-Za-z0-9_-]+)/i);
  const slug = m ? m[1] : t;
  return /^[A-Za-z0-9_]+-\d+$/.test(slug) ? slug : '';
};

// ─── command ───
const CAPTION_MAX = 1000;   // batas aman caption gambar WhatsApp (batas asli 1024)
const FATAL = /API key|IP server|Kuota|overload|timeout|tidak merespons/i;

/** Potong teks caption di batas baris supaya tidak melewati batas WhatsApp */
function fit(title, lines, max = CAPTION_MAX) {
  if (card(title, lines).length <= max) return card(title, lines);
  const out = [];
  for (const l of lines) { out.push(l); if (card(title, [...out, '…']).length > max) { out.pop(); break; } }
  return card(title, [...out, '…']);
}

/** Jalankan satu kandidat parameter demi satu sampai ada yang berhasil (kegagalan key / IP / kuota langsung dilempar). */
async function tryCalls(kind, variants) {
  let last;
  for (const params of variants) {
    try { return await callStalk(kind, params); } catch (e) {
      if (!(e instanceof FriendlyError) || FATAL.test(e.message)) throw e;
      last = e;
    }
  }
  throw last || new FriendlyError('Data tidak ditemukan.');
}

/** Satu command stalk. parse(ctx.text) -> { input, variants[] } atau null bila format salah. */
function make({ name, alias, kind, sec, desc, usage, example, ask, parse }) {
  return {
    sec, slow: true, cooldown: 8, name, alias, desc, usage,
    run: safe(async (ctx) => {
      const p = mainPrefix();
      const spec = SPECS[kind];
      const parsed = (ctx.text || '').trim() ? parse(ctx.text) : null;
      if (!parsed) {
        return ctx.reply(err(`${ask}\n> Contoh: ${example.map((e) => `${p}${e}`).join(' · ')}`));
      }
      let r;
      try { r = await tryCalls(kind, parsed.variants); } catch (e) {
        if (e instanceof FriendlyError) throw e;
        console.log(`[STALK ${kind}]`, e?.stack || e);
        throw new FriendlyError(`Gagal mengambil data: ${String(e?.message || 'tidak diketahui').slice(0, 120)}`);
      }

      // API langsung mengirim gambar (mis. poster MLBB)
      if (r.buffer) {
        return void (await ctx.sendImage(r.buffer, card(spec.title, [`${spec.icon} ${cut(parsed.input, 40)}`, '', row('Isi', 'Poster profil'), row('Data', cut(parsed.input, 40))])));
      }

      let prof;
      try { prof = await buildProfile(kind, r.json, parsed.input, row); } catch (e) {
        if (e instanceof FriendlyError) throw e;
        console.log(`[STALK ${kind}] baca data gagal:`, e?.stack || e);
        throw new FriendlyError('Data dari server tidak bisa dibaca. Coba lagi sebentar.');
      }
      if (prof.photo) {
        const caption = fit(spec.title, [`${spec.icon} ${cut(prof.title, 60)}`, '', ...prof.lines]);
        try { return void (await ctx.sendImage(prof.photo, caption)); } catch (e) { console.log(`[STALK ${kind}] kirim foto gagal:`, e?.message || e); }
      }
      return ctx.reply(card(spec.title, [`${spec.icon} ${cut(prof.title, 60)}`, '', ...prof.lines]));
    }),
  };
}

const userParser = (hosts) => (text) => { const u = cleanUser(text, hosts); return u && /^[\w.\-]{1,60}$/.test(u) ? { input: u, variants: [{ username: u }] } : null; };

export default [
  /* ---- Media Sosial ---- */
  make({ name: 'stalkig', alias: ['igstalk', 'instagramstalk'], kind: 'instagram', sec: 'Media Sosial', desc: 'Stalk profil Instagram: foto, bio, followers, postingan', usage: '<username>',
    ask: 'Tulis username Instagram-nya.', example: ['stalkig username'], parse: userParser(['instagram.com']) }),
  make({ name: 'stalktw', alias: ['twstalk', 'xstalk', 'twitterstalk'], kind: 'twitter', sec: 'Media Sosial', desc: 'Stalk profil Twitter / X: foto, bio, followers, tweet terbaru', usage: '<username>',
    ask: 'Tulis username Twitter / X-nya.', example: ['stalktw username'], parse: userParser(['twitter.com', 'x.com']) }),
  make({ name: 'stalkyt', alias: ['ytstalk', 'youtubestalk'], kind: 'youtube', sec: 'Media Sosial', desc: 'Stalk kanal YouTube: foto, subscriber, jumlah video', usage: '<username / handle>',
    ask: 'Tulis username atau handle kanal YouTube-nya.', example: ['stalkyt username'],
    parse: (t) => { const u = cleanUser(t, ['youtube.com', 'youtu.be']); return u && /^[\w.\-]{1,100}$/.test(u) ? { input: u, variants: [{ username: u }, { username: `@${u}` }] } : null; } }),
  make({ name: 'stalkpin', alias: ['pinstalk', 'stalkpinterest'], kind: 'pinterest', sec: 'Media Sosial', desc: 'Stalk profil Pinterest: foto, bio, pin, board, followers', usage: '<username>',
    ask: 'Tulis username Pinterest-nya.', example: ['stalkpin username'], parse: userParser(['pinterest.com', 'pin.it']) }),

  /* ---- Telegram ---- */
  make({ name: 'stalktg', alias: ['tgstalk', 'telegramstalk'], kind: 'telegram', sec: 'Telegram', desc: 'Stalk profil / kanal Telegram: foto, bio, label', usage: '<username / link>',
    ask: 'Tulis username atau link profil Telegram-nya.', example: ['stalktg durov', 'stalktg t.me/durov'], parse: userParser(['t.me', 'telegram.me']) }),
  make({ name: 'stalknft', alias: ['tgnft', 'nftstalk'], kind: 'tgnft', sec: 'Telegram', desc: 'Stalk Telegram NFT Gift: model, latar, simbol, pemilik', usage: '<link / slug NFT>',
    ask: 'Tulis link atau slug NFT Gift-nya.', example: ['stalknft ViceCream-19430', 'stalknft t.me/nft/ViceCream-19430'],
    parse: (t) => { const s = parseNft(t); return s ? { input: s, variants: [{ url: s }, { url: `t.me/nft/${s}` }] } : null; } }),

  /* ---- Developer ---- */
  make({ name: 'stalkgh', alias: ['ghstalk', 'githubstalk'], kind: 'github', sec: 'Developer', desc: 'Stalk profil GitHub: foto, bio, repo, followers', usage: '<username>',
    ask: 'Tulis username GitHub-nya.', example: ['stalkgh torvalds'], parse: userParser(['github.com']) }),
  make({ name: 'stalknpm', alias: ['npmstalk'], kind: 'npm', sec: 'Developer', desc: 'Stalk package NPM: versi, author, lisensi, download', usage: '<nama package>',
    ask: 'Tulis nama package NPM-nya.', example: ['stalknpm express', 'stalknpm @whiskeysockets/baileys'],
    parse: (t) => { const n = parseNpm(t); return n ? { input: n, variants: [{ name: n }] } : null; } }),

  /* ---- Game ---- */
  make({ name: 'stalkcoc', alias: ['cocstalk'], kind: 'coc', sec: 'Game', desc: 'Stalk pemain Clash of Clans: Town Hall, trofi, klan, donasi', usage: '<player tag>',
    ask: 'Tulis player tag Clash of Clans-nya.', example: ['stalkcoc #2PP0JCCL'],
    parse: (t) => { const g = parseCoc(t); return g ? { input: `#${g}`, variants: [{ id: g }, { id: `#${g}` }] } : null; } }),
];
