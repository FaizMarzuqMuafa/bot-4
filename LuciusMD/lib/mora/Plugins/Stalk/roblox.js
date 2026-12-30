/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Fitur ini SATU FILE: kode pendukung (dulu lib/roblox.js, lib/robloxcard.js) sudah digabung di bawah.

import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { card, row } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { service, apiUrl } from '../../Library/Core/Jaringan/api.js';

// ─── digabung dari lib/roblox.js ───
const apiKey = () => service('roblox').key;
const rb = (host) => apiUrl('roblox', String(host).split('.')[0]);   // 'users' -> layanan.roblox.users (Setting/)

const HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'MoraRobloxStalker/2.0'
};

async function request(url, options = {}, withKey = false) {
  const headers = { ...HEADERS, ...(options.headers || {}) };

  if (withKey) {
    if (!apiKey()) {
      throw new FriendlyError('API key Roblox belum diisi. Owner: .setting key roblox <key> (atau Setting/).');
    }

    Object.assign(headers, service('roblox').headers());
  }

  const response = await fetch(url, {
    ...options,
    headers,
    signal: AbortSignal.timeout(20000)
  });

  if (!response.ok) {
    const messages = {
      400: 'Permintaan inventory tidak valid.',
      401: 'API Key Roblox tidak valid.',
      403: 'Akses inventory ditolak. Periksa izin API Key dan privasi inventory.',
      404: 'Data Roblox tidak ditemukan.',
      429: 'Roblox membatasi permintaan. Coba beberapa saat lagi.'
    };

    throw new FriendlyError(
      messages[response.status] ||
      `Roblox API mengalami kesalahan HTTP ${response.status}.`
    );
  }

  return response.json();
}

const get = (host, path, key = false) =>
  request(`${rb(host)}/${path}`, {}, key);

const fmt = n =>
  new Intl.NumberFormat('id-ID').format(Number(n) || 0);

function safeNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

async function findUser(input) {
  if (/^\d+$/.test(String(input))) {
    return get('users', `v1/users/${input}`);
  }

  const result = await request(
    `${rb('users')}/v1/usernames/users`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        usernames: [input],
        excludeBannedUsers: false
      })
    }
  );

  const user = result.data?.[0];

  if (!user?.id) {
    throw new FriendlyError('Username Roblox tidak ditemukan.');
  }

  return get('users', `v1/users/${user.id}`);
}

// Friends / Followers / Following: SEMUA di host friends (layanan.roblox.friends)
async function getCount(userId, endpoint) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await get(
        'friends',
        `v1/users/${userId}/${endpoint}/count`
      );

      return safeNumber(result.count);
    } catch (error) {
      if (attempt) console.error(`[ROBLOX ${endpoint}]`, error.message);
    }
  }

  return null;
}

async function getGroups(userId) {
  try {
    const result = await get('groups', `v2/users/${userId}/groups/roles?includeLocked=false`);
    const list = Array.isArray(result.data) ? result.data : [];

    return {
      count: list.length,
      top: list
        .map(x => ({ name: x.group?.name || '-', role: x.role?.name || 'Member', rank: safeNumber(x.role?.rank) }))
        .sort((x, y) => y.rank - x.rank)
        .slice(0, 3)
    };
  } catch {
    return { count: null, top: [] };
  }
}

// Jumlah badge: maksimal 10 halaman x 100 (tampil "1.000+" bila lebih)
async function getBadgeCount(userId) {
  let total = 0;
  let cursor = '';

  try {
    for (let page = 0; page < 10; page++) {
      const result = await get(
        'badges',
        `v1/users/${userId}/badges?limit=100&sortOrder=Desc${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`
      );

      total += (result.data || []).length;
      cursor = result.nextPageCursor || '';

      if (!cursor) return { count: total, capped: false };
    }

    return { count: total, capped: true };
  } catch {
    return { count: null, capped: false };
  }
}

// Game buatan user (publik) + jumlah pemain aktif
async function getGames(userId) {
  try {
    const result = await get('games', `v2/users/${userId}/games?accessFilter=Public&limit=10&sortOrder=Desc`);
    const games = (result.data || []).map(x => ({
      universeId: x.id,
      name: x.name || '-',
      visits: safeNumber(x.placeVisits),
      playing: 0
    }));

    if (games.length) {
      try {
        const live = await get('games', `v1/games?universeIds=${games.map(x => x.universeId).join(',')}`);
        for (const g of live.data || []) {
          const hit = games.find(x => x.universeId === g.id);
          if (hit) hit.playing = safeNumber(g.playing);
        }
      } catch { /* pemain aktif opsional */ }
    }

    games.sort((x, y) => y.visits - x.visits);

    return {
      totalVisits: games.reduce((sum, x) => sum + x.visits, 0),
      count: games.length,
      top: games.slice(0, 3)
    };
  } catch {
    return { totalVisits: null, count: null, top: [] };
  }
}

