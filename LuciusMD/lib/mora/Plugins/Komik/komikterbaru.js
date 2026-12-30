// .komikterbaru : Komik rilis terbaru
import { perintah, mulaiDaftar, api, hatsu } from '../../Library/Komik/inti.js';

export default perintah({ name: 'komikterbaru', desc: 'Komik rilis terbaru', run: async (ctx) => {
  await mulaiDaftar(ctx, 'Komik Terbaru', { jenis: 'tetap', items: await api(hatsu.newReleases()) });
} });
