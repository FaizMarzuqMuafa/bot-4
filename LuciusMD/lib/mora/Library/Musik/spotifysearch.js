/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Musik/spotifysearch.js — cari lagu Spotify TANPA API key (hanya mencari metadata / link, bukan mengunduh).
// Logika token anonim web-player + pencarian diport dari repo SreerajSK990/spotify-api (lisensi MIT), dijadikan satu file tanpa server terpisah.
// Alur: token anonim (TOTP) -> GraphQL Pathfinder searchDesktop -> cadangan REST /v1/search.
import crypto from 'node:crypto';

const WEB_API = 'https://api.spotify.com/v1';
const INTERNAL_API = 'https://api-partner.spotify.com/pathfinder/v2/query';
const SECRETS_URL = 'https://raw.githubusercontent.com/xyloflake/spot-secrets-go/refs/heads/main/secrets/secretDict.json';
const SEARCH_HASH = 'fcad5a3e0d5af727fb76966f06971c19cfa2275e6ff7671196753e008611873c';
const REFRESH_MARGIN = 5 * 60_000;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36';
const ENCODED = [
  { version: '61', encoded: ',7/*F("rLJ2oxaKL^f+E1xvP@N' },
  { version: '60', encoded: 'OmE{ZA.J^":0FG\\Uz?[@WW' },
  { version: '59', encoded: '{iOFn;4}<1PFYKPV?5{%u14]M>/V0hDH' },
];

/** hanya untuk tes */
export const hooks = { fetch: (...a) => fetch(...a) };

let token = null, latest = null, latestAt = 0;

async function jget(url, { method = 'GET', headers = {}, body } = {}) {
  const r = await hooks.fetch(url, { method, headers: { accept: 'application/json', 'user-agent': UA, ...headers }, body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)), signal: AbortSignal.timeout(15_000) });
  const txt = await r.text(); let j = null;
  try { j = JSON.parse(txt); } catch { /* bukan JSON */ }
  if (!r.ok) throw Object.assign(new Error(j?.error?.message || (typeof j?.error === 'string' ? j.error : '') || `HTTP ${r.status}`), { status: r.status });
  if (j === null) throw new Error('balasan bukan JSON');
  return j;
}

const decodeStr = (s) => { let j = ''; for (let i = 0; i < s.length; i++) j += s.charCodeAt(i) ^ ((i % 33) + 9); return Buffer.from(j, 'utf8').toString('hex'); };
const decodeArr = (a) => { let j = ''; for (let i = 0; i < a.length; i++) j += Number(a[i]) ^ ((i % 33) + 9); return Buffer.from(j, 'utf8').toString('hex'); };

function totp(secretHex, now = Date.now()) {
  const counter = Math.floor(Math.floor(now / 1000) / 30);
  const buf = Buffer.alloc(8); buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0); buf.writeUInt32BE(counter >>> 0, 4);
  const h = crypto.createHmac('sha1', Buffer.from(secretHex, 'hex')).update(buf).digest();
  const o = h[h.length - 1] & 0x0f;
  const bin = ((h[o] & 0x7f) << 24) | ((h[o + 1] & 0xff) << 16) | ((h[o + 2] & 0xff) << 8) | (h[o + 3] & 0xff);
  return String(bin % 1_000_000).padStart(6, '0');
}

async function candidates() {
  const list = ENCODED.map((s) => ({ version: s.version, hex: decodeStr(s.encoded) }));
  try {
    if (!latest || Date.now() - latestAt > 3_600_000) {
      const dict = await jget(SECRETS_URL);
      const v = Object.keys(dict || {}).map(Number).filter(Number.isInteger).sort((a, b) => b - a).find((n) => Array.isArray(dict[String(n)]));
      if (v !== undefined) { latest = { version: String(v), hex: decodeArr(dict[String(v)]) }; latestAt = Date.now(); }
    }
    if (latest) list.unshift(latest);
  } catch { /* pakai rahasia bawaan */ }
  return list;
}

async function getToken(force = false) {
  if (!force && token && token.exp - REFRESH_MARGIN > Date.now()) return token.value;
  let last = null;
  for (const c of await candidates()) {
    try {
      const code = totp(c.hex);
      const t = await jget(`https://open.spotify.com/api/token?reason=init&productType=web-player&totp=${code}&totpServer=${code}&totpVer=${c.version}`,
        { headers: { origin: 'https://open.spotify.com/', referer: 'https://open.spotify.com/' } });
      if (!t.accessToken) throw new Error('token kosong');
      token = { value: t.accessToken, exp: Number(t.accessTokenExpirationTimestampMs) || Date.now() + 3_000_000 };
      return token.value;
    } catch (e) { last = e; }
  }
  throw new Error(`token anonim Spotify gagal${last ? `: ${last.message}` : ''}`);
}

