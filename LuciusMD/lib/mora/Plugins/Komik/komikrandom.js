// .komikrandom : buka satu komik acak dari daftar populer
import { perintah, bukaKomik, api, hatsu, aman, FriendlyError } from '../../Library/Komik/inti.js';

export default perintah({ name: 'komikrandom', alias: ['komikacak'], desc: 'Komik acak', run: async (ctx) => {
  const r = await api(hatsu.catalog({ sortBy: 'popular', page: 1 + Math.floor(Math.random() * 40) }));
  const items = r.items.filter(aman);
  if (!items.length) throw new FriendlyError('Belum dapat komik acak, coba lagi.');
  await bukaKomik(ctx, items[Math.floor(Math.random() * items.length)].slug);
} });
