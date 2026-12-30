// .komikch : Pilih chapter (dipakai tombol)
import { tersembunyi, ambilSesi, tampilBaca } from '../../Library/Komik/inti.js';

export default tersembunyi({ name: 'komikch', desc: 'Pilih chapter', run: async (ctx) => {
  const { sid, sisa } = ambilSesi(ctx, 'komik');
  await tampilBaca(ctx, sid, sisa[0]);
} });
