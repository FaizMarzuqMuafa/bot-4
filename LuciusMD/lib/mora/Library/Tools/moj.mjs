import http2 from 'node:http2';
import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';

export const BASE_URL = 'https://moj-apis.sharechat.com';
export const DEFAULT_LANG = 'Hindi';
export const APP_VERSION = '264002';

const TENANT = 'moj';
const USER_AGENT = 'MojPWA/2026.40.2';
const SIGNUP_APP_VERSION = '2026.40.2';
const MIN_REQUEST_INTERVAL_MS = 400;
const RATE_LIMIT_RETRY_MS = 2500;
const TLS_OPTIONS = {
  ciphers: 'TLS_AES_128_GCM_SHA256:TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256:ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305:ECDHE-RSA-AES128-SHA:ECDHE-RSA-AES256-SHA:AES128-GCM-SHA256:AES256-GCM-SHA384:AES128-SHA:AES256-SHA',
  sigalgs: 'ecdsa_secp256r1_sha256:rsa_pss_rsae_sha256:rsa_pkcs1_sha256:ecdsa_secp384r1_sha384:rsa_pss_rsae_sha384:rsa_pkcs1_sha384:ecdsa_secp521r1_sha512:rsa_pss_rsae_sha512:rsa_pkcs1_sha512',
  ecdhCurve: 'X25519:P-256:P-384',
  minVersion: 'TLSv1.2',
  maxVersion: 'TLSv1.3'
};

let session = null;
let sessionPromise = null;
let requestChain = Promise.resolve();
let lastRequestAt = 0;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function throttle(task) {
  const run = requestChain.then(async () => {
    const wait = MIN_REQUEST_INTERVAL_MS - (Date.now() - lastRequestAt);
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();
    return task();
  });
  requestChain = run.catch(() => {});
  return run;
}

