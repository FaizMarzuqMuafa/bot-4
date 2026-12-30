// .komikproject : Project Hatsu
import { perintah, mulaiDaftar, api, hatsu } from '../../Library/Komik/inti.js';

export default perintah({ name: 'komikproject', desc: 'Project Hatsu', run: async (ctx) => {
  await mulaiDaftar(ctx, 'Project Hatsu', { jenis: 'tetap', items: (await api(hatsu.project(25))).items });
} });
