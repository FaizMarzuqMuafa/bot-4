/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 */
// Library/Stalk/ytstalk.js — stalk YouTube tanpa API key.

import { Blocked, meta, num, nf, user, http } from './stalkutil.js';

// YouTube (meta halaman kanal + teks hitungan)
export async function youtube(p) {
  const h = user(p), r = await http(`https://www.youtube.com/@${encodeURIComponent(h)}?hl=en`, { headers: { cookie: 'CONSENT=YES+1; SOCS=CAI' } });
  if (r.status === 404) throw nf(`Kanal YouTube "@${h}"`);
  const title = meta(r.text, 'og:title'); if (!title) throw new Blocked('youtube: halaman tanpa meta (consent / diblokir)');
  const pick = (re) => num(re.exec(r.text)?.[1]);
  return {
    title, handle: `@${h}`, description: meta(r.text, 'og:description'), avatar: meta(r.text, 'og:image'),
    subscribers: pick(/([\d.,]+[KMB]?)\s*subscribers/i), videos: pick(/([\d.,]+[KMB]?)\s*videos/i), views: pick(/([\d,]{4,})\s*views/i),
    channel_id: /youtube\.com\/channel\/(UC[\w-]{20,})/.exec(r.text)?.[1] || '', url: `https://youtube.com/@${h}`,
  };
}