function accountAge(created) {
  const t = Date.parse(created);
  if (!t) return 'N/A';

  const months = Math.max(0, Math.floor((Date.now() - t) / (30.4375 * 86400000)));
  const y = Math.floor(months / 12);
  const m = months % 12;

  return [y ? `${y} thn` : '', m || !y ? `${m} bln` : ''].filter(Boolean).join(' ');
}

async function getPastNames(userId) {
  try {
    const result = await get('users', `v1/users/${userId}/username-history?limit=10&sortOrder=Desc`);
    return (result.data || []).map(x => x.name).filter(Boolean).slice(0, 5);
  } catch {
    return [];
  }
}

async function getAvatar(userId) {
  try {
    const result = await get(
      'thumbnails',
      `v1/users/avatar?userIds=${userId}&size=420x420&format=Png&isCircular=false`
    );

    return result.data?.[0]?.imageUrl || null;
  } catch {
    return null;
  }
}

// Open Cloud Inventory API
async function getFullInventory(userId) {
  const items = [];
  let pageToken = '';

  for (let page = 0; page < 10; page++) {
    const params = new URLSearchParams({
      maxPageSize: '100',
      filter: 'inventoryItemAssetTypes=*'
    });

    if (pageToken) {
      params.set('pageToken', pageToken);
    }

    const result = await get(
      'apis',
      `cloud/v2/users/${userId}/inventory-items?${params}`,
      true
    );

    const current = result.inventoryItems || [];

    items.push(...current);

    pageToken = result.nextPageToken || '';

    if (!pageToken || !current.length) break;
  }

  return items;
}

// Mengambil detail nama dan harga dari Catalog API
async function getCatalogDetails(items) {
  const ids = [
    ...new Set(
      items
        .map(item => item.assetDetails?.assetId)
        .filter(Boolean)
        .map(String)
    )
  ];

  const details = new Map();

  // Catalog API menerima batch item.
  for (let i = 0; i < ids.length; i += 30) {
    const batch = ids.slice(i, i + 30);

    try {
      const result = await request(
        `${rb('catalog')}/v1/catalog/items/details`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: batch.map(id => ({
              itemType: 'Asset',
              id
            }))
          })
        }
      );

      for (const item of result.data || []) {
        details.set(String(item.id), item);
      }
    } catch (error) {
      console.error('[ROBLOX CATALOG]', error.message);
    }
  }

  return details;
}

// Thumbnail item dalam batch
async function getItemThumbnails(items) {
  const ids = items
    .map(item => item.assetDetails?.assetId)
    .filter(Boolean)
    .map(Number);

  const images = new Map();

  for (let i = 0; i < ids.length; i += 100) {
    const batch = ids.slice(i, i + 100);

    try {
      const result = await get(
        'thumbnails',
        `v1/assets?assetIds=${batch.join(',')}&size=150x150&format=Png&isCircular=false`
      );

      for (const image of result.data || []) {
        images.set(String(image.targetId), image.imageUrl);
      }
    } catch (error) {
      console.error('[ROBLOX THUMBNAIL]', error.message);
    }
  }

  return images;
}

function getItemPrice(detail) {
  if (!detail) return 0;

  return safeNumber(
    detail.lowestPrice ??
    detail.price ??
    0
  );
}

