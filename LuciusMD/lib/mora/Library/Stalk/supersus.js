/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Stalk/supersus.js — klien endpoint publik Super Sus (com.je.supersus), zero dependency, tanpa akun / token.
// Dipakai Plugins/Stalk/stalksus.js. Pencarian hanya lewat Space ID (6-12 digit, boleh berupa URL yang memuat Space ID).
const PAY_BASE = 'https://pay.supersus.io';
const SITE_BASE = 'https://www.supersus.io';
const WEBPAY_BASE = 'https://webpay-api.supersus.io';
const WEBPAY_SITE = 'https://webpay.supersus.io';
const IMAGE_BASE = 'https://sg-image.supersus.io';
const SITE = 'supersus';
const DEFAULT_LANGUAGE = 'en';

export const LANGUAGES = ['en', 'id', 'th', 'hi', 'es', 'pt', 'ru'];
export const BASICDATA_FLAGS = ['index_download_links', 'index_videos', 'AppleStore', 'GooglePlay', 'privacy', 'service', 'deletion'];
const TIMEOUT_MS = 15000;
const RETRIES = 2;

export class SupersusError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = 'SupersusError';
    this.code = options.code ?? null;
    this.status = options.status ?? null;
    this.url = options.url ?? null;
    this.body = options.body ?? null;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function origins(url) {
  if (url.startsWith(WEBPAY_BASE)) return { origin: WEBPAY_SITE, referer: `${WEBPAY_SITE}/` };
  if (url.startsWith(PAY_BASE)) return { origin: PAY_BASE, referer: `${PAY_BASE}/` };
  return { origin: SITE_BASE, referer: `${SITE_BASE}/en/` };
}

async function request(url, { method = 'GET', headers = {}, body, retries = RETRIES } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        method,
        headers: {
          accept: 'application/json',
          'accept-language': 'en-US,en;q=0.9,id;q=0.8',
          'cache-control': 'no-cache',
          ...origins(url),
          'user-agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36',
          OsType: 'android',
          ...headers,
        },
        body,
        signal: controller.signal,
      });
      const text = await response.text();
      let json;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {
        throw new SupersusError('Respons bukan JSON', {
          code: 'INVALID_RESPONSE',
          status: response.status,
          url,
          body: text.slice(0, 300),
        });
      }
      if (!response.ok) {
        throw new SupersusError(`HTTP ${response.status}`, {
          code: 'HTTP_ERROR',
          status: response.status,
          url,
          body: json,
        });
      }
      return json;
    } catch (error) {
      lastError = error;
      if (error instanceof SupersusError && error.code !== 'HTTP_ERROR') throw error;
      if (attempt === retries) break;
      await sleep(400 * (attempt + 1));
    } finally {
      clearTimeout(timer);
    }
  }
  if (lastError instanceof SupersusError) throw lastError;
  throw new SupersusError(lastError?.message ?? 'Permintaan gagal', {
    code: 'NETWORK_ERROR',
    url,
    body: lastError?.cause ?? null,
  });
}

export function normalizeSpaceId(input) {
  if (typeof input === 'number' && Number.isFinite(input)) input = String(Math.trunc(input));
  if (typeof input !== 'string') {
    throw new SupersusError('Space ID harus berupa angka atau string', { code: 'INVALID_INPUT' });
  }
  const text = input.trim();
  if (!text) throw new SupersusError('Space ID kosong', { code: 'INVALID_INPUT' });
  const fromQuery = text.match(/[?&](?:spaceId|spaceid|id|uid)=(\d{6,12})/i);
  if (fromQuery) return fromQuery[1];
  const fromPath = text.match(/\/role\/detail\/(\d{6,12})/);
  if (fromPath) return fromPath[1];
  if (/^\d+$/.test(text)) {
    if (text.length >= 6 && text.length <= 12) return text;
    throw new SupersusError('Space ID tidak valid, harus 6 sampai 12 digit', { code: 'INVALID_INPUT' });
  }
  const any = text.match(/(\d{6,12})/);
  if (any) return any[1];
  throw new SupersusError('Space ID tidak valid, harus 6 sampai 12 digit', { code: 'INVALID_INPUT' });
}

