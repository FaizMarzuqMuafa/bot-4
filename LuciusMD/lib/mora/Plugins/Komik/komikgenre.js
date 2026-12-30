// .komikgenre [genre] : daftar komik per genre; tanpa isi -> tombol pilih genre
import { perintah, tersembunyi, mulaiDaftar, api, hatsu, genreAman, cut, FriendlyError } from '../../Library/Komik/inti.js';
import { card } from '../../Library/Menu/ui.js';
import { sendPickCard } from '../../Library/Core/listbtn.js';

async function menu(ctx, mau) {
  const semua = (await api(hatsu.genres())).filter((g) => genreAman(g.name) && genreAman(g.slug)).sort((a, b) => (b.count || 0) - (a.count || 0));
  if (!semua.length) throw new FriendlyError('Daftar genre kosong.');
  const total = Math.ceil(semua.length / 25), hal = Math.min(total, Math.max(1, Number(mau) || 1));
  const rows = semua.slice((hal - 1) * 25, hal * 25).map((g) => ({ header: '', title: cut(g.name, 24), description: g.count ? `${g.count} judul` : '', id: `cmd:komikgenre ${g.slug}` }));
  if (hal > 1) rows.push({ header: '', title: `⬅️ Halaman ${hal - 1}`, description: '', id: `cmd:komikgenrehal ${hal - 1}` });
  if (hal < total) rows.push({ header: '', title: `➡️ Halaman ${hal + 1}`, description: '', id: `cmd:komikgenrehal ${hal + 1}` });
  await sendPickCard(ctx, { text: card('KOMIK', ['🏷️ Genre Komik', `${semua.length} genre · halaman ${hal}/${total}`, '', 'Tekan Pilih Genre.']), title: 'Genre', buttonTitle: '🏷️ Pilih Genre', rows, perBagian: 30, footer: `Halaman ${hal}/${total}` });
}

export default [
  perintah({ name: 'komikgenre', desc: 'Komik berdasarkan genre', usage: '[genre]', run: async (ctx) => {
    const g = String(ctx.text || '').trim().toLowerCase();
    if (!g) return menu(ctx, 1);
    if (!genreAman(g)) throw new FriendlyError('Genre dewasa tidak tersedia.');
    await mulaiDaftar(ctx, `Genre: ${cut(g.replace(/-/g, ' '), 30)}`, { jenis: 'genre', slug: g.replace(/\s+/g, '-') });
  } }),
  tersembunyi({ name: 'komikgenrehal', desc: 'Pindah halaman genre (tombol)', run: (ctx) => menu(ctx, ctx.args?.[0]) }),
];