export async function getRobloxProfile(input) {
  if (!String(input).trim()) {
    throw new FriendlyError('Username Roblox tidak boleh kosong.');
  }

  const user = await findUser(String(input).trim());
  const id = user.id;

  let inventoryNote = '';

  const loadInventory = async () => {
    if (!apiKey()) { inventoryNote = 'API Key belum dipasang, inventory dilewati.'; return []; }
    try {
      return await getFullInventory(id);
    } catch (error) {
      inventoryNote = error?.message || 'Inventory tidak bisa dibaca.';
      console.error('[ROBLOX INVENTORY]', inventoryNote);
      return [];
    }
  };

  const [avatar, friends, followers, following, groupInfo, pastNames, badgeInfo, gameInfo, inventory] =
    await Promise.all([
      getAvatar(id),
      getCount(id, 'friends'),
      getCount(id, 'followers'),
      getCount(id, 'followings'),
      getGroups(id),
      getPastNames(id),
      getBadgeCount(id),
      getGames(id),
      loadInventory()
    ]);

  const catalog = await getCatalogDetails(inventory);
  const thumbnails = await getItemThumbnails(inventory);

  const allItems = inventory
    .map(entry => {
      const assetId = String(entry.assetDetails?.assetId || '');
      const detail = catalog.get(assetId);

      return {
        id: assetId,
        name: detail?.name || `Roblox Item ${assetId}`,
        type: entry.assetDetails?.inventoryItemAssetType || 'OTHER',
        price: getItemPrice(detail),
        image: thumbnails.get(assetId) || null,
        originalPrice: safeNumber(detail?.price),
        description: detail?.description || ''
      };
    })
    .filter(item => item.id);

  // Item dengan harga diketahui diutamakan.
  allItems.sort((a, b) => {
    if (a.price && b.price) return b.price - a.price;
    if (a.price) return -1;
    if (b.price) return 1;
    return 0;
  });

  const topItems = allItems.slice(0, 30).map((item, index) => ({
    ...item,
    rank: index + 1
  }));

  return {
    id,
    username: user.name,
    displayName: user.displayName || user.name,
    description: user.description || 'Tidak ada bio.',
    created: user.created,
    banned: Boolean(user.isBanned),
    avatar,
    friends,
    followers,
    following,
    groups: groupInfo.count,
    topGroups: groupInfo.top,
    badges: badgeInfo.count,
    badgesCapped: badgeInfo.capped,
    games: gameInfo.top,
    gameCount: gameInfo.count,
    totalVisits: gameInfo.totalVisits,
    verified: Boolean(user.hasVerifiedBadge),
    age: accountAge(user.created),
    pastNames,
    inventoryNote,
    totalItems: allItems.length,
    totalLimited: allItems.filter(item =>
      item.type.toUpperCase().includes('COLLECTIBLE')
    ).length,
    items: topItems,
    estimatedValue: allItems.reduce(
      (sum, item) => sum + item.price,
      0
    ),
    profileUrl: `${apiUrl('roblox', 'web')}/users/${id}/profile`,
    updatedAt: new Date()
  };
}

/* ---------- Versi ringan untuk .stalkrb: foto avatar + info publik sebanyak mungkin (tanpa API key, tanpa inventory) ---------- */
const soft = async (fn, fallback) => { try { return await fn(); } catch { return fallback; } };

