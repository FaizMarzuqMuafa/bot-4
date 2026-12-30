// .komik <judul> : cari komik. Tanpa judul -> menu komik bertombol.
import { perintah, cariKomik, mulaiDaftar, cut } from '../../Library/Komik/inti.js';
import { card } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { sendPickCard } from '../../Library/Core/listbtn.js';

const MENU = [['komikterbaru', 'Rilis terbaru'], ['komikupdate', 'Baru diupdate'], ['komikpopuler', 'Paling populer'], ['komikrating', 'Skor tertinggi'], ['komikunggulan', 'Pilihan unggulan'], ['komikproject', 'Project Hatsu'], ['komikmanga', 'Manga (Jepang)'], ['komikmanhwa', 'Manhwa (Korea)'], ['komikmanhua', 'Manhua (China)'], ['komikongoing', 'Masih berjalan'], ['komiktamat', 'Sudah tamat'], ['komikgenre', 'Pilih genre'], ['komikaz', 'Urut A-Z'], ['komikrandom', 'Komik acak']];

export default perintah({ name: 'komik', alias: ['manga', 'komikcari'], desc: 'Cari komik lalu baca', usage: '<judul>', run: async (ctx) => {
  const q = String(ctx.text || '').trim(), p = mainPrefix();
  if (q) return mulaiDaftar(ctx, `Hasil: ${cut(q, 34)}`, { jenis: 'tetap', items: await cariKomik(q) });
  await sendPickCard(ctx, {
    text: card('KOMIK', ['📚 Menu Komik', '', `◇ ${p}komik <judul>`, `◇ ${p}komikbaca <judul> <chapter>`, '', 'Pilihan lain ada di tombol.']),
    title: 'Menu', buttonTitle: '📚 Menu Komik', rows: MENU.map(([c, d]) => ({ header: '', title: d, description: `${p}${c}`, id: `cmd:${c}` })),
  });
} });
