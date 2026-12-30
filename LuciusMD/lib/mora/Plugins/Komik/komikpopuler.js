// .komikpopuler : Komik paling populer
import { perintah, mulaiDaftar } from '../../Library/Komik/inti.js';

export default perintah({ name: 'komikpopuler', desc: 'Komik paling populer', run: async (ctx) => {
  await mulaiDaftar(ctx, 'Komik Populer', { jenis: 'katalog', opsi: { sortBy: 'popular' } });
} });
