// .lirikbrat (alias .lirikvid2) = video lirik gaya brat, .lirikbratstc = stiker bersuara. Tanpa API key. (versi Mora)
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { card, q } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { makeAudioMessage, sendAudioSticker } from '../../Library/Stiker/stk-audio.js';
import { getMedia } from '../../Library/Stiker/stk-media.js';
import { makeLirikBrat } from '../../Library/Musik/lirikbrat.js';

export default [
{
  sec: 'Lirik & Kenali', slow: true, cooldown: 20, name: 'lirikbrat', alias: ['lirikvid2'],
  desc: 'Video lirik gaya brat', usage: '<judul - artis> [| potongan lirik | 1:15 | 1:15-1:25 | awal] [--thumnail] [--rbg]',
  run: safe(async (ctx) => {
  const p = mainPrefix(), text = String(ctx.text || '').trim();
    if (!text) return ctx.reply(card('LIRIK BRAT', [`◇ ${p}lirikbrat hati-hati di jalan - tulus (reff otomatis)`, `◇ ${p}lirikbrat hati-hati di jalan - tulus | reff`, `◇ ${p}lirikbrat hati-hati di jalan - tulus | 1:15`, `◇ ${p}lirikbrat hati-hati di jalan - tulus | 1:15-1:25`, '', `◈ Pilih bagian lagu (setelah tanda |)`, `◇ reff = bagian reff, awal = dari awal`, `◇ 1:15 = mulai menit itu, 1:15-1:25 = rentang`, `◇ Potongan lirik = mulai dari lirik itu`, '', `◈ Foto di kanan`, `◇ Foto sendiri: kirim / reply foto + ${p}lirikbrat dinda - masdo`, `◇ Hapus latar foto yang di-reply: ${p}lirikbrat dinda - masdo --rbg`, `◇ Sampul Spotify: ${p}lirikbrat dinda - masdo --thumnail`, `◇ Sampul tanpa latar: ${p}lirikbrat dinda - masdo --thumnail --rbg`, `◇ Gabung: ${p}lirikbrat dinda - masdo --thumnail | reff`, '', `◇ Versi stiker: ${p}lirikbratstc monokrom - tulus`]));
    const r = await makeLirikBrat(text, { foto: (await getMedia(ctx, ['image']))?.buffer });
    return ctx.send({ video: r.video, mimetype: 'video/mp4', caption: q([`✦ ${r.title}`, `◇ Artis : ${r.artist}`, `◇ Bagian : ${r.mode}`]) }, { quoted: ctx.m });
  }),
}, {
  sec: 'Teks & Meme', slow: true, cooldown: 20, name: 'lirikbratstc', alias: ['lirikbratstiker', 'stclirikbrat'],
  desc: 'Stiker audio lirik gaya brat', usage: '<judul - artis> [| potongan lirik | 1:15 | 1:15-1:25 | awal] [--thumnail] [--rbg]',
  run: safe(async (ctx) => {
  const p = mainPrefix(), text = String(ctx.text || '').trim();
    if (!text) return ctx.reply(card('LIRIK BRAT STIKER', [`◇ ${p}lirikbratstc hati-hati di jalan - tulus (reff otomatis)`, `◇ ${p}lirikbratstc hati-hati di jalan - tulus | reff`, `◇ ${p}lirikbratstc hati-hati di jalan - tulus | 1:15`, `◇ ${p}lirikbratstc hati-hati di jalan - tulus | 1:15-1:25`, '', `◈ Pilih bagian lagu (setelah tanda |)`, `◇ reff = bagian reff, awal = dari awal`, `◇ 1:15 = mulai menit itu, 1:15-1:25 = rentang`, `◇ Potongan lirik = mulai dari lirik itu`, '', `◈ Foto di kanan`, `◇ Foto sendiri: kirim / reply foto + ${p}lirikbratstc dinda - masdo`, `◇ Hapus latar foto yang di-reply: ${p}lirikbratstc dinda - masdo --rbg`, `◇ Sampul Spotify: ${p}lirikbratstc dinda - masdo --thumnail`, `◇ Sampul tanpa latar: ${p}lirikbratstc dinda - masdo --thumnail --rbg`, `◇ Gabung: ${p}lirikbratstc dinda - masdo --thumnail | reff`, '', `◇ Versi video: ${p}lirikbrat monokrom - tulus`]));
    const r = await makeLirikBrat(text, { stiker: true, foto: (await getMedia(ctx, ['image']))?.buffer });
    try {
      const audio = await makeAudioMessage(ctx.sock, r.ogg, r.seconds, ctx.jid);
      return await sendAudioSticker(ctx.sock, ctx.jid, r.webp, true, audio);
    } catch (e) {
      console.log('[LIRIKBRATSTC] stiker gagal:', e?.message || e);
      throw new FriendlyError(`Stikernya gagal dikirim. Coba lagi, atau pakai versi video: ${p}lirikbrat`);
    }
  }),
}];
