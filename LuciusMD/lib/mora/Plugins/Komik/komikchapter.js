// .komikchapter <judul> : daftar chapter
import { perintah, satuKomik, sesiDariSlug, tampilChapter, FriendlyError } from '../../Library/Komik/inti.js';
import { mainPrefix } from '../../Library/Core/settings.js';

export default perintah({ name: 'komikchapter', desc: 'Daftar chapter komik', usage: '<judul>', run: async (ctx) => {
  const q = String(ctx.text || '').trim();
  if (!q) throw new FriendlyError(`Contoh: ${mainPrefix()}komikchapter blue lock`);
  await tampilChapter(ctx, await sesiDariSlug(ctx, (await satuKomik(q)).slug), 1);
} });
