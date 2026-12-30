// .komikongoing : Komik yang masih berjalan
import { perintah, mulaiDaftar } from '../../Library/Komik/inti.js';

export default perintah({ name: 'komikongoing', desc: 'Komik yang masih berjalan', run: async (ctx) => {
  await mulaiDaftar(ctx, 'Komik Ongoing', { jenis: 'katalog', opsi: { status: 'ONGOING', sortBy: 'popular' } });
} });