async function downloadImage(url) {
  const res = await fetch(url, { headers: { 'User-Agent': HEADERS['User-Agent'] }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

// Avatar seluruh badan (720x720); bila belum siap/diblokir -> coba lagi sekali -> cadangan foto kepala
async function getAvatarPhoto(userId) {
  const tries = [
    `v1/users/avatar?userIds=${userId}&size=720x720&format=Png&isCircular=false`,
    `v1/users/avatar?userIds=${userId}&size=720x720&format=Png&isCircular=false`,
    `v1/users/avatar-headshot?userIds=${userId}&size=420x420&format=Png&isCircular=false`
  ];
  for (let i = 0; i < tries.length; i++) {
    if (i === 1) await new Promise(r => setTimeout(r, 1200));
    try {
      const result = await get('thumbnails', tries[i]);
      const url = result.data?.[0]?.imageUrl;
      if (url) return await downloadImage(url);
    } catch { /* coba berikutnya */ }
  }
  return null;
}

export async function getRobloxLite(input) {
  const query = String(input || '').trim();
  if (!query) throw new FriendlyError('Username Roblox tidak boleh kosong.');

  const user = await findUser(query);
  const id = user.id;

  const [photo, friends, followers, following, groupInfo, pastNames, badgeInfo, gameInfo, worn, robloxBadges, favorites, inv] =
    await Promise.all([
      getAvatarPhoto(id),
      getCount(id, 'friends'),
      getCount(id, 'followers'),
      getCount(id, 'followings'),
      getGroups(id),
      getPastNames(id),
      getBadgeCount(id),
      getGames(id),
      soft(async () => {
        const r = await get('avatar', `v1/users/${id}/avatar`);
        return {
          type: r.playerAvatarType || '',
          items: (r.assets || []).map(a => ({ name: a.name || '-', kind: a.assetType?.name || '' })),
          emotes: (r.emotes || []).length
        };
      }, null),
      soft(async () => (await get('accountinformation', `v1/users/${id}/roblox-badges`) || []).map(x => x.name).filter(Boolean), []),
      soft(async () => ((await get('games', `v2/users/${id}/favorite/games?accessFilter=2&limit=10&sortOrder=Desc`)).data || []).map(x => x.name).filter(Boolean), []),
      soft(async () => (await get('inventory', `v1/users/${id}/can-view-inventory`)).canView, null)
    ]);

  return {
    id,
    username: user.name,
    displayName: user.displayName || user.name,
    description: String(user.description || '').replace(/\r/g, '').trim(),
    created: user.created,
    age: accountAge(user.created),
    banned: Boolean(user.isBanned),
    verified: Boolean(user.hasVerifiedBadge),
    friends, followers, following,
    groups: groupInfo.count,
    topGroups: groupInfo.top,
    pastNames,
    badges: badgeInfo.count,
    badgesCapped: badgeInfo.capped,
    games: gameInfo.top,
    gameCount: gameInfo.count,
    totalVisits: gameInfo.totalVisits,
    worn,
    robloxBadges,
    favorites,
    inventoryPublic: inv,
    photo,
    profileUrl: `${apiUrl('roblox', 'web')}/users/${id}/profile`
  };
}

export { fmt };

// ─── digabung dari lib/robloxcard.js ───
// Tampilan "Graph Paper": kertas krem bergaris kotak, panel putih bergaris tebal hitam dengan bayangan keras.
const W = 1600;
const H = 900;
const F = 'Arial, Helvetica, sans-serif';

const C = {
  bg: '#f5f1e6', bg2: '#ece6d3', minor: 'rgba(40,90,200,.16)', major: 'rgba(40,90,200,.34)',
  acc: '#ff5a36', acc2: '#1f5cff', panel: '#ffffff', ink: '#111111', text: '#14141a',
  sub: '#5a5a66', on: '#ffffff', tile: '#f1ece0'
};

const fmtCard = n => new Intl.NumberFormat('id-ID').format(Number(n) || 0);
const num = v => (v == null ? 'N/A' : fmtCard(v));
const compact = n => {
  const v = Number(n) || 0;
  if (v >= 1e9) return `${(v / 1e9).toFixed(1).replace('.', ',')} M`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1).replace('.', ',')} jt`;
  if (v >= 1e4) return `${Math.round(v / 1e3)} rb`;
  return fmtCard(v);
};

async function loadRemoteImage(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('rbxcdn.com')) return null;
    const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) return null;
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > 3 * 1024 * 1024) return null;
    return await loadImage(buffer);
  } catch {
    return null;
  }
}

function rect(g, x, y, w, h, fill, stroke, shadow = 0) {
  if (shadow) { g.fillStyle = C.ink; g.fillRect(x + shadow, y + shadow, w, h); }
  g.fillStyle = fill; g.fillRect(x, y, w, h);
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = 3; g.strokeRect(x, y, w, h); }
}

function text(g, value, x, y, size, color, weight = 'normal', align = 'left') {
  g.font = `${weight} ${size}px ${F}`;
  g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
  g.fillText(String(value ?? ''), x, y);
}

function fit(g, value, max, size, weight = 'bold') {
  let s = String(value ?? '');
  g.font = `${weight} ${size}px ${F}`;
  if (g.measureText(s).width <= max) return s;
  while (s.length > 1 && g.measureText(`${s}…`).width > max) s = s.slice(0, -1);
  return `${s}…`;
}

function wrap(g, value, x, y, max, size, color, lineH, maxLines) {
  const words = String(value || '').split(/\s+/).filter(Boolean);
  let line = '';
  let n = 0;
  g.font = `normal ${size}px ${F}`;
  for (const w of words) {
    const test = `${line}${w} `;
    if (g.measureText(test).width > max && line) {
      if (++n >= maxLines) { text(g, `${line.trim()}…`, x, y, size, color); return; }
      text(g, line.trim(), x, y, size, color);
      line = `${w} `; y += lineH;
    } else line = test;
  }
  if (line.trim()) text(g, line.trim(), x, y, size, color);
}

function background(g) {
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
  const gr = g.createRadialGradient(W / 2, 0, 50, W / 2, H / 2, W * 0.7);
  gr.addColorStop(0, C.bg2); gr.addColorStop(1, C.bg);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.lineWidth = 1;
  for (let x = 0; x <= W; x += 30) {
    g.strokeStyle = (x / 30) % 5 === 0 ? C.major : C.minor;
    g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); g.stroke();
  }
  for (let y = 0; y <= H; y += 30) {
    g.strokeStyle = (y / 30) % 5 === 0 ? C.major : C.minor;
    g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke();
  }
  g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(12, 12, W - 24, H - 24);
}

function header(g, left, right) {
  text(g, 'ROBLOX', 40, 66, 44, C.text, 'bold');
  text(g, left, 42, 92, 16, C.acc, 'bold');
  text(g, right, W - 40, 66, 26, C.text, 'bold', 'right');
  text(g, 'GRAPH PAPER', W - 40, 92, 15, C.sub, 'bold', 'right');
}

function footer(g, updated) {
  const d = updated instanceof Date ? updated : new Date(updated || Date.now());
  text(g, 'SOURCE: ROBLOX  •  LUCIUS MD', 40, H - 24, 13, C.sub, 'bold');
  text(g, `UPDATED: ${d.toLocaleString('id-ID')}`, W - 40, H - 24, 13, C.sub, 'normal', 'right');
}

function chip(g, label, x, y, fill, color = C.on) {
  g.font = `bold 15px ${F}`;
  const w = g.measureText(label).width + 26;
  g.fillStyle = fill; g.fillRect(x, y, w, 28);
  text(g, label, x + 13, y + 20, 15, color, 'bold');
  return w;
}

function verifiedMark(g, x, y) {
  g.fillStyle = C.acc2; g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath();
  g.moveTo(x - 6, y); g.lineTo(x - 1, y + 5); g.lineTo(x + 7, y - 5); g.stroke();
}

function figure(g, x, y, s, color) {
  const u = s / 10;
  g.fillStyle = color; g.fillRect(x + u * 3.7, y + u * 1.2, u * 2.6, u * 2.4);
  g.fillStyle = C.ink; g.globalAlpha = 0.85;
  g.fillRect(x + u * 3, y + u * 3.8, u * 4, u * 3.2);
  g.fillRect(x + u * 1.6, y + u * 3.8, u * 1.2, u * 3.2);
  g.fillRect(x + u * 7.2, y + u * 3.8, u * 1.2, u * 3.2);
  g.fillRect(x + u * 3.1, y + u * 7.2, u * 1.8, u * 2.4);
  g.fillRect(x + u * 5.1, y + u * 7.2, u * 1.8, u * 2.4);
  g.globalAlpha = 1;
}

function avatarBox(g, x, y, s, img, color) {
  g.fillStyle = C.tile; g.fillRect(x, y, s, s);
  if (img) g.drawImage(img, x, y, s, s); else figure(g, x, y, s, color);
}

function stat(g, x, y, w, h, label, value, color = C.text) {
  g.fillStyle = C.tile; g.fillRect(x, y, w, h);
  text(g, label, x + 14, y + 24, 12, C.sub, 'bold');
  text(g, value, x + 14, y + h - 16, 26, color, 'bold');
}

/* ===================== STALK ===================== */
export async function renderRobloxCard(data) {
  const canvas = createCanvas(W, H);
  const g = canvas.getContext('2d');

  const shown = (data.items || []).slice(0, 15);
  const [avatar, ...thumbs] = await Promise.all([
    loadRemoteImage(data.avatar),
    ...shown.map(i => loadRemoteImage(i.image))
  ]);

  background(g);
  header(g, 'PROFILE ANALYZER', `@${data.username}`);

  // Kiri: profil
  rect(g, 30, 110, 380, 738, C.panel, C.ink, 8);
  avatarBox(g, 50, 130, 340, avatar, C.acc);
  const name = fit(g, data.displayName, 290, 34);
  text(g, name, 52, 520, 34, C.text, 'bold');
  g.font = `bold 34px ${F}`;
  if (data.verified) verifiedMark(g, 52 + g.measureText(name).width + 22, 508);
  text(g, `@${data.username}`, 52, 548, 19, C.sub);
  let cx = 52;
  cx += chip(g, data.banned ? 'BANNED' : 'ACTIVE', cx, 566, data.banned ? C.acc : C.acc2) + 8;
  chip(g, `ID ${data.id}`, cx, 566, C.tile, C.text);

  const joined = data.created ? new Date(data.created).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
  text(g, 'BERGABUNG', 52, 632, 12, C.sub, 'bold');
  text(g, `${joined}  •  ${data.age || ''}`, 52, 656, 18, C.text, 'bold');
  [['FRIENDS', num(data.friends)], ['FOLLOWERS', num(data.followers)], ['FOLLOWING', num(data.following)], ['GROUPS', num(data.groups)]]
    .forEach((s, i) => stat(g, 52 + (i % 2) * 174, 680 + Math.floor(i / 2) * 80, 164, 70, s[0], s[1]));

  // Tengah: item
  rect(g, 430, 110, 610, 738, C.panel, C.ink, 8);
  text(g, 'TOP ITEMS', 454, 150, 26, C.text, 'bold');
  if (shown.length) {
    text(g, `${fmtCard(data.totalItems)} item  •  ${fmtCard(data.totalLimited)} limited  •  est. ${fmtCard(data.estimatedValue)} R$`, 454, 176, 15, C.sub);
    shown.forEach((it, i) => {
      const x = 452 + (i % 5) * 114;
      const y = 198 + Math.floor(i / 5) * 214;
      g.fillStyle = C.tile; g.fillRect(x, y, 104, 200);
      text(g, `#${i + 1}`, x + 9, y + 20, 13, C.acc, 'bold');
      if (thumbs[i]) g.drawImage(thumbs[i], x + 12, y + 30, 80, 80);
      else { g.fillStyle = 'rgba(31,92,255,.2)'; g.fillRect(x + 12, y + 30, 80, 80); text(g, 'RBX', x + 52, y + 80, 18, C.sub, 'bold', 'center'); }
      const words = String(it.name).split(' ');
      text(g, fit(g, words.slice(0, 2).join(' '), 92, 13), x + 8, y + 132, 13, C.text, 'bold');
      if (words.length > 2) text(g, fit(g, words.slice(2, 4).join(' '), 92, 13), x + 8, y + 149, 13, C.text, 'bold');
      text(g, it.price ? `${compact(it.price)} R$` : 'N/A', x + 8, y + 184, 13, C.acc2, 'bold');
    });
  } else {
    wrap(g, `Inventory tidak ditampilkan. ${data.inventoryNote || 'Inventory kosong atau privat.'}`, 454, 220, 560, 18, C.sub, 26, 6);
    wrap(g, 'Profil, follower, game, dan group tetap tampil dari data publik Roblox.', 454, 400, 560, 16, C.sub, 24, 3);
  }

  // Kanan: game, group, badge, bio
  rect(g, 1060, 110, 510, 738, C.panel, C.ink, 8);
  text(g, 'GAME BUATAN', 1084, 150, 22, C.text, 'bold');
  text(g, data.totalVisits == null ? 'N/A' : `${fmtCard(data.totalVisits)} total visit`, 1546, 150, 15, C.sub, 'bold', 'right');
  if (data.games?.length) {
    data.games.slice(0, 3).forEach((x, i) => {
      const y = 168 + i * 72;
      g.fillStyle = C.tile; g.fillRect(1084, y, 462, 62);
      g.fillStyle = i % 2 ? C.acc2 : C.acc; g.globalAlpha = 0.5; g.fillRect(1092, y + 8, 46, 46); g.globalAlpha = 1;
      text(g, fit(g, x.name, 380, 18), 1150, y + 28, 18, C.text, 'bold');
      text(g, `${compact(x.visits)} visit  •  ${fmtCard(x.playing)} main`, 1150, y + 50, 14, C.sub);
    });
  } else text(g, 'Belum ada game publik.', 1084, 196, 16, C.sub);

  text(g, 'GROUP', 1084, 420, 22, C.text, 'bold');
  text(g, data.groups == null ? 'N/A' : `${data.groups} group`, 1546, 420, 15, C.sub, 'bold', 'right');
  (data.topGroups || []).slice(0, 3).forEach((x, i) => {
    const y = 438 + i * 50;
    g.fillStyle = C.tile; g.fillRect(1084, y, 462, 42);
    text(g, fit(g, x.name, 320, 16), 1100, y + 27, 16, C.text, 'bold');
    g.font = `bold 15px ${F}`;
    const rw = g.measureText(fit(g, x.role, 120, 15)).width + 26;
    chip(g, fit(g, x.role, 120, 15), 1540 - rw, y + 7, i === 0 ? C.acc : C.ink);
  });
  if (!data.topGroups?.length) text(g, 'Tidak ada group.', 1084, 466, 16, C.sub);

  text(g, 'BADGES', 1084, 630, 22, C.text, 'bold');
  text(g, data.badges == null ? 'N/A' : `${fmtCard(data.badges)}${data.badgesCapped ? '+' : ''}`, 1546, 630, 32, C.acc, 'bold', 'right');
  text(g, 'ABOUT ME', 1084, 690, 22, C.text, 'bold');
  wrap(g, data.description || 'Tidak ada bio.', 1084, 718, 460, 16, C.sub, 24, 5);

  footer(g, data.updatedAt);
  return canvas.toBuffer('image/png');
}

