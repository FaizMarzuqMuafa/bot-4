// .komikpdf : Kirim chapter sebagai PDF (dipakai tombol)
import { tersembunyi, ambilSesi } from '../../Library/Komik/inti.js';
import { kirimPdf } from '../../Library/Komik/baca.js';

export default tersembunyi({ name: 'komikpdf', card: true, desc: 'Kirim chapter sebagai PDF', run: async (ctx) => {
  const { sid, sisa } = ambilSesi(ctx, 'komik');
  await kirimPdf(ctx, sid, sisa[0]);
} });
