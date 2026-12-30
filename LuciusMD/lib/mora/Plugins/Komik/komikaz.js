// .komikaz : Semua komik urut A-Z
import { perintah, mulaiDaftar } from '../../Library/Komik/inti.js';

export default perintah({ name: 'komikaz', desc: 'Semua komik urut A-Z', run: async (ctx) => {
  await mulaiDaftar(ctx, 'Komik A-Z', { jenis: 'katalog', opsi: { sortBy: 'title', sort: 'asc' } });
} });
