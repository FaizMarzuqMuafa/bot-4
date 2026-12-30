// .pixiv <kata> / .pixivdl <link|id> : cari & unduh artwork Pixiv, tanpa API key. HANYA konten aman (R-18 ditolak).
// Endpoint Pixiv, ditulis untuk Mora.
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { safeFetch } from '../../Library/Core/Jaringan/safefetch.js';
import { card, q } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';

const H = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36', referer: 'https://www.pixiv.net/', 'accept-language': 'en-US,en;q=0.9' };
const SENSITIF = /r-?18|nsfw|loli|shota|ロリ|ショタ|エロ|おっぱい|パンツ|下着/i;
const direct = (u) => String(u || '').replace('https://i.pximg.net/', 'https://i.pixiv.re/');
export const illustId = (s) => String(s || '').trim().match(/^(\d{5,})$|artworks\/(\d+)|illust_id=(\d+)/)?.slice(1).find(Boolean) || '';
/** xRestrict 0 = bukan R-18, sl >= 6 = tingkat sensitif tertinggi */
export const isSafe = (it) => !it.xRestrict && !(it.sl >= 6) && !(it.tags || []).some((t) => SENSITIF.test(typeof t === 'string' ? t : t.tag));

async function ajax(path) {
  const r = await safeFetch(`https://www.pixiv.net/ajax/${path}`, { headers: H, timeout: 20_000, maxBytes: 6 * 1024 * 1024 });
  let j; try { j = JSON.parse(r.buffer.toString('utf8')); } catch { throw new FriendlyError(`Pixiv tidak membalas data (HTTP ${r.status}). IP server mungkin dibatasi.`); }
  if (j.error) throw new FriendlyError(`Pixiv: ${j.message || 'gagal'}`);
  return j.body;
}
async function image(url) {
  const r = await safeFetch(url, { headers: H, timeout: 40_000, maxBytes: 20 * 1024 * 1024 });
  if (r.status !== 200 || !/^image\//.test(r.mime)) throw new Error(`gambar gagal diunduh (HTTP ${r.status})`);
  return r.buffer;
}

export default [
  { sec: 'Gambar', slow: true, cooldown: 8, name: 'pixiv', desc: 'Cari artwork di Pixiv', usage: '<kata kunci>',
    run: safe(async (ctx) => {
      const text = String(ctx.text || '').trim(), p = mainPrefix();
      if (!text) return ctx.reply(card('PIXIV', [`◇ ${p}pixiv hatsune miku`, `◇ ${p}pixivdl <link / id artwork>`]));
      if (illustId(text)) return download(ctx, illustId(text));
      if (SENSITIF.test(text)) throw new FriendlyError('Kata kunci itu tidak dilayani.');
      const body = await ajax(`search/artworks/${encodeURIComponent(text)}?word=${encodeURIComponent(text)}&order=date_d&mode=safe&p=1&s_mode=s_tag&type=all`);
      const items = (body?.illustManga?.data || []).filter((it) => it.id && !it.isAdContainer && isSafe(it)).slice(0, 8);
      if (!items.length) throw new FriendlyError('Artwork tidak ditemukan.');
      const caption = q([`✦ Hasil Pixiv: ${text}`, '', ...items.flatMap((it, i) => [`${i + 1}. ${it.title} - ${it.userName} (${it.pageCount} hal)`, `   ${p}pixivdl ${it.id}`])]);
      const thumb = await image(direct(items[0].url)).catch(() => null);
      return thumb ? ctx.send({ image: thumb, caption }, { quoted: ctx.m }) : ctx.reply(caption);
    }) },
  { sec: 'Gambar', slow: true, cooldown: 8, name: 'pixivdl', desc: 'Unduh artwork Pixiv', usage: '<link / id>',
    run: safe(async (ctx) => {
      const id = illustId(ctx.text);
      if (!id) throw new FriendlyError(`Contoh: ${mainPrefix()}pixivdl https://www.pixiv.net/artworks/12345678`);
      return download(ctx, id);
    }) },
];

async function download(ctx, id) {
  const d = await ajax(`illust/${id}`);
  if (!isSafe({ xRestrict: d.xRestrict, sl: d.sl, tags: d.tags?.tags })) throw new FriendlyError('Artwork ini berkonten dewasa / sensitif, tidak bisa dikirim.');
  const pages = ((await ajax(`illust/${id}/pages`)) || []).slice(0, 10);
  let sent = 0;
  for (const pg of pages) {
    try {
      const buf = await image(direct(pg.urls?.original || pg.urls?.regular));
      await ctx.send({ image: buf, caption: sent ? undefined : q([`✦ ${d.illustTitle || d.title}`, `◇ Artis : ${d.userName}`, `◇ Suka : ${d.likeCount || 0}`, `◇ https://www.pixiv.net/artworks/${id}`]) }, { quoted: ctx.m });
      sent++;
    } catch (e) { console.log('[PIXIV]', e.message); }
  }
  if (!sent) throw new FriendlyError('Semua gambar gagal diunduh.');
}
