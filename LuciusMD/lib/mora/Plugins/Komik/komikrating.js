// .komikrating : Komik skor tertinggi
import { perintah, mulaiDaftar } from '../../Library/Komik/inti.js';

export default perintah({ name: 'komikrating', desc: 'Komik skor tertinggi', run: async (ctx) => {
  await mulaiDaftar(ctx, 'Skor Tertinggi', { jenis: 'katalog', opsi: { sortBy: 'rating' } });
} });
