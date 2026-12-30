const BASE = 'https://ylnime.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';
function fail(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}
function decodeEntities(text) {
  return String(text || '')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}
function textOf(html) {
  return decodeEntities(String(html || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}
function attr(tag, name) {
  const match = String(tag || '').match(new RegExp(name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')', 'i'));
  return match ? decodeEntities(match[1] ?? match[2] ?? '') : null;
}
async function fetchText(path) {
  const response = await fetch(new URL(path, BASE + '/'), { headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' } });
  if (!response.ok) throw fail(response.status === 404 ? 'NOT_FOUND' : 'HTTP_ERROR', 'YLnime HTTP ' + response.status);
  return response.text();
}
async function fetchJson(path) {
  const response = await fetch(new URL(path, BASE + '/'), { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (!response.ok) throw fail(response.status === 404 ? 'NOT_FOUND' : 'HTTP_ERROR', 'YLnime HTTP ' + response.status);
  return response.json();
}
function slugFromHref(href) {
  const match = decodeEntities(href || '').match(/[?&]series=([^&#]+)/);
  if (!match) return null;
  try { return decodeURIComponent(match[1]).replace(/\/$/, ''); } catch { return match[1].replace(/\/$/, ''); }
}
function parseCards(html) {
  const cards = [];
  const chunks = String(html).split(/<div class="card h-100[^"]*">/i).slice(1);
  for (const chunk of chunks) {
    const body = chunk.slice(0, 4000);
    const link = body.match(/<a[^>]+href="([^"]*[?&]series=[^"]*)"[^>]*class="stretched-link"/i) || body.match(/<a[^>]+class="stretched-link"[^>]+href="([^"]*[?&]series=[^"]*)"/i);
    if (!link) continue;
    const slug = slugFromHref(link[1]);
    const titleMatch = body.match(/<h6[^>]*class="card-title[^"]*"[^>]*>([\s\S]*?)<\/h6>/i);
    const img = body.match(/<img[^>]+class="card-img-top"[^>]*>/i);
    const badge = body.match(/<span[^>]*class="badge-corner"[^>]*>([\s\S]*?)<\/span>/i);
    const spans = [...body.matchAll(/<span[^>]*class="position-absolute[^"]*"[^>]*>([\s\S]*?)<\/span>/gi)].map((m) => textOf(m[1])).filter(Boolean);
    const small = body.match(/<small[^>]*>([\s\S]*?)<\/small>/i);
    const title = titleMatch ? textOf(titleMatch[1]) : (img ? attr(img[0], 'alt') : null);
    if (!slug || !title) continue;
    const badgeText = badge ? textOf(badge[1]) : null;
    const ratingText = [badgeText, ...spans].find((value) => value && /★/.test(value) && /\d/.test(value));
    cards.push({
      slug,
      title,
      url: BASE + '/?series=' + encodeURIComponent(slug),
      cover: img ? attr(img[0], 'src') : null,
      badge: badgeText,
      labels: spans,
      rating: ratingText ? Number(ratingText.replace(/[^0-9.]/g, '')) : null,
      note: small ? textOf(small[1]) : null
    });
  }
  return cards;
}
function dedupe(items) {
  const seen = new Set();
  return items.filter((item) => item && item.slug && !seen.has(item.slug) && seen.add(item.slug));
}
function section(html, startNeedle, endNeedles) {
  const start = html.indexOf(startNeedle);
  if (start < 0) return '';
  let end = html.length;
  for (const needle of endNeedles) {
    const index = html.indexOf(needle, start + startNeedle.length);
    if (index > start && index < end) end = index;
  }
  return html.slice(start, end);
}
function parseHero(html) {
  const block = section(html, 'carousel-inner', ['Jelajahi Genre']);
  return [...block.matchAll(/<div class="carousel-item[^"]*">([\s\S]*?)(?=<div class="carousel-item|$)/gi)].map((match) => {
    const body = match[1];
    const img = body.match(/<img[^>]+class="d-block w-100 banner-img"[^>]*>/i);
    const title = body.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
    const paragraphs = [...body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => textOf(m[1])).filter(Boolean);
    const link = body.match(/href="([^"]*[?&]series=[^"]*)"/i);
    const slug = link ? slugFromHref(link[1]) : null;
    return {
      slug,
      title: title ? textOf(title[1]) : (img ? attr(img[0], 'alt') : null),
      url: slug ? BASE + '/?series=' + encodeURIComponent(slug) : null,
      banner: img ? attr(img[0], 'src') : null,
      genres: paragraphs[0] ? paragraphs[0].split('•').map((value) => value.trim()).filter(Boolean) : [],
      synopsis: paragraphs[1] || null,
      status: paragraphs.find((value) => /Sedang Tayang|Tamat|Completed/i.test(value)) || null
    };
  }).filter((item) => item.title);
}
function parseTop(html) {
  const periods = [['today', 'top-today'], ['yesterday', 'top-yesterday'], ['sevenDays', 'top-sevendays'], ['thirtyDays', 'top-thirtydays']];
  const result = {};
  for (const [key, id] of periods) {
    const start = html.indexOf('id="' + id + '"');
    if (start < 0) { result[key] = []; continue; }
    const next = html.indexOf('id="top-', start + id.length + 10);
    const block = html.slice(start, next > start ? next : html.indexOf('Baru Rilis', start));
    result[key] = parseCards(block).map((card, index) => ({ rank: index + 1, ...card, views: card.note && /Views/i.test(card.note) ? Number(card.note.replace(/[^0-9]/g, '')) : null }));
  }
  return result;
}
export async function home() {
  const html = await fetchText('/');
  const genreBlock = section(html, 'Jelajahi Genre', ['Top Anime']);
  const genres = [...genreBlock.matchAll(/href="\?search=([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => ({ name: textOf(m[2]), query: decodeURIComponent(m[1].replace(/\+/g, ' ')) }));
  return {
    hero: parseHero(html),
    genres,
    top: parseTop(html),
    latest: dedupe(parseCards(section(html, 'Baru Rilis', ['Sedang Tayang (Ongoing)']))),
    ongoing: dedupe(parseCards(section(html, 'Sedang Tayang (Ongoing)', ['Top Donatur'])))
  };
}
export async function search(query) {
  const value = String(query || '').trim();
  if (!value) throw fail('INVALID_INPUT', 'query wajib diisi');
  const html = await fetchText('/?search=' + encodeURIComponent(value));
  const items = dedupe(parseCards(html)).map((card) => {
    const ratingLabel = card.labels.find((label) => /^\d+(?:\.\d+)?$/.test(label));
    const status = card.labels.find((label) => /Completed|Ongoing|Tamat|Sedang Tayang/i.test(label)) || null;
    return { ...card, rating: ratingLabel ? Number(ratingLabel) : card.rating, status };
  });
  return { query: value, total: items.length, items };
}
async function listing(path, page) {
  const suffix = page && page > 1 ? (path.includes('?') ? '&page=' + page : '?page=' + page) : '';
  const html = await fetchText(path + suffix);
  const hero = html.match(/<div class="page-hero">([\s\S]*?)<\/div>/i);
  const heading = hero ? textOf(hero[1]) : null;
  const totalMatch = heading && heading.match(/\((\d+) judul\)|(\d+) judul/);
  const hasNext = new RegExp('page=' + ((page || 1) + 1) + '(?:"|&)').test(html);
  return { page: page || 1, total: totalMatch ? Number(totalMatch[1] || totalMatch[2]) : null, hasNext, items: dedupe(parseCards(html)) };
}
export async function ongoing() {
  return listing('/ongoing.php', 1);
}
export async function completed(page = 1) {
  return listing('/completed.php', page);
}
export async function movies() {
  return listing('/movies.php', 1);
}
export async function latestUploads(page = 1) {
  return listing('/baru.php', page);
}
export async function recommendations() {
  return listing('/rekomendasi.php', 1);
}
export async function catalog(letter = '#') {
  const value = String(letter || '#').trim().toUpperCase();
  if (!/^(?:#|[A-Z])$/.test(value)) throw fail('INVALID_INPUT', 'letter harus # atau A-Z');
  const path = value === '#' ? '/anime-list.php' : '/anime-list.php?l=' + value;
  const html = await fetchText(path);
  const total = html.match(/az-letter[^>]*>[\s\S]*?\((\d+) judul\)/i);
  return { letter: value, total: total ? Number(total[1]) : null, items: dedupe(parseCards(html)) };
}
export async function genres() {
  const html = await fetchText('/genre.php');
  const items = [...html.matchAll(/<a href="genre\.php\?g=([^"]+)" class="genre-pill[^"]*">([\s\S]*?)<\/a>/gi)].map((m) => ({
    slug: decodeURIComponent(m[1].replace(/\+/g, ' ')),
    name: textOf(m[2]),
    url: BASE + '/genre.php?g=' + m[1]
  }));
  return { total: items.length, items };
}
export async function byGenre(genre, page = 1) {
  const value = String(genre || '').trim().toLowerCase();
  if (!value) throw fail('INVALID_INPUT', 'genre wajib diisi');
  const result = await listing('/genre.php?g=' + encodeURIComponent(value), page);
  if (!result.items.length) throw fail('NOT_FOUND', 'genre tidak ditemukan atau kosong: ' + value);
  return { genre: value, ...result };
}
export async function schedule() {
  const html = await fetchText('/jadwals.php');
  const days = [];
  const blocks = html.split(/<div class="col-12 fade-in" id="day-\d+"/i).slice(1);
  for (const block of blocks) {
    const header = block.slice(0, 1200);
    const day = (header.match(/(Senin|Selasa|Rabu|Kamis|Jumat|Sabtu|Minggu)/) || [])[1];
    const date = (header.match(/(\d{1,2}\s+\w+\s+\d{4})/) || [])[1];
    const count = header.match(/badge-count">(\d+) Anime/);
    const items = dedupe(parseCards(block));
    if (day) days.push({ day, date: date || null, isToday: /HARI INI/.test(header), total: count ? Number(count[1]) : items.length, items });
  }
  return { days };
}
function normalizeSlug(input) {
  const value = String(input || '').trim();
  if (!value) throw fail('INVALID_INPUT', 'slug wajib diisi');
  const fromUrl = slugFromHref(value);
  return (fromUrl || value).replace(/\/$/, '');
}
function parseEpisodes(html, slug) {
  const episodes = [];
  const pattern = /<a href="\?series=([^"&]+)&(?:amp;)?episode=([^"&]+)"[^>]*class="list-group-item[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of html.matchAll(pattern)) {
    const label = textOf(match[3]);
    const number = label.match(/Episode\s+([\d.]+)/i);
    const date = label.replace(/Episode\s+[\d.]+\s*/i, '').trim() || null;
    const id = decodeURIComponent(match[2]);
    episodes.push({ id, number: number ? Number(number[1]) : null, label: number ? 'Episode ' + number[1] : label, date, url: BASE + '/?series=' + encodeURIComponent(slug) + '&episode=' + encodeURIComponent(id) });
  }
  return episodes;
}
export async function detail(input) {
  const slug = normalizeSlug(input);
  const html = await fetchText('/?series=' + encodeURIComponent(slug));
  const titleMatch = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const episodesBlock = section(html, '>Episodes<', ['Pertanyaan Umum', 'More Like This']);
  const episodeItems = parseEpisodes(episodesBlock || html, slug);
  if (!titleMatch || !episodeItems.length) throw fail('NOT_FOUND', 'anime tidak ditemukan: ' + slug);
  const header = section(html, '<h1', ['>Episodes<']);
  const status = (header.match(/<span class="text-success fw-bold fs-6">([\s\S]*?)<\/span>/i) || [])[1];
  const type = (header.match(/<span class="border border-secondary[^"]*">([\s\S]*?)<\/span>/i) || [])[1];
  const year = (header.match(/fa-calendar-alt[^>]*><\/i>\s*(\d{4})/i) || [])[1];
  const synopsis = (header.match(/<p class="text-light opacity-75[^"]*"[^>]*>([\s\S]*?)<\/p>/i) || [])[1];
  const genreBlock = (header.match(/Genres:<\/span>([\s\S]*?)<\/div>/i) || [])[1] || '';
  const cover = (html.match(/<img src="([^"]+)" class="img-fluid rounded shadow-lg/i) || [])[1] || null;
  const rating = (html.match(/Rata-rata\s+([\d.]+)\s+dari\s+5/i) || [])[1];
  const votes = (html.match(/([\d,.]+)\s+User Votes/i) || [])[1];
  const recommendationsBlock = section(html, 'More Like This', ['Top Donatur']);
  return {
    slug,
    title: textOf(titleMatch[1]),
    url: BASE + '/?series=' + encodeURIComponent(slug),
    cover,
    status: status ? textOf(status) : null,
    type: type ? textOf(type) : null,
    year: year ? Number(year) : null,
    synopsis: synopsis ? textOf(synopsis) : null,
    genres: [...genreBlock.matchAll(/<a[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => textOf(m[1]).replace(/,$/, '')).filter(Boolean),
    rating: rating ? Number(rating) : null,
    votes: votes ? Number(votes.replace(/[^0-9]/g, '')) : null,
    episodeCount: episodeItems.length,
    episodes: episodeItems,
    recommendations: dedupe(parseCards(recommendationsBlock))
  };
}
export async function episodes(input) {
  const result = await detail(input);
  return { slug: result.slug, title: result.title, total: result.episodeCount, items: result.episodes };
}
function plainLink(link) {
  if (typeof link !== 'string' || link[0] !== '~') return link;
  try { return atob(link.slice(1)).split('').reverse().join(''); } catch { return link; }
}
export async function stream(seriesInput, episodeInput, resolution = '720p') {
  const slug = normalizeSlug(seriesInput);
  let episodeId = String(episodeInput ?? '').trim();
  if (!episodeId) throw fail('INVALID_INPUT', 'episode wajib diisi');
  if (/^\d+(?:\.\d+)?$/.test(episodeId)) {
    const found = (await detail(slug)).episodes.find((episode) => episode.number === Number(episodeId));
    if (!found) throw fail('NOT_FOUND', 'episode tidak ditemukan: ' + episodeId);
    episodeId = found.id;
  }
  const reso = String(resolution || '720p').toLowerCase();
  if (!/^(?:360|480|720|1080)p$/.test(reso)) throw fail('INVALID_INPUT', 'resolution harus 360p, 480p, 720p, atau 1080p');
  const query = new URLSearchParams({ yl_ep_json: '1', episode: episodeId, series: slug, reso });
  const data = await fetchJson('/index.php?' + query.toString());
  if (!data || !data.ok || !Array.isArray(data.streams) || !data.streams.length) throw fail('NOT_FOUND', 'stream tidak ditemukan untuk episode ' + episodeId);
  return {
    slug,
    episode: data.episode || episodeId,
    resolution: data.reso_dipakai || reso,
    requestedResolution: data.reso_diminta || reso,
    availableResolutions: Array.isArray(data.reso_ada) ? data.reso_ada : [],
    nextEpisode: data.next_ep || null,
    previousEpisode: data.prev_ep || null,
    streams: data.streams.map((item) => {
      const url = plainLink(item.link);
      let server = 'Server';
      try { server = new URL(url).hostname.replace(/^www\./, ''); } catch {}
      const type = /\.m3u8(?:\?|$)/i.test(url) ? 'hls' : (/\.mp4(?:\?|$)/i.test(url) || url.includes('/api/file/') ? 'mp4' : 'embed');
      return { resolution: item.reso || data.reso_dipakai || reso, providerId: item.provide ?? null, id: item.id ?? null, server, type, url };
    })
  };
}
export default { home, search, ongoing, completed, movies, latestUploads, recommendations, catalog, genres, byGenre, schedule, detail, episodes, stream };
