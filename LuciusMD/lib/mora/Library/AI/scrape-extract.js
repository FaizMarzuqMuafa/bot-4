// Mora/Library/AI/scrape-extract.js — Helper ekstraksi link/gambar/video/atribut data-* & normalisasi URL absolut
import * as cheerio from 'cheerio';

/** Normalisasi URL relatif (termasuk protocol-relative //cdn...) menjadi URL absolut */
export function absUrl(u, base) {
  const s = String(u || '').trim();
  if (!s || s.startsWith('data:') || s.startsWith('javascript:') || s.startsWith('#')) return '';
  try {
    return new URL(s, base).href;
  } catch {
    return '';
  }
}

/** Pilih URL resolusi tertinggi dari atribut srcset */
export function bestFromSrcset(srcset = '', base = '') {
  const parts = String(srcset || '')
    .split(',')
    .map((p) => p.trim().split(/\s+/))
    .filter((p) => p[0]);
  if (!parts.length) return '';
  parts.sort((a, b) => {
    const wa = parseInt(a[1] || '0', 10) || 0;
    const wb = parseInt(b[1] || '0', 10) || 0;
    return wb - wa;
  });
  return absUrl(parts[0][0], base);
}

/** Ekstrak semua gambar (termasuk lazy-load data-src, data-lazy-src, data-original, srcset) */
export function extractImages(html, baseUrl) {
  const $ = cheerio.load(html);
  const out = new Set();
  $('img').each((_, el) => {
    const e = $(el);
    const candidates = [
      e.attr('data-original'),
      e.attr('data-lazy-src'),
      e.attr('data-src'),
      bestFromSrcset(e.attr('srcset'), baseUrl),
      e.attr('src'),
    ];
    for (const c of candidates) {
      const full = absUrl(c, baseUrl);
      if (full) { out.add(full); break; }
    }
  });
  return [...out];
}

/** Ekstrak semua video/audio/iframe/embed/data-url/onclick link */
export function extractRichLinks(html, baseUrl) {
  const $ = cheerio.load(html);
  const embeds = new Set();
  const videos = new Set();
  const actionLinks = new Set();

  $('iframe[src], iframe[data-src], iframe[data-embed]').each((_, el) => {
    const u = absUrl($(el).attr('src') || $(el).attr('data-src') || $(el).attr('data-embed'), baseUrl);
    if (u) embeds.add(u);
  });

  $('video[src], video source[src], audio[src], audio source[src]').each((_, el) => {
    const u = absUrl($(el).attr('src'), baseUrl);
    if (u) videos.add(u);
  });

  $('[data-url], [data-href], [onclick]').each((_, el) => {
    const e = $(el);
    for (const attr of ['data-url', 'data-href']) {
      const u = absUrl(e.attr(attr), baseUrl);
      if (u) actionLinks.add(u);
    }
    const oc = e.attr('onclick') || '';
    const m = oc.match(/(?:window\.open|location\.href\s*=)\s*\(?['"]([^'"]+)['"]/i);
    if (m && m[1]) {
      const u = absUrl(m[1], baseUrl);
      if (u) actionLinks.add(u);
    }
  });

  return {
    embeds: [...embeds],
    videos: [...videos],
    actionLinks: [...actionLinks],
  };
}

/** Cari URL halaman berikutnya (pagination) */
export function findNextPage(html, baseUrl) {
  const $ = cheerio.load(html);
  const relNext = $('a[rel="next"], link[rel="next"]').attr('href');
  if (relNext) return absUrl(relNext, baseUrl);
  let found = '';
  $('a[href]').each((_, el) => {
    if (found) return;
    const text = $(el).text().trim();
    if (/^(next|selanjutnya|berikutnya|»|›|>)$/i.test(text) || /next/i.test($(el).attr('class') || '')) {
      const u = absUrl($(el).attr('href'), baseUrl);
      if (u && u !== baseUrl) found = u;
    }
  });
  return found;
}
