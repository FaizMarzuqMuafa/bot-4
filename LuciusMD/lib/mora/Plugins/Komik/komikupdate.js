// .komikupdate : Komik yang baru diupdate
import { perintah, mulaiDaftar, api, hatsu } from '../../Library/Komik/inti.js';

export default perintah({ name: 'komikupdate', desc: 'Komik yang baru diupdate', run: async (ctx) => {
  await mulaiDaftar(ctx, 'Baru Diupdate', { jenis: 'tetap', items: await api(hatsu.updated()) });
} });
