// .komikgambar : Kirim chapter sebagai gambar (dipakai tombol)
import { tersembunyi, ambilSesi } from '../../Library/Komik/inti.js';
import { kirimGambar } from '../../Library/Komik/baca.js';

export default tersembunyi({ name: 'komikgambar', card: true, desc: 'Kirim chapter sebagai gambar', run: async (ctx) => {
  const { sid, sisa } = ambilSesi(ctx, 'komik');
  await kirimGambar(ctx, sid, sisa[0], sisa[1]);
} });