/* ===================== VS ===================== */
export const VS_ROWS = [
  ['Friends', 'friends'], ['Followers', 'followers'], ['Following', 'following'], ['Groups', 'groups'],
  ['Badges', 'badges'], ['Total Item', 'totalItems'], ['Limited', 'totalLimited'],
  ['Est. Value (R$)', 'estimatedValue'], ['Total Visit Game', 'totalVisits']
];

export function compareProfiles(a, b) {
  let sa = 0;
  let sb = 0;
  const rows = VS_ROWS.map(([label, key]) => {
    const va = a[key];
    const vb = b[key];
    let win = 0;
    if (va != null && vb != null) {
      if (va > vb) { win = 1; sa++; } else if (vb > va) { win = 2; sb++; }
    }
    return { label, key, va, vb, win };
  });
  return { rows, sa, sb, winner: sa > sb ? 'a' : sb > sa ? 'b' : null };
}

function vsSide(g, p, x, img, color, win) {
  rect(g, x, 110, 420, 300, C.panel, C.ink, 8);
  avatarBox(g, x + 16, 126, 150, img, color);
  const name = fit(g, p.displayName, 210, 30);
  text(g, name, x + 180, 170, 30, C.text, 'bold');
  g.font = `bold 30px ${F}`;
  if (p.verified) verifiedMark(g, x + 180 + g.measureText(name).width + 20, 159);
  text(g, `@${fit(g, p.username, 220, 17, 'normal')}`, x + 180, 198, 17, C.sub);
  chip(g, p.banned ? 'BANNED' : 'ACTIVE', x + 180, 214, p.banned ? C.acc : C.acc2);
  text(g, 'ID', x + 180, 272, 12, C.sub, 'bold'); text(g, p.id, x + 180, 292, 17, C.text, 'bold');
  const joined = p.created ? new Date(p.created).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
  text(g, 'BERGABUNG', x + 180, 322, 12, C.sub, 'bold'); text(g, joined, x + 180, 342, 17, C.text, 'bold');
  text(g, `Umur akun ${p.age || ''}`, x + 180, 368, 15, C.sub);
  if (win) { g.fillStyle = C.acc; g.fillRect(x + 16, 300, 150, 34); text(g, '★ PEMENANG', x + 91, 323, 16, C.on, 'bold', 'center'); }
}

