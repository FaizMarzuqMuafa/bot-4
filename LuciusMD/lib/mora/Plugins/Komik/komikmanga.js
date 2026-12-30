// .komikmanga : Daftar manga
import { perintah, mulaiDaftar } from '../../Library/Komik/inti.js';

export default perintah({ name: 'komikmanga', desc: 'Daftar manga', run: async (ctx) => {
  await mulaiDaftar(ctx, 'Manga', { jenis: 'katalog', opsi: { type: 'MANGA', sortBy: 'popular' } });
} });
