// .igreels <kata kunci> : cari Reels Instagram (API Theresav) -> carousel AI Rich.
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { apiGet } from '../../Library/Musik/theresav.js';
import { info } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { sendReels } from '../../Library/Menu/Rich/kartu.js';

export default {
  sec: 'Cari', slow: true, cooldown: 10, name: 'igreels', alias: ['reels', 'igsearch'], desc: 'Cari Reels Instagram, tampil sebagai carousel', usage: '<kata kunci>',
  run: safe(async (ctx) => {
    const query = (ctx.text || '').trim();
    if (!query) return ctx.reply(info(`Contoh: ${mainPrefix()}igreels kucing lucu`));
    const { json } = await apiGet('/search/instagram', { q: query }).catch((e) => {
      if (/404/.test(e?.message || '')) throw new FriendlyError('Pencarian Reels lagi tidak tersedia: server API membalas 404 (endpoint-nya hilang atau pindah).');
      throw e;
    });
    const list = (json?.data?.reels || []).slice(0, 8).map((r) => ({
      title: String(r.caption || r.author?.username || 'Reels').slice(0, 80), icon: r.author?.profile_pic_url || r.thumbnail, thumb: r.thumbnail, video: r.video_url || r.url,
    })).filter((r) => r.thumb && r.video);
    if (!list.length) throw new FriendlyError('Reels tidak ditemukan.');
    await sendReels(ctx, `Reels: ${query}`, list);
  }),
};