export async function renderRobloxVs(a, b) {
  const canvas = createCanvas(W, H);
  const g = canvas.getContext('2d');
  const [imgA, imgB] = await Promise.all([loadRemoteImage(a.avatar), loadRemoteImage(b.avatar)]);
  const { rows, sa, sb, winner } = compareProfiles(a, b);

  background(g);
  header(g, 'ACCOUNT COMPARISON', 'VERSUS');
  vsSide(g, a, 30, imgA, C.acc, winner === 'a');
  vsSide(g, b, 1150, imgB, C.acc2, winner === 'b');

  rect(g, 470, 110, 660, 300, C.panel, C.ink, 8);
  text(g, 'VS', 800, 255, 110, C.acc, 'bold', 'center');
  text(g, `${sa}  —  ${sb}`, 800, 310, 38, C.text, 'bold', 'center');
  text(g, 'skor kategori menang', 800, 340, 15, C.sub, 'normal', 'center');
  const w = winner === 'a' ? a : winner === 'b' ? b : null;
  text(g, w ? fit(g, `${w.displayName} unggul di ${Math.max(sa, sb)} dari ${rows.length} kategori`, 600, 18) : 'Skor imbang', 800, 380, 18, C.text, 'bold', 'center');

  rect(g, 30, 430, 1540, 406, C.panel, C.ink, 8);
  rows.forEach((r, i) => {
    const y = 478 + i * 44;
    const max = Math.max(r.va || 0, r.vb || 0) || 1;
    if (i % 2 === 0) { g.fillStyle = C.tile; g.globalAlpha = 0.55; g.fillRect(44, y - 26, 1512, 44); g.globalAlpha = 1; }
    text(g, r.label.toUpperCase(), 800, y + 2, 14, C.sub, 'bold', 'center');
    const wa = Math.max(6, 560 * (r.va || 0) / max);
    const wb = Math.max(6, 560 * (r.vb || 0) / max);
    g.fillStyle = r.win === 1 ? C.acc : C.ink; g.fillRect(730 - wa, y + 12, wa, 8);
    g.fillStyle = r.win === 2 ? C.acc2 : C.ink; g.fillRect(870, y + 12, wb, 8);
    text(g, num(r.va), 60, y + 8, 22, r.win === 1 ? C.acc : C.text, 'bold');
    text(g, num(r.vb), 1540, y + 8, 22, r.win === 2 ? C.acc2 : C.text, 'bold', 'right');
  });

  footer(g, new Date());
  return canvas.toBuffer('image/png');
}

