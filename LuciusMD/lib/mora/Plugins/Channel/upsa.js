/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// .upsa : kirim stiker audio (stiker bersuara) ke saluran.
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';
import { ok } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { getMedia } from '../../Library/Stiker/stk-media.js';
import { addExif, audioToOgg, imageToWebp, videoToWebp, compressVideo, packDefault, authorDefault, MAX_AUDIO_SEC } from '../../Library/Stiker/stk-core.js';
import { makeAudioMessage, sendAudioSticker } from '../../Library/Stiker/stk-audio.js';
import { channelTarget, mustPost, splitRef } from '../../Library/Channel/chantarget.js';

export default {
  sec: 'Kirim', slow: true, name: 'upsa', alias: ['upstikeraudio', 'upchsaudio'], desc: 'Kirim stiker audio ke saluran', usage: '[link saluran] (balas stiker audio / video)', owner: true,
  run: safe(async (ctx) => {
    const p = mainPrefix();
    const help = `Cara pakai:\n> Balas stiker audio dengan ${p}upsa\n> Balas / kirim video dengan ${p}upsa\n> Kirim foto + caption ${p}upsa sambil membalas audio`;
    const media = await getMedia(ctx, ['video', 'image', 'sticker']);
    if (!media) throw new FriendlyError(help);
    if (media.buffer.length > 64 * 1048576) throw new FriendlyError('File terlalu besar (maks 64 MB).');
    if (media.audioLost) throw new FriendlyError('Suara stiker itu gagal diambil. Kirim ulang stikernya lalu coba lagi.');
    const t = mustPost(await channelTarget(ctx.sock, splitRef(ctx.args).ref));

    let webp, animated, source;
    if (media.kind === 'sticker' && media.audio) { webp = media.buffer; animated = media.animated; source = media.audio.buffer; }
    else {
      const extra = media.from === 'own' ? await getMedia(ctx, ['audio'], { src: 'quoted' }) : null;
      source = extra?.buffer || (media.kind === 'video' ? media.buffer : null);
      if (!source) throw new FriendlyError(help);
      try {
        if (media.kind === 'video') { const c = await compressVideo(media.buffer, { maxSec: MAX_AUDIO_SEC, force: false }); webp = (await videoToWebp(c.buffer, { maxSec: MAX_AUDIO_SEC })).webp; animated = true; }
        else if (media.kind === 'image') { webp = await imageToWebp(media.buffer); animated = false; }
        else { webp = media.buffer; animated = media.animated; }
        webp = await addExif(webp, packDefault(), authorDefault());
      } catch (e) { throw new FriendlyError(e.message); }
    }
    let a;
    try { a = await audioToOgg(source, MAX_AUDIO_SEC); } catch (e) { throw new FriendlyError(e.message); }
    const audio = await makeAudioMessage(ctx.sock, a.ogg, a.seconds, t.jid);
    await sendAudioSticker(ctx.sock, t.jid, webp, animated, audio);
    return ctx.reply(ok(`Stiker audio terkirim ke ${t.name || t.jid}.`));
  }),
};