async function withToken(fn) {
  try { return await fn(await getToken()); } catch (e) {
    if (e.status === 401 || e.status === 403) return fn(await getToken(true));
    throw e;
  }
}

const mmss = (ms) => { const s = Math.round(Number(ms || 0) / 1000); return s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : ''; };
const trackUrl = (id) => `https://open.spotify.com/track/${id}`;

function fromInternal(t) {
  if (!t?.uri || String(t.uri).startsWith('spotify:local:')) return null;
  const id = t.uri.split(':').pop(); if (!id) return null;
  const artists = t.artists?.items?.map((a) => a?.profile?.name || a?.name).filter(Boolean).join(', ')
    || t.firstArtist?.items?.[0]?.profile?.name || '';
  return {
    id, url: trackUrl(id), title: t.name || 'Tanpa judul', artist: artists,
    album: t.albumOfTrack?.name || t.album?.name || '',
    duration: mmss(t.duration?.totalMilliseconds || t.trackDuration?.totalMilliseconds), ms: Number(t.duration?.totalMilliseconds || t.trackDuration?.totalMilliseconds || 0),
    image: t.albumOfTrack?.coverArt?.sources?.[0]?.url || t.album?.images?.[0]?.url || '',
  };
}
function fromRest(t) {
  if (!t?.id) return null;
  return {
    id: t.id, url: trackUrl(t.id), title: t.name || 'Tanpa judul', artist: (t.artists || []).map((a) => a.name).join(', '),
    album: t.album?.name || '', duration: mmss(t.duration_ms), ms: Number(t.duration_ms || 0), image: t.album?.images?.[0]?.url || '',
  };
}

async function viaInternal(query) {
  const data = await withToken(async (tk) => {
    const r = await jget(INTERNAL_API, {
      method: 'POST',
      body: { variables: { searchTerm: query, offset: 0, limit: 10, numberOfTopResults: 5, includeAudiobooks: false, includeArtistHasConcertsField: false, includePreReleases: false },
        operationName: 'searchDesktop', extensions: { persistedQuery: { version: 1, sha256Hash: SEARCH_HASH } } },
      headers: { authorization: `Bearer ${tk}`, 'accept-language': 'en', 'app-platform': 'WebPlayer', 'content-type': 'application/json; charset=utf-8',
        origin: 'https://open.spotify.com/', referer: 'https://open.spotify.com/', 'spotify-app-version': '1.2.87.221.ge160d899' },
    });
    if (Array.isArray(r.errors) && r.errors.length) throw new Error(`Pathfinder: ${JSON.stringify(r.errors).slice(0, 120)}`);
    return r.data;
  });
  return (data?.searchV2?.tracksV2?.items || []).map((i) => fromInternal(i.item?.data)).filter(Boolean);
}

async function viaRest(query) {
  const r = await withToken((tk) => jget(`${WEB_API}/search?${new URLSearchParams({ q: query, type: 'track', limit: '10' })}`, { headers: { authorization: `Bearer ${tk}` } }));
  return (r.tracks?.items || []).map(fromRest).filter(Boolean);
}

/** Cari lagu -> sampai 10 { id, url, title, artist, album, duration, image }. Lempar Error bila kedua jalur gagal. */
export async function searchTracks(query) {
  const q = String(query || '').trim();
  if (!q) return [];
  let err = null;
  for (const run of [viaInternal, viaRest]) {
    try { const out = (await run(q)).slice(0, 10); if (out.length) return out; } catch (e) { err = e; console.log('[SPOTIFYSEARCH]', e.message); }
  }
  if (err) throw err;
  return [];
}

/* ---------- link Spotify: track / playlist / album ---------- */
/** 'https://open.spotify.com/(intl-id/)playlist/ID?si=..' atau 'spotify:album:ID' -> { type, id } (atau null) */
export function parseSpotifyUrl(input) {
  const t = String(input || '').trim();
  const m = t.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|playlist|album)\/([A-Za-z0-9]{10,30})/i) || t.match(/^spotify:(track|playlist|album):([A-Za-z0-9]{10,30})$/i);
  return m ? { type: m[1].toLowerCase(), id: m[2] } : null;
}