function unwrap(payload, url) {
  if (!payload || typeof payload !== 'object') {
    throw new SupersusError('Respons kosong', { code: 'EMPTY_RESPONSE', url });
  }
  const code = payload.code;
  const ok = code === 0 || code === '0';
  if (!ok) {
    throw new SupersusError(payload.msg || payload.message || 'Permintaan ditolak', {
      code,
      url,
      body: payload,
    });
  }
  return payload.data;
}

function normalizePlayer(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    spaceId: Number(raw.spaceId ?? raw.id ?? 0),
    name: raw.name ?? '',
    account: raw.account ?? raw.name ?? '',
    userId: raw.userId != null ? Number(raw.userId) : null,
    sex: raw.sex ?? null,
    trophies: raw.cupNum != null ? Number(raw.cupNum) : null,
    bindType: raw.bindType ?? null,
    headId: raw.headId ?? null,
    headFile: raw.headUrl ?? '',
    avatar: raw.headUrl ? `${IMAGE_BASE}/${raw.headUrl}` : null,
    deviceHash: raw.device ?? '',
    raw,
  };
}

export function avatar(headFile) {
  if (!headFile || typeof headFile !== 'string') return null;
  const file = headFile.trim();
  if (!file) return null;
  return /^https?:\/\//i.test(file) ? file : `${IMAGE_BASE}/${file.replace(/^\/+/, '')}`;
}

export async function profile(spaceId, { group = 0 } = {}) {
  const id = normalizeSpaceId(spaceId);
  const url = `${PAY_BASE}/api/role/detail/${id}?group=${encodeURIComponent(group)}`;
  const payload = await request(url);
  if (payload.code === 1002) {
    throw new SupersusError(`Pemain dengan Space ID ${id} tidak ditemukan`, {
      code: 'PLAYER_NOT_FOUND',
      url,
      body: payload,
    });
  }
  if (payload.code === 1001) {
    throw new SupersusError('Format Space ID tidak valid', {
      code: 'INVALID_SPACE_ID',
      url,
      body: payload,
    });
  }
  return normalizePlayer(unwrap(payload, url));
}

export async function searchPlayer(spaceId, options = {}) {
  try {
    return await profile(spaceId, options);
  } catch (error) {
    if (error instanceof SupersusError && error.code === 'PLAYER_NOT_FOUND') return null;
    throw error;
  }
}

export async function lookup(spaceId, options = {}) {
  try {
    const player = await profile(spaceId, options);
    return { found: true, player };
  } catch (error) {
    if (error instanceof SupersusError && error.code === 'PLAYER_NOT_FOUND') {
      return { found: false, code: 1002, message: error.message };
    }
    throw error;
  }
}

export async function exists(spaceId, options = {}) {
  const result = await lookup(spaceId, options);
  return result.found;
}

function normalizeWebPlayer(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    spaceId: Number(raw.spaceId ?? raw.id ?? 0),
    name: raw.name ?? '',
    account: raw.account ?? '',
    userId: raw.playerId != null ? Number(raw.playerId) : null,
    webPayDisabled: Boolean(raw.webPayDisable),
    adult: Boolean(raw.isAdult),
    banned: Boolean(raw.isBan),
    blacklisted: Boolean(raw.isBlack),
    whitelisted: Boolean(raw.isInWhite),
    buyLimits: (raw.buyRecords ?? []).map((row) => ({
      buyId: row.buyId ?? null,
      current: row.buyCurrent ?? null,
      muxId: row.muxId ?? null,
      max: row.numMax ?? null,
      daily: row.dailyNum ?? null,
      dailyMax: row.dailyNumMax ?? null,
      blocked: Boolean(row.isNotBuy),
      muxMaxed: Boolean(row.isMuxMax),
      raw: row,
    })),
    raw,
  };
}

