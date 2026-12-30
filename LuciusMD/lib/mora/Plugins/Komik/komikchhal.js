// .komikchhal : Pindah halaman daftar chapter (dipakai tombol)
import { tersembunyi, ambilSesi, tampilChapter } from '../../Library/Komik/inti.js';

export default tersembunyi({ name: 'komikchhal', desc: 'Pindah halaman daftar chapter', run: async (ctx) => {
  const { sid, sisa } = ambilSesi(ctx, 'komik');
  await tampilChapter(ctx, sid, sisa[0]);
} });
