// .komikhal : Pindah halaman daftar komik (dipakai tombol)
import { tersembunyi, ambilSesi, tampilDaftar } from '../../Library/Komik/inti.js';

export default tersembunyi({ name: 'komikhal', desc: 'Pindah halaman daftar komik', run: async (ctx) => {
  const { sid, sisa } = ambilSesi(ctx, 'daftar');
  await tampilDaftar(ctx, sid, sisa[0]);
} });