function buildQuery(params) {
  const search = new URLSearchParams();
  for (const key of Object.keys(params)) {
    const value = params[key];
    if (value === undefined || value === null || value === '') continue;
    search.append(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

function rawH2({ path, method = 'GET', headers = {}, body }) {
  return new Promise((resolve, reject) => {
    const client = http2.connect(BASE_URL, TLS_OPTIONS);
    let settled = false;
    const fail = (error) => {
      if (settled) return;
      settled = true;
      client.close();
      reject(error);
    };
    client.on('error', fail);
    const requestHeaders = {
      ':method': method,
      ':path': path,
      'user-agent': USER_AGENT,
      accept: 'application/json',
      ...headers
    };
    let payload = null;
    if (body !== undefined && body !== null) {
      payload = Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
      requestHeaders['content-type'] = 'application/json';
      requestHeaders['content-length'] = String(payload.length);
    }
    let request;
    try {
      request = client.request(requestHeaders);
    } catch (error) {
      fail(error);
      return;
    }
    let responseHeaders = {};
    const chunks = [];
    request.on('response', (headers) => {
      responseHeaders = headers;
    });
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => {
      if (settled) return;
      settled = true;
      client.close();
      resolve({
        status: Number(responseHeaders[':status']),
        headers: responseHeaders,
        text: Buffer.concat(chunks).toString('utf8')
      });
    });
    request.on('error', fail);
    client.on('error', fail);
    if (payload) request.write(payload);
    request.end();
  });
}

async function apiRequest(path, { method = 'GET', query, body, auth = true, headers = {} } = {}) {
  const fullPath = `${path}${query ? buildQuery(query) : ''}`;
  const baseHeaders = auth
    ? await authHeaders()
    : { 'client-type': 'android', 'x-tenant': TENANT, 'app-version': APP_VERSION };
  const send = () => throttle(() => rawH2({
    path: fullPath.startsWith('/') ? fullPath : `/${fullPath}`,
    method,
    headers: { ...baseHeaders, ...headers },
    body
  }));
  let response = await send();
  if (response.status === 429) {
    await sleep(RATE_LIMIT_RETRY_MS);
    response = await send();
  }
  let data = null;
  try {
    data = response.text ? JSON.parse(response.text) : null;
  } catch (error) {
    data = null;
  }
  if (response.status < 200 || response.status >= 300) {
    const message = data?.msg || data?.error || data?.message || response.text.slice(0, 300);
    const error = new Error(`Moj API ${response.status} ${method} ${path}: ${message}`);
    error.status = response.status;
    error.body = data ?? response.text;
    throw error;
  }
  if (data === null) throw new Error(`Moj API returned non-JSON for ${method} ${path}`);
  return data;
}

async function performSignup() {
  const deviceId = randomUUID();
  const body = {
    name: 'MojUser',
    phone: '9116969696969',
    appVersion: SIGNUP_APP_VERSION,
    countryAreaCode: '91',
    language: 'Hindi',
    deviceId
  };
  let response = await throttle(() => rawH2({
    path: '/signUp',
    method: 'POST',
    headers: { 'client-type': 'MojPWA', 'x-tenant': TENANT, 'content-type': 'application/json' },
    body
  }));
  if (response.status === 429) {
    await sleep(RATE_LIMIT_RETRY_MS);
    response = await throttle(() => rawH2({
      path: '/signUp',
      method: 'POST',
      headers: { 'client-type': 'MojPWA', 'x-tenant': TENANT, 'content-type': 'application/json' },
      body
    }));
  }
  let data = null;
  try {
    data = JSON.parse(response.text);
  } catch (error) {
    data = null;
  }
  const payload = data?.payload;
  if (response.status !== 200 || !payload?.id || !payload?.secret) {
    const message = data?.msg || data?.error || response.text.slice(0, 300);
    throw new Error(`Moj guest signup failed: ${response.status} ${message}`);
  }
  return {
    deviceId,
    userId: String(payload.id),
    secret: String(payload.secret),
    accessToken: String(payload.access_token || payload.authToken),
    refreshToken: payload.refresh_token ? String(payload.refresh_token) : null,
    tenant: payload.tenant || TENANT,
    handle: payload.handle ?? null,
    expiresIn: payload.expires_in ?? null
  };
}

export async function createSession() {
  session = null;
  sessionPromise = performSignup().then((created) => {
    session = created;
    return created;
  });
  return sessionPromise;
}

async function ensureSession() {
  if (session) return session;
  if (!sessionPromise) {
    sessionPromise = performSignup().then((created) => {
      session = created;
      return created;
    });
  }
  return sessionPromise;
}

export function getSession() {
  return session ? { ...session } : null;
}

export function setSession(credentials = {}) {
  const userId = credentials.userId ?? credentials.id ?? credentials['x-sharechat-userid'];
  const secret = credentials.secret ?? credentials['x-sharechat-secret'];
  const accessToken = credentials.accessToken ?? credentials.access_token ?? credentials.authToken ?? credentials['x-sharechat-auth'];
  const deviceId = credentials.deviceId ?? credentials['device-id'];
  if (!userId || !secret || !accessToken || !deviceId) {
    throw new Error('setSession requires userId, secret, accessToken and deviceId');
  }
  session = {
    deviceId: String(deviceId),
    userId: String(userId),
    secret: String(secret),
    accessToken: String(accessToken),
    refreshToken: credentials.refreshToken ? String(credentials.refreshToken) : null,
    tenant: credentials.tenant || TENANT,
    handle: credentials.handle ?? null,
    expiresIn: credentials.expiresIn ?? null
  };
  sessionPromise = Promise.resolve(session);
  return getSession();
}

async function authHeaders() {
  const current = await ensureSession();
  return {
    'x-sharechat-userid': current.userId,
    'x-sharechat-secret': current.secret,
    'x-sharechat-auth': current.accessToken,
    'x-sharechat-caller': 'pwa-moj-service',
    'x-tenant': current.tenant,
    'app-version': APP_VERSION,
    'client-type': 'android',
    'package-name': 'in.mohalla.video',
    'device-id': current.deviceId
  };
}

function toNumber(value, fallback = null) {
  if (value === null || value === undefined || value === '') return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function toIso(value) {
  const seconds = toNumber(value);
  return seconds ? new Date(seconds * 1000).toISOString() : null;
}

function normalizeVariants(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((variant) => variant && variant.url)
    .map((variant) => ({ url: variant.url, bitrate: toNumber(variant.bitrate) }));
}

function normalizeTags(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((tag) => tag && (tag.tagId !== undefined || tag.tagName))
    .map((tag) => ({
      id: tag.tagId === undefined || tag.tagId === null ? null : String(tag.tagId),
      name: tag.tagName ?? null,
      hash: tag.tagHash ?? null
    }));
}

function normalizeSeries(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((series) => series && typeof series === 'object')
    .map((series) => ({
      id: series.listId ?? null,
      name: series.listName ?? null,
      type: series.listType ?? null,
      part: toNumber(series.partNo),
      totalParts: toNumber(series.totalParts),
      nextItemId: series.nextItemId === undefined || series.nextItemId === null ? null : String(series.nextItemId)
    }));
}

function normalizeAuthor(item) {
  const author = item.ath && typeof item.ath === 'object' ? item.ath : {};
  const id = item.a ?? item.authorId ?? author.i ?? null;
  return {
    id: id === null ? null : String(id),
    name: item.n ?? author.n ?? null,
    handle: author.h ?? null,
    avatar: item.y ?? author.pu ?? author.tu ?? null,
    bio: author.s ?? null,
    verified: Boolean(toNumber(author.verified ?? item.verified, 0))
  };
}

function normalizeAudio(item) {
  const meta = item.audioMeta || item.musicMeta || null;
  if (!meta && !item.audioId) return null;
  const id = meta?.audioId ?? item.audioId ?? null;
  return {
    id: id === null ? null : String(id),
    name: meta?.audioName ?? null,
    text: meta?.audioText ?? null,
    url: meta?.resourceUrl ?? meta?.standardUrl ?? null,
    thumbnail: meta?.thumbUrl ?? meta?.compressedThumbUrl ?? null,
    durationMs: toNumber(meta?.durationInMillis)
  };
}

function normalizePost(item, includeRaw = false) {
  const normalized = {
    id: String(item.i ?? item.postId ?? ''),
    type: item.t ?? null,
    kind: item.st ?? null,
    caption: item.c ?? item.encodedText ?? item.encodedTextV2 ?? '',
    permalink: item.permalink ?? null,
    createdAt: toIso(item.o),
    durationSeconds: toNumber(item.d),
    width: toNumber(item.w),
    height: toNumber(item.h),
    thumbnail: item.thumb ?? item.b ?? null,
    videoUrl: item.v ?? item.compressedVideoUrl ?? item.attributedVideoUrl ?? null,
    compressedVideoUrl: item.compressedVideoUrl ?? item.v ?? null,
    attributedVideoUrl: item.attributedVideoUrl ?? null,
    h264Variants: normalizeVariants(item.bandwidthParsedVideos),
    h265Variants: normalizeVariants(item.h265Videos),
    author: normalizeAuthor(item),
    stats: {
      views: toNumber(item.l),
      likes: toNumber(item.lc),
      comments: toNumber(item.c2),
      shares: toNumber(item.us),
      liked: Boolean(toNumber(item.pl, 0))
    },
    audio: normalizeAudio(item),
    tags: normalizeTags(item.captionTagsList),
    series: normalizeSeries(item.listMeta),
    isPrivate: Boolean(item.isPrivate),
    isMuted: Boolean(item.isMuted)
  };
  if (includeRaw) normalized.raw = item;
  return normalized;
}

function normalizeSeriesResult(series) {
  return {
    id: series.id ?? null,
    title: series.title ?? null,
    type: series.type ?? null,
    postId: series.postId === undefined || series.postId === null ? null : String(series.postId),
    status: series.status ?? null,
    thumbnail: series.thumbnail ?? null,
    parts: toNumber(series.totalParts),
    subTitles: Array.isArray(series.subTitles) ? series.subTitles : []
  };
}

function normalizeTagResult(tag) {
  return {
    id: String(tag.tagId ?? ''),
    name: tag.tagName ?? null,
    hash: tag.tagHash ?? null,
    score: toNumber(tag.score),
    count: toNumber(tag.count)
  };
}

function normalizeUser(entry, includeRaw = false) {
  const user = entry?.user && typeof entry.user === 'object' ? entry.user : entry;
  const normalized = {
    id: String(user.i ?? user.userId ?? ''),
    handle: user.h ?? null,
    name: user.n ?? user.displayName ?? '',
    avatar: user.pu ?? user.tu ?? user.y ?? null,
    bio: user.s ?? '',
    verified: Boolean(toNumber(user.verified, 0)),
    followers: toNumber(user.a),
    following: toNumber(user.b),
    likes: toNumber(user.likeCount),
    gender: user.gender ?? null,
    language: user.lang ?? user.language ?? null,
    createdAt: toIso(user.createdOn)
  };
  if (includeRaw) normalized.raw = entry;
  return normalized;
}

export async function searchPosts(query, { lang = DEFAULT_LANG, offset = 0, limit = 10, pagination, sessionId, searchSessionId, screenType, raw = false } = {}) {
  const data = await apiRequest('/search-service/v1.0.0/post-search', {
    query: { searchString: query, lang, offset, limit, pagination, sessionId, searchSessionId, screenType }
  });
  return {
    query,
    offset: data.offset ?? null,
    posts: (data.postCards ?? []).map((item) => normalizePost(item, raw))
  };
}

export async function searchSeries(query, { lang = DEFAULT_LANG, offset = 0, limit = 10, sessionId, searchSessionId, searchOpenId, raw = false } = {}) {
  const data = await apiRequest('/search-service/v1.0.0/series-search', {
    query: { searchString: query, lang, offset, limit, sessionId, searchSessionId, searchOpenId }
  });
  return {
    query,
    offset: data.offset ?? null,
    series: (data.series ?? []).map((series) => {
      const normalized = normalizeSeriesResult(series);
      if (raw) normalized.raw = series;
      return normalized;
    })
  };
}

export async function searchTags(query, { lang = DEFAULT_LANG, offset = 0, limit = 10, sessionId, searchSessionId, searchOpenId, raw = false } = {}) {
  const data = await apiRequest('/search-service/v1.0.0/tagSearch', {
    query: { searchString: query, lang, offset, limit, sessionId, searchSessionId, searchOpenId }
  });
  return {
    query,
    offset: data.offset ?? null,
    tags: (data.tags ?? []).map((tag) => {
      const normalized = normalizeTagResult(tag);
      if (raw) normalized.raw = tag;
      return normalized;
    })
  };
}

export async function searchUsers(query, { lang = DEFAULT_LANG, limit = 20, globalStart = 0, profileTagging, variant, sessionId, searchSessionId, searchOpenId, raw = false } = {}) {
  const data = await apiRequest('/search-service/v2.0.0/profileSearch', {
    query: { searchString: query, lang, limit, globalStart, profileTagging, variant, sessionId, searchSessionId, searchOpenId }
  });
  return {
    query,
    users: (data.d ?? []).map((entry) => normalizeUser(entry, raw))
  };
}

export async function autocomplete(query, { lang = DEFAULT_LANG, searchSessionId } = {}) {
  const data = await apiRequest('/search-service/v2.0.0/autoComplete', {
    query: { query, lang, searchSessionId }
  });
  return data.payload ?? data;
}

export async function search(query, { lang = DEFAULT_LANG, offset = 0, limit = 10, raw = false } = {}) {
  const posts = await searchPosts(query, { lang, offset, limit, raw });
  const series = await searchSeries(query, { lang, offset, limit, raw });
  const tags = await searchTags(query, { lang, offset, limit, raw });
  const users = await searchUsers(query, { lang, raw });
  return {
    query,
    posts: posts.posts,
    series: series.series,
    tags: tags.tags,
    users: users.users
  };
}

export async function getFeed({ lang = DEFAULT_LANG, raw = false } = {}) {
  const data = await apiRequest('/videoFeed', {
    method: 'POST',
    body: { message: { lang } }
  });
  const payload = data.payload ?? {};
  return {
    requestId: payload.requestId ?? null,
    subscription: payload.subscription ?? null,
    posts: (payload.d ?? []).map((item) => normalizePost(item, raw))
  };
}

export async function getPost(postId, { raw = false } = {}) {
  if (postId === undefined || postId === null || postId === '') throw new Error('postId is required');
  const data = await apiRequest('/requestType45', {
    method: 'POST',
    body: { message: { p: String(postId), r: 0 } }
  });
  const item = data.payload?.d;
  const deleted = !item || item.isDeleted === true || String(item.authorIdStatus ?? '').split('_')[1] === '0';
  if (deleted) throw new Error(`Moj post not found or deleted: ${postId}`);
  return normalizePost(item, raw);
}

export async function getStreamUrl(postId) {
  const post = await getPost(postId);
  if (!post.videoUrl) throw new Error(`No video URL found for post: ${postId}`);
  return post.videoUrl;
}

function formatRange(range) {
  if (range === undefined || range === null || range === '') return null;
  if (typeof range === 'string') return range.startsWith('bytes=') ? range : `bytes=${range}`;
  if (typeof range === 'number') return `bytes=0-${range}`;
  const start = range.start ?? 0;
  const end = range.end ?? '';
  return `bytes=${start}-${end}`;
}

export async function getVideoStream(postId, { range, signal } = {}) {
  const post = await getPost(postId);
  const url = post.videoUrl;
  if (!url) throw new Error(`No video URL found for post: ${postId}`);
  const headers = {};
  const rangeHeader = formatRange(range);
  if (rangeHeader) headers.Range = rangeHeader;
  const response = await fetch(url, { headers, signal });
  if (!response.ok) throw new Error(`Video stream request failed with status ${response.status}`);
  if (!response.body) throw new Error(`Video stream response has no body for post: ${postId}`);
  return {
    postId: post.id,
    url,
    status: response.status,
    contentType: response.headers.get('content-type'),
    contentLength: toNumber(response.headers.get('content-length')),
    acceptRanges: response.headers.get('accept-ranges'),
    stream: Readable.fromWeb(response.body)
  };
}

export async function getTagFeed(tagId, { lang = 'English', offset, raw = false } = {}) {
  if (tagId === undefined || tagId === null || tagId === '') throw new Error('tagId is required');
  const data = await apiRequest(`/tag-service/v1.0.0/tag/${encodeURIComponent(tagId)}/feed/popular`, {
    query: { lang, offset }
  });
  return {
    posts: (data.posts ?? []).map((item) => normalizePost(item, raw)),
    offset: data.offset ?? null
  };
}

export default {
  BASE_URL,
  DEFAULT_LANG,
  APP_VERSION,
  createSession,
  getSession,
  setSession,
  searchPosts,
  searchSeries,
  searchTags,
  searchUsers,
  autocomplete,
  search,
  getFeed,
  getPost,
  getStreamUrl,
  getVideoStream,
  getTagFeed
};