/** Link pendek spotify.link / spotify.app.link -> alamat open.spotify.com (ikuti redirect) */
export async function resolveShortLink(url) {
  const r = await hooks.fetch(url, { redirect: 'follow', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(15_000) });
  return r.url || url;
}

const clean = (s) => String(s || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();

/** Metadata satu lagu { id, url, title, artist, album, duration, ms, image } dari ID (token anonim; cadangan: halaman embed) */
export async function getTrack(id) {
  try {
    const r = await withToken((tk) => jget(`${WEB_API}/tracks/${id}`, { headers: { authorization: `Bearer ${tk}` } }));
    const t = fromRest(r); if (t) return t;
  } catch (e) { console.log('[SPOTIFYSEARCH] getTrack REST:', e.message); }
  const e = await embedEntity('track', id);
  return fromEmbedTrack({ uri: `spotify:track:${id}`, title: e.title || e.name, subtitle: e.subtitle || (e.artists || []).map((a) => a.name).join(', '), duration: e.duration }, e);
}

async function embedEntity(type, id) {
  const r = await hooks.fetch(`https://open.spotify.com/embed/${type}/${id}`, { headers: { 'user-agent': UA, 'accept-language': 'en' }, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`embed HTTP ${r.status}`);
  return entityFromHtml(await r.text());
}
export function entityFromHtml(html) {
  const raw = String(html).match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  if (!raw) throw new Error('data embed Spotify tidak ditemukan');
  const e = JSON.parse(raw)?.props?.pageProps?.state?.data?.entity;
  if (!e) throw new Error('struktur embed Spotify berubah');
  return e;
}
function fromEmbedTrack(x, parent = {}) {
  const id = String(x?.uri || '').split(':').pop();
  if (!id || !String(x.uri).startsWith('spotify:track:')) return null;
  const ms = Number(x.duration || 0);
  const image = parent.coverArt?.sources?.[0]?.url || parent.visualIdentity?.image?.[0]?.url || '';
  return { id, url: trackUrl(id), title: clean(x.title || x.name) || 'Tanpa judul', artist: clean(x.subtitle), album: '', duration: mmss(ms), ms, image };
}

const MAX_TRACKS = 100;
/** Playlist / album -> { type, id, title, owner, image, tracks:[...] } (maks 100 lagu). REST token anonim dulu, gagal -> halaman embed (maks ~50 lagu). */
export async function getCollection(type, id) {
  try {
    const out = []; let title = '', owner = '', image = '';
    if (type === 'playlist') {
      const fields = 'name,owner(display_name),images,tracks(next,items(track(id,name,duration_ms,artists(name),album(name,images))))';
      let r = await withToken((tk) => jget(`${WEB_API}/playlists/${id}?${new URLSearchParams({ fields, market: 'from_token' })}`, { headers: { authorization: `Bearer ${tk}` } }));
      title = r.name || ''; owner = r.owner?.display_name || ''; image = r.images?.[0]?.url || '';
      let page = r.tracks;
      while (page && out.length < MAX_TRACKS) {
        for (const it of page.items || []) { const t = fromRest(it?.track); if (t) out.push(t); }
        if (!page.next) break;
        page = await withToken((tk) => jget(page.next, { headers: { authorization: `Bearer ${tk}` } }));
      }
    } else {
      const r = await withToken((tk) => jget(`${WEB_API}/albums/${id}?market=from_token`, { headers: { authorization: `Bearer ${tk}` } }));
      title = r.name || ''; owner = (r.artists || []).map((a) => a.name).join(', '); image = r.images?.[0]?.url || '';
      for (const t of (r.tracks?.items || []).slice(0, MAX_TRACKS)) { const x = fromRest({ ...t, album: { name: title, images: r.images } }); if (x) out.push(x); }
    }
    if (out.length) return { type, id, title, owner, image, tracks: out.slice(0, MAX_TRACKS) };
  } catch (e) { console.log('[SPOTIFYSEARCH] koleksi REST gagal, pakai embed:', e.message); }
  const e = await embedEntity(type, id);
  const tracks = (e.trackList || []).map((x) => fromEmbedTrack(x, e)).filter(Boolean).slice(0, MAX_TRACKS);
  if (!tracks.length) throw new Error('daftar lagu kosong (playlist privat / tidak ada)');
  return { type, id, title: clean(e.name || e.title), owner: clean(e.subtitle || (e.authors || []).map((a) => a.name).join(', ')), image: e.coverArt?.sources?.[0]?.url || e.visualIdentity?.image?.[0]?.url || '', tracks };
}
