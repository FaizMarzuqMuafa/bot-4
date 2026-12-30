// .komikunggulan : Komik unggulan
import { perintah, mulaiDaftar, api, hatsu } from '../../Library/Komik/inti.js';

export default perintah({ name: 'komikunggulan', desc: 'Komik unggulan', run: async (ctx) => {
  await mulaiDaftar(ctx, 'Komik Unggulan', { jenis: 'tetap', items: await api(hatsu.featured()) });
} });
