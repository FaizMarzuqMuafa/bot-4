// chordparse.js : baca hasil pencarian + halaman chord.
const rapat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const CHORD = /^[A-G][#b]?(?:maj|min|m|dim|aug|sus|add)?\d{0,2}(?:(?:sus|add|b|#)\d{1,2})?(?:\/[A-G][#b]?)?$/;

/** URL asli dari link pembungkus DuckDuckGo / Bing. */
export function bukaBungkus(href) {
  try {
    const u = new URL(href, 'https://duckduckgo.com');
    if (u.searchParams.get('uddg')) return u.searchParams.get('uddg');
    const b = u.hostname.endsWith('bing.com') && u.searchParams.get('u');
    if (b && b.startsWith('a1')) return Buffer.from(b.slice(2), 'base64url').toString('utf8');
    return u.href;
  } catch { return ''; }
}

/** Link lagu chordtela, diurutkan dari yang judulnya paling cocok. */
export function cariLink($, q) {
  const kata = q.toLowerCase().split(/\s+/).filter(Boolean), peta = new Map();
  $('a[href]').each((_, a) => {
    const link = bukaBungkus($(a).attr('data-ctorig') || $(a).attr('href'));
    let u; try { u = new URL(link); } catch { return; }
    if (!/(^|\.)chordtela\.com$/i.test(u.hostname) || !/\.html$/i.test(u.pathname) || /\/(search|p)\//i.test(u.pathname)) return;
    const nama = rapat($(a).text()), bahan = `${nama} ${u.pathname}`.toLowerCase();
    const skor = kata.filter((k) => bahan.includes(k)).length;
    if (skor && !peta.has(u.href)) peta.set(u.href, { nama, link: u.href, skor });
  });
  return [...peta.values()].sort((a, b) => b.skor - a.skor);
}

/** { judul, kunci[], chord } atau null bila halaman tidak berisi chord. Spasi di awal baris dipertahankan. */
export function bacaChord($) {
  const judul = rapat($('h1').first().text());
  let el = $('pre').first();
  if (!el.length) el = $('.entry-content, .post-body').first();
  el.find('script, style, ins, iframe').remove();
  el.find('br').replaceWith('\n');
  el.find('p, div').append('\n');
  const chord = el.text().replace(/\r/g, '').replace(/\u00a0/g, ' ').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '');
  const kunci = [...new Set(chord.split(/[\s|()[\]:.,-]+/).filter((t) => CHORD.test(t)))];
  return kunci.length >= 2 ? { judul, kunci, chord } : null;
}

/** Potong per baris supaya muat di pesan WhatsApp. */
export function pecah(teks, maks = 3500) {
  const out = [''];
  for (const b of teks.split('\n')) {
    if (out.at(-1) && out.at(-1).length + b.length > maks) out.push('');
    out[out.length - 1] += `${out.at(-1) ? '\n' : ''}${b}`;
  }
  return out;
}
