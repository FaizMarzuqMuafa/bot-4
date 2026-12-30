// .komiktamat : Komik yang sudah tamat
import { perintah, mulaiDaftar } from '../../Library/Komik/inti.js';

export default perintah({ name: 'komiktamat', desc: 'Komik yang sudah tamat', run: async (ctx) => {
  await mulaiDaftar(ctx, 'Komik Tamat', { jenis: 'katalog', opsi: { status: 'COMPLETED', sortBy: 'popular' } });
} });
