// .komikpilih : Buka komik terpilih (dipakai tombol)
import { tersembunyi, ambilSesi, bukaKomik, FriendlyError } from '../../Library/Komik/inti.js';

export default tersembunyi({ name: 'komikpilih', desc: 'Buka komik terpilih', run: async (ctx) => {
  const { sid, s, sisa } = ambilSesi(ctx, 'daftar');
  const m = s.items?.[Number(sisa[0]) - 1];
  if (!m) throw new FriendlyError('Nomor tidak ada di daftar.');
  await bukaKomik(ctx, m.slug, sid);
} });
