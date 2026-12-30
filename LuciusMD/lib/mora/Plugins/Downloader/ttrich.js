// .ttrich <link TikTok> : video tampil di dalam gelembung AI Rich (eksperimen). .tt biasa tidak berubah.
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { safeFetch } from '../../Library/Core/Jaringan/safefetch.js';
import { info } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { tikwm } from './tiktok.js';
import { waUpload, sendVideoRich } from '../../Library/Menu/Rich/kartu.js';

export default {
  sec: 'Video', slow: true, cooldown: 10, name: 'ttrich', alias: ['tiktokrich'], desc: 'TikTok tampil di kartu AI Rich (eksperimen)', usage: '<link TikTok>',
  run: safe(async (ctx) => {
    const link = `${ctx.text || ''} ${ctx.quoted?.text || ''}`.match(/https?:\/\/(?:[\w-]+\.)?tiktok\.com\/\S+/i)?.[0];
    if (!link) return ctx.reply(info(`Contoh: ${mainPrefix()}ttrich https://vt.tiktok.com/xxxx`));
    const d = await tikwm(link);
    if (!d.videos.length) throw new FriendlyError('Link itu tidak berisi video.');
    const res = await safeFetch(d.videos.at(-1), { timeout: 90_000, maxBytes: 40 * 1024 * 1024 });
    if (res.status >= 300 || !res.buffer?.length) throw new FriendlyError('Video gagal diunduh.');
    const url = await waUpload(ctx.sock, { video: res.buffer, mimetype: 'video/mp4' });
    const text = `TIKTOK DOWNLOADER\n\nAuthor: ${d.author || '-'}\n\nDuration: ${d.duration || 0} detik\n\nStats: ${d.views || 0} | ${d.likes || 0}\n\nCaption: ${d.title || '-'}`;
    await sendVideoRich(ctx, text, url, d.duration);
  }),
};
