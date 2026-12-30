// .komikinfo <judul> : langsung buka detail + daftar chapter
import { perintah, satuKomik, bukaKomik, FriendlyError } from '../../Library/Komik/inti.js';
import { mainPrefix } from '../../Library/Core/settings.js';

export default perintah({ name: 'komikinfo', alias: ['komikdetail'], desc: 'Detail komik', usage: '<judul>', run: async (ctx) => {
  const q = String(ctx.text || '').trim();
  if (!q) throw new FriendlyError(`Contoh: ${mainPrefix()}komikinfo blue lock`);
  await bukaKomik(ctx, (await satuKomik(q)).slug);
} });
