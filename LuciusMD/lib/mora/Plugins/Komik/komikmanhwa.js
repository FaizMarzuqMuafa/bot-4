// .komikmanhwa : Daftar manhwa
import { perintah, mulaiDaftar } from '../../Library/Komik/inti.js';

export default perintah({ name: 'komikmanhwa', desc: 'Daftar manhwa', run: async (ctx) => {
  await mulaiDaftar(ctx, 'Manhwa', { jenis: 'katalog', opsi: { type: 'MANHWA', sortBy: 'popular' } });
} });
