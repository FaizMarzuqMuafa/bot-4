// .komikbaca <judul> <chapter> : langsung ke chapter tertentu
import { perintah, satuKomik, sesiDariSlug, sesi, tampilBaca, FriendlyError } from '../../Library/Komik/inti.js';
import { mainPrefix } from '../../Library/Core/settings.js';

export default perintah({ name: 'komikbaca', alias: ['bacakomik'], desc: 'Baca chapter komik', usage: '<judul> <chapter>', run: async (ctx) => {
  const m = String(ctx.text || '').trim().match(/^(.+?)\s+(?:ch(?:apter)?\.?\s*)?(\d+(?:[.,]\d+)?)$/i);
  if (!m) throw new FriendlyError(`Contoh: ${mainPrefix()}komikbaca blue lock 1`);
  const sid = await sesiDariSlug(ctx, (await satuKomik(m[1])).slug);
  const n = sesi(sid).ch.findIndex((c) => Number(c) === Number(m[2].replace(',', '.'))) + 1;
  if (!n) throw new FriendlyError(`Chapter ${m[2]} tidak ada. Cek ${mainPrefix()}komikchapter ${m[1]}`);
  await tampilBaca(ctx, sid, n);
} });
