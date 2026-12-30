// Scraper Hatsu Komik (new.hatsu.to) — API publik tanpa login / API key. Sumber asli: hatsu.mjs dari owner; hanya ditambah timeout 20 detik.
const BASE = 'https://new.hatsu.to';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';
function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  throw error;
}
async function api(path, query = {}) {
  const url = new URL(BASE + path);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }
  let response;
  try {
    response = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
  } catch {
    fail('NOT_LIVE', 'Hatsu tidak terjangkau dari jaringan ini');
  }
  let body = null;
  try {
    body = await response.json();
  } catch {
    fail('NOT_LIVE', 'Respons Hatsu bukan JSON');
  }
  if (!body || body.success !== true) {
    if (body && body.code === 404) fail('NOT_FOUND', body.message || 'Tidak ditemukan');
    fail('NOT_LIVE', (body && body.message) || 'Permintaan Hatsu gagal');
  }
  return body.data;
}
function text(html) {
  if (!html) return null;
  const clean = String(html).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  return clean || null;
}
function genreList(list) {
  return Array.isArray(list) ? list.map((genre) => ({ name: genre.name, slug: genre.slug })) : [];
}
function chapterRef(chapter) {
  if (!chapter) return null;
  return { id: chapter.id || null, number: chapter.number ?? null, title: chapter.title || null, slug: chapter.slug || null, createdAt: chapter.createdAt || null };
}
function card(item) {
  if (!item) return null;
  const manga = item.manga || item;
  const metadata = manga.metadata || item.metadata || {};
  return {
    id: manga.id || null,
    slug: manga.slug,
    title: manga.title,
    url: `${BASE}/manga/${manga.slug}`,
    cover: manga.featuredImage || null,
    type: manga.type || null,
    status: manga.status || null,
    isAdult: manga.isAdult ?? null,
    score: metadata.score ?? item.score ?? null,
    views: metadata.views ?? null,
    genres: genreList(metadata.genre || item.genre),
    latestChapter: Array.isArray(manga.chapter) && manga.chapter.length ? chapterRef(manga.chapter[0]) : null,
    chaptersCount: manga.chaptersCount ?? null,
    createdAt: manga.createdAt || null,
    updatedAt: manga.updatedAt || manga.lastUpdated || null
  };
}
function cards(list) {
  return Array.isArray(list) ? list.map(card).filter(Boolean) : [];
}
export async function featured() {
  return cards(await api('/api/public/manga/featured'));
}
export async function newReleases() {
  return cards(await api('/api/public/manga/new'));
}
export async function updated() {
  return cards(await api('/api/public/manga/updated'));
}
export async function project(limit = 12) {
  const data = await api('/api/public/manga/project', { layout: 'vertical', limit });
  return { total: data?.total ?? null, items: cards(data?.project) };
}
export async function genres() {
  const data = await api('/api/user/genres');
  return (data?.allGenres || []).map((genre) => ({ id: genre.id, name: genre.name, slug: genre.slug, count: genre.count ?? null, url: `${BASE}/genre/${genre.slug}` }));
}
export async function home() {
  const [featuredItems, newItems, updatedItems, projectData, genreItems] = await Promise.all([featured(), newReleases(), updated(), project(12), genres()]);
  return { featured: featuredItems, new: newItems, updated: updatedItems, project: projectData, genres: genreItems.slice(0, 12), totalGenres: genreItems.length };
}
export async function quickSearch(query) {
  const q = String(query || '').trim();
  if (q.length < 3) fail('INVALID_INPUT', 'Query minimal 3 karakter');
  return cards(await api('/api/public/quick-search', { query: q }));
}
export async function search(query, page = 1) {
  const q = String(query || '').trim();
  if (q.length < 3) fail('INVALID_INPUT', 'Query minimal 3 karakter');
  const items = cards(await api('/api/public/manga/search', { q, page }));
  return { query: q, page, total: items.length, items };
}
export async function catalog(options = {}) {
  const query = { page: options.page || 1 };
  if (options.query && String(options.query).trim().length >= 3) query.query = String(options.query).trim();
  if (options.genre) {
    const wanted = String(options.genre).toLowerCase();
    const found = (await genres()).find((genre) => genre.slug === wanted || genre.id === options.genre || genre.name.toLowerCase() === wanted);
    if (!found) fail('NOT_FOUND', `Genre tidak ditemukan: ${options.genre}`);
    query.genre = found.id;
  }
  if (options.author) query.author = options.author;
  if (options.artist) query.artist = options.artist;
  if (options.type) query.type = String(options.type).toUpperCase();
  if (options.status) query.status = String(options.status).toUpperCase();
  if (options.yearFrom) query.yearFrom = options.yearFrom;
  if (options.yearTo) query.yearTo = options.yearTo;
  if (options.sortBy) query.sortBy = options.sortBy;
  if (options.sort) query.sort = options.sort;
  const data = await api('/api/public/library/search', query);
  return { page: query.page, total: data?.total ?? 0, items: cards(data?.mangas) };
}
export async function byGenre(slug, options = {}) {
  const clean = String(slug || '').trim().toLowerCase();
  if (!clean) fail('INVALID_INPUT', 'Slug genre wajib diisi');
  const data = await api('/api/public/group/genre', {
    slug: clean,
    page: options.page || 1,
    limit: options.limit || 24,
    type: options.type ? String(options.type).toUpperCase() : undefined,
    status: options.status ? String(options.status).toUpperCase() : undefined,
    sort: options.sort || 'popular'
  });
  return {
    genre: data?.genre ? { name: data.genre.name, slug: data.genre.slug, description: data.genre.description || null } : null,
    page: data?.page ?? (options.page || 1),
    total: data?.total ?? 0,
    totalPages: data?.totalPages ?? null,
    items: cards(data?.items)
  };
}
function slugOf(input) {
  const raw = String(input || '').trim();
  const match = raw.match(/\/manga\/([^/?#]+)/);
  const slug = (match ? match[1] : raw).replace(/^\/+|\/+$/g, '');
  if (!slug) fail('INVALID_INPUT', 'Slug komik wajib diisi');
  return decodeURIComponent(slug);
}
export async function detail(input) {
  const slug = slugOf(input);
  const data = await api(`/api/public/manga/${encodeURIComponent(slug)}`);
  const metadata = data.metadata || {};
  const chapterList = data.chapters?.chapters || [];
  return {
    id: data.id,
    slug: data.slug,
    title: data.title,
    url: `${BASE}/manga/${data.slug}`,
    synopsis: text(data.description),
    cover: data.featuredImage || null,
    background: data.backgroundImage || null,
    type: data.type || null,
    status: data.status || null,
    isProject: data.isProject ?? null,
    isAdult: data.isAdult ?? null,
    alternateTitles: metadata.alternateTitles || [],
    genres: genreList(metadata.genre),
    authors: (metadata.author || []).map((person) => ({ name: person.name, slug: person.slug })),
    artists: (metadata.artist || []).map((person) => ({ name: person.name, slug: person.slug })),
    score: metadata.score ?? null,
    views: metadata.views ?? null,
    rank: metadata.rank ?? null,
    chaptersCount: data.chaptersCount ?? chapterList.length,
    firstChapter: chapterRef(data.firstChapter),
    latestChapter: chapterRef(data.latestChapter),
    chapters: chapterList.map(chapterRef),
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || data.lastUpdated || null
  };
}
export async function chapters(input) {
  const slug = slugOf(input);
  const data = await api(`/api/public/manga/${encodeURIComponent(slug)}/chapter`, { all: true });
  const list = (data?.chapters || []).map(chapterRef);
  return { slug, total: list.length, items: list };
}
export async function chapter(input, number) {
  const slug = slugOf(input);
  const num = number === undefined || number === null ? null : String(number).replace(/^chapter-/i, '');
  if (!num) fail('INVALID_INPUT', 'Nomor chapter wajib diisi');
  const data = await api(`/api/public/chapter/${encodeURIComponent(num)}`, { mangaSlug: slug });
  const pages = (data.medias || []).slice().sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0)).map((media) => ({ page: media.pageNumber ?? null, image: media.filePath }));
  return {
    id: data.id,
    slug: data.slug,
    title: data.title,
    number: data.number,
    url: `${BASE}/manga/${slug}/chapter-${data.number}`,
    manga: data.manga ? { id: data.manga.id, slug: data.manga.slug, title: data.manga.title, cover: data.manga.featuredImage || null, isAdult: data.manga.isAdult ?? null } : null,
    isAdult: data.isAdult ?? null,
    totalPages: pages.length,
    pages,
    prevChapter: chapterRef(data.prevChapter),
    nextChapter: chapterRef(data.nextChapter),
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null
  };
}
export default { home, featured, newReleases, updated, project, genres, quickSearch, search, catalog, byGenre, detail, chapters, chapter };