export async function player(spaceId, { regionId = 0, languageId = 10 } = {}) {
  const id = normalizeSpaceId(spaceId);
  const url = `${WEBPAY_BASE}/api/player/${id}`;
  const payload = await request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ buyId: [], regionId: Number(regionId) || 0, languageId: Number(languageId) || 10 }),
  });
  if (payload.code === 5002) {
    throw new SupersusError(`Pemain dengan Space ID ${id} tidak ditemukan`, {
      code: 'PLAYER_NOT_FOUND',
      url,
      body: payload,
    });
  }
  return normalizeWebPlayer(unwrap(payload, url));
}

export const webPlayer = player;

export async function stalk(spaceId, options = {}) {
  const [base, deep] = await Promise.all([
    profile(spaceId, options),
    player(spaceId).catch((error) => {
      if (error instanceof SupersusError && error.code === 'PLAYER_NOT_FOUND') return null;
      throw error;
    }),
  ]);
  return {
    ...base,
    ban: deep ? deep.banned : null,
    blacklist: deep ? deep.blacklisted : null,
    adult: deep ? deep.adult : null,
    whitelist: deep ? deep.whitelisted : null,
    webPayDisabled: deep ? deep.webPayDisabled : null,
    buyLimits: deep ? deep.buyLimits : [],
    checkedAt: new Date().toISOString(),
  };
}

