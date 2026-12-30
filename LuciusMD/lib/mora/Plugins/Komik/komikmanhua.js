// .komikmanhua : Daftar manhua
import { perintah, mulaiDaftar } from '../../Library/Komik/inti.js';

export default perintah({ name: 'komikmanhua', desc: 'Daftar manhua', run: async (ctx) => {
  await mulaiDaftar(ctx, 'Manhua', { jenis: 'katalog', opsi: { type: 'MANHUA', sortBy: 'popular' } });
} });