// ─── command ───
export default {
  name: 'stalkrb',

  alias: [
    'robloxstalk',
    'rbstalk',
    'stalkroblox',
    'rbvs',
    'robloxvs'
  ],

  sec: 'Game',
  slow: true,
  cooldown: 15,

  desc: 'Roblox: foto avatar + info profil, atau bandingkan 2 akun dengan vs',
  usage: '<username / user ID>  atau  <akun1> vs <akun2>',

  run: safe(async (ctx) => {
    let input = String(ctx.text || '').trim();

    const toId = value => {
      const m = String(value).match(/roblox\.com\/users\/(\d+)(?:\/profile)?/i);
      return (m ? m[1] : String(value)).trim();
    };

    // Mode bandingkan: "akun1 vs akun2" (atau pakai alias .rbvs akun1 akun2)
    let pair = input.split(/\s+(?:vs|v\.s\.?|x)\s+|\s*\|\s*/i).map(toId).filter(Boolean);
    if (pair.length < 2 && /^(rbvs|robloxvs)$/i.test(String(ctx.command || ctx.cmd || ''))) {
      pair = input.split(/\s+/).map(toId).filter(Boolean);
    }
    const isVs = pair.length === 2;

    if (!isVs) {
      input = toId(input);
    }

    if (!input) {
      return ctx.reply(card('ROBLOX STALK', [
        'Masukkan username atau User ID Roblox.',
        '',
        row('Contoh', `${mainPrefix()}stalkrb Builderman`),
        row('Contoh', `${mainPrefix()}stalkrb 156`),
        row('Bandingkan 2 akun', `${mainPrefix()}stalkrb akun1 vs akun2`),
      ]));
    }

    const okName = v => /^[a-zA-Z0-9_.-]{1,50}$/.test(v);

    if (isVs) {
      if (!pair.every(okName)) {
        throw new FriendlyError('Username atau User ID Roblox tidak valid.');
      }
      if (pair[0].toLowerCase() === pair[1].toLowerCase()) {
        throw new FriendlyError('Pilih dua akun yang berbeda untuk dibandingkan.');
      }

      const [a, b] = await Promise.all(pair.map(x => getRobloxProfile(x)));
      const image = await renderRobloxVs(a, b);
      const { rows, sa, sb, winner } = compareProfiles(a, b);
      const n = v => (v == null ? 'N/A' : new Intl.NumberFormat('id-ID').format(v));
      const win = winner === 'a' ? a : winner === 'b' ? b : null;

      const caption = card('ROBLOX VS', [
        row('Akun 1', `${a.displayName} (@${a.username})`),
        row('Akun 2', `${b.displayName} (@${b.username})`),
        '',
        ...rows.map(r => row(r.label, `${n(r.va)} ${r.win === 1 ? '>' : r.win === 2 ? '<' : '='} ${n(r.vb)}`)),
        '',
        row('Skor', `${sa} - ${sb}`),
        row('Pemenang', win ? win.displayName : 'Imbang'),
        '',
        a.items.length && b.items.length ? '> Item & nilai dibandingkan dari inventory.' : '> Item/nilai N/A bila inventory privat atau API Key belum dipasang.'
      ]);

      await ctx.sendImage(image, caption);
      return;
    }

    if (!okName(input)) {
      throw new FriendlyError(
        'Username atau User ID Roblox tidak valid.'
      );
    }

    try {
      // Mode biasa: foto avatar + info publik sebanyak mungkin (tanpa API key, tanpa inventory)
      const d = await getRobloxLite(input);
      const n = v => (v == null ? 'N/A' : new Intl.NumberFormat('id-ID').format(v));
      const date = d.created ? new Date(d.created).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'N/A';
      const list = (arr, max) => arr.slice(0, max).join(', ') + (arr.length > max ? `, +${arr.length - max} lagi` : '');

      const caption = card('ROBLOX STALK', [
        row('Username', `@${d.username}${d.verified ? ' ✔️' : ''}`),
        row('Display Name', d.displayName),
        row('User ID', d.id),
        row('Status', d.banned ? 'Banned' : 'Active'),
        row('Bergabung', `${date} (${d.age})`),
        '',
        row('Friends', n(d.friends)),
        row('Followers', n(d.followers)),
        row('Following', n(d.following)),
        row('Groups', n(d.groups)),
        row('Badges', d.badges == null ? 'N/A' : `${n(d.badges)}${d.badgesCapped ? '+' : ''}`),
        ...(d.worn?.type ? [row('Tipe Avatar', d.worn.type)] : []),
        ...(d.pastNames.length ? [row('Nama Lama', d.pastNames.join(', '))] : []),
        '',
        `> ${d.profileUrl}`
      ]);

      if (d.photo) await ctx.sendImage(d.photo, caption);
      else await ctx.reply(caption);

      // Keterangan tambahan (caption foto dibatasi, jadi sisanya dikirim sebagai teks)
      const more = [];
      if (d.description) more.push(row('Bio', d.description.slice(0, 500)));
      if (d.topGroups.length) more.push(row('Group Teratas', d.topGroups.map(g => `${g.name} (${g.role})`).join(', ')));
      if (d.worn?.items?.length) more.push(row(`Dipakai (${d.worn.items.length})`, list(d.worn.items.map(i => i.name), 12)));
      if (d.worn?.emotes) more.push(row('Emote Terpasang', n(d.worn.emotes)));
      if (d.robloxBadges.length) more.push(row('Badge Roblox', d.robloxBadges.join(', ')));
      if (d.gameCount) {
        more.push(row('Game Buatan', `${n(d.gameCount)} game, total kunjungan ${n(d.totalVisits)}`));
        more.push(...d.games.map(g => row('  •', `${g.name} (${n(g.visits)} visit${g.playing ? `, ${n(g.playing)} main` : ''})`)));
      }
      if (d.favorites.length) more.push(row('Game Favorit', list(d.favorites, 5)));
      more.push(row('Inventory', d.inventoryPublic == null ? 'N/A' : d.inventoryPublic ? 'Publik' : 'Privat'));
      await ctx.reply(card('DETAIL TAMBAHAN', more));

    } catch (error) {
      if (error instanceof FriendlyError) {
        throw error;
      }

      console.error(
        '[LUCIUS ROBLOX STALKER]',
        error?.stack || error
      );

      throw new FriendlyError(
        error?.message || 'Gagal mengambil data Roblox.'
      );
    }
  })
};