function normalizeArticle(item) {
  if (!item || typeof item !== 'object') return null;
  let catalogue = item.catalogue;
  if (typeof catalogue === 'string') {
    try {
      catalogue = JSON.parse(catalogue.replace(/'/g, '"'));
    } catch {
      catalogue = { name: catalogue, simp: catalogue };
    }
  }
  return {
    id: Number(item.id),
    title: item.title ?? '',
    type: item.type ?? '',
    catalogue: catalogue ?? null,
    content: item.content ?? '',
    publishDate: item.publishdate ?? '',
    hot: item.ishot === '1',
    isNew: item.isnew === '1',
    image: item.img ?? '',
    url: item.defaulturl ?? '',
    hashUrl: item.hashurl ?? '',
    raw: item,
  };
}

export async function news({ page = 1, language = DEFAULT_LANGUAGE, type = null } = {}) {
  const filter = type ? `&type=${encodeURIComponent(type)}` : '';
  const url = `${SITE_BASE}/api/news/list?site=${SITE}&language=${encodeURIComponent(language)}&page=${encodeURIComponent(page)}${filter}`;
  const data = unwrap(await request(url), url);
  return {
    total: Number(data.total ?? 0),
    page: Number(data.current_page ?? page),
    lastPage: Number(data.last_page ?? 1),
    items: (data.list ?? []).map(normalizeArticle).filter(Boolean),
  };
}

export async function events({ page = 1, language = DEFAULT_LANGUAGE } = {}) {
  return news({ page, language, type: 'event' });
}

export async function allNews({ type = null, maxPages = 20, language = DEFAULT_LANGUAGE } = {}) {
  const first = await news({ page: 1, language, type });
  const pages = Math.min(first.lastPage, maxPages);
  const items = [...first.items];
  for (let page = 2; page <= pages; page += 1) {
    const next = await news({ page, language, type });
    items.push(...next.items);
    await sleep(150);
  }
  return { total: first.total, pages, items };
}

export async function allEvents(options = {}) {
  return allNews({ ...options, type: 'event' });
}

export async function newsDetail(htmlfile, { language = DEFAULT_LANGUAGE } = {}) {
  if (!htmlfile || typeof htmlfile !== 'string') {
    throw new SupersusError('htmlfile artikel wajib diisi', { code: 'INVALID_INPUT' });
  }
  const file = htmlfile.trim();
  const attempts = [...new Set([language, DEFAULT_LANGUAGE, null])];
  let last;
  for (const lang of attempts) {
    const params = `site=${SITE}&htmlfile=${encodeURIComponent(file)}${lang ? `&language=${encodeURIComponent(lang)}` : ''}`;
    const url = `${SITE_BASE}/api/news/info?${params}`;
    const payload = await request(url);
    if (payload?.code === 0 || payload?.code === '0') return normalizeArticle(unwrap(payload, url));
    last = { url, payload };
  }
  throw new SupersusError('Artikel tidak ditemukan untuk bahasa yang diminta', {
    code: 'ARTICLE_NOT_FOUND',
    url: last?.url ?? null,
    body: last?.payload ?? null,
  });
}

export const eventDetail = newsDetail;

export async function videos({ language = DEFAULT_LANGUAGE } = {}) {
  const url = `${SITE_BASE}/api/video/list?site=${SITE}&language=${encodeURIComponent(language)}`;
  const data = unwrap(await request(url), url);
  return (data.list ?? []).map((item) => ({
    id: Number(item.id),
    title: item.title ?? '',
    image: item.img ?? '',
    video: item.video ?? item.url ?? '',
    raw: item,
  }));
}

export async function siteInfo({ language = DEFAULT_LANGUAGE } = {}) {
  const url = `${SITE_BASE}/api/site/info?site=${SITE}&language=${encodeURIComponent(language)}`;
  return unwrap(await request(url), url);
}

export async function basicData(flag = '1', { language = DEFAULT_LANGUAGE } = {}) {
  const url = `${SITE_BASE}/api/basicdata/list?site=${SITE}&language=${encodeURIComponent(language)}&flag=${encodeURIComponent(flag)}`;
  return unwrap(await request(url), url);
}

export async function pictures({ page = 1, perPage = 1000 } = {}) {
  const url = `${SITE_BASE}/api/picture/list?site=${SITE}&page=${encodeURIComponent(page)}&per_page=${encodeURIComponent(perPage)}`;
  const data = unwrap(await request(url), url);
  return {
    total: Number(data.total ?? 0),
    page: Number(data.current_page ?? page),
    lastPage: Number(data.last_page ?? 1),
    items: (data.list ?? []).map((item) => ({
      id: Number(item.id),
      title: item.title ?? '',
      type: item.type ?? '',
      image: item.img ?? '',
      images: item.linkoptions ?? [],
      raw: item,
    })),
  };
}

export async function roles({ page = 1, perPage = 1000, typeId = null } = {}) {
  const filter = typeId != null ? `&type_id=${encodeURIComponent(typeId)}` : '';
  const url = `${SITE_BASE}/act/roles/index.php?action=list&page=${encodeURIComponent(page)}&per_page=${encodeURIComponent(perPage)}${filter}`;
  const data = unwrap(await request(url), url);
  return {
    items: (data.list ?? []).map((item) => ({
      id: Number(item.id),
      typeId: Number(item.role_type_id),
      name: item.role_name ?? '',
      intro: item.role_intro ?? '',
      description: item.role_description ?? '',
      icon: item.role_icon ?? '',
      thumb: item.role_thumb ?? '',
      raw: item,
    })),
    pageInfo: data.page_info ?? null,
  };
}

export async function versionNotices({ language = DEFAULT_LANGUAGE } = {}) {
  const url = `${SITE_BASE}/act/version_notices/index.php?language=${encodeURIComponent(language)}`;
  const payload = await request(url);
  if (payload?.code !== 0 && payload?.code !== '0') {
    throw new SupersusError(payload?.msg || 'Permintaan ditolak', { code: payload?.code ?? null, url, body: payload });
  }
  const { code, msg, ...rest } = payload;
  return rest;
}

export default {
  SupersusError,
  LANGUAGES,
  BASICDATA_FLAGS,
  normalizeSpaceId,
  avatar,
  profile,
  player,
  webPlayer,
  searchPlayer,
  lookup,
  exists,
  stalk,
  news,
  events,
  allNews,
  allEvents,
  newsDetail,
  eventDetail,
  videos,
  siteInfo,
  basicData,
  pictures,
  roles,
  versionNotices,
};
