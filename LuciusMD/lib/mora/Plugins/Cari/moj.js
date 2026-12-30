// .mojsearch <kata> : daftar video pendek Moj. .moj <kata | id> : kirim videonya.
import { card } from '../../Library/Menu/ui.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { searchPosts, getPost } from '../../Library/Tools/moj.mjs';

const find = async (q) => {
  const r = await searchPosts(q, { limit: 8 });
  const posts = (r.posts || r.items || r.results || (Array.isArray(r) ? r : [])).filter((p) => p?.id);
  if (!posts.length) throw new FriendlyError('Tidak ketemu. Moj kebanyakan konten India, coba kata Inggris.');
  return posts;
};

export default [
  { name: 'mojsearch', sec: 'Cari', slow: true, cooldown: 8, desc: 'Cari video pendek Moj', usage: '<kata>',
    run: safe(async (ctx) => {
      const q = String(ctx.text || '').trim();
      if (!q) return ctx.reply(card('MOJ', ['Contoh: .mojsearch dance']));
      const posts = await find(q);
      return ctx.reply(card('MOJ', [...posts.map((p, i) => `${i + 1}. ${String(p.caption || 'tanpa judul').slice(0, 50)}\n.moj ${p.id}`)]));
    }) },
  { name: 'moj', sec: 'Cari', slow: true, cooldown: 10, desc: 'Kirim video Moj', usage: '<kata | id>',
    run: safe(async (ctx) => {
      const q = String(ctx.text || '').trim();
      if (!q) return ctx.reply(card('MOJ', ['Contoh: .moj dance']));
      const p = /^\d{6,}$/.test(q) ? await getPost(q) : (await find(q))[0];
      const url = p.videoUrl || p.compressedVideoUrl;
      if (!url) throw new FriendlyError('Video tidak tersedia.');
      return ctx.send({ video: { url }, caption: String(p.caption || 'Moj').slice(0, 500) }, { quoted: ctx.m });
    }) },
];
