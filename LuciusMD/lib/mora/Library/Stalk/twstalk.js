/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 */
// Library/Stalk/twstalk.js — stalk Twitter / X tanpa API key.

import { Blocked, nf, user, http } from './stalkutil.js';

// Twitter / X (endpoint syndication publik; bio & tweet tidak selalu tersedia)
export async function twitter(p) {
  const u = user(p);
  const t = await http(`https://syndication.twitter.com/srv/timeline-profile/screen-name/${encodeURIComponent(u)}`);
  const nd = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(t.text)?.[1];
  if (nd) {
    try {
      const entries = JSON.parse(nd)?.props?.pageProps?.timeline?.entries || [];
      const tweets = entries.map((e) => e?.content?.tweet).filter(Boolean);
      const us = tweets.find((x) => x.user?.screen_name?.toLowerCase() === u.toLowerCase())?.user || tweets[0]?.user;
      if (us) return { ...us, profile_image_url_https: String(us.profile_image_url_https || '').replace('_normal', '_400x400'), tweets: tweets.slice(0, 3).map((x) => ({ text: x.full_text || x.text })) };
    } catch { /* lanjut ke cadangan */ }
  }
  const f = await http(`https://cdn.syndication.twimg.com/widgets/followbutton/info.json?screen_names=${encodeURIComponent(u)}`, { json: true });
  const o = Array.isArray(f.json) ? f.json[0] : null;
  if (o) return { ...o, profile_image_url_https: String(o.profile_image_url_https || '').replace('_normal', '_400x400') };
  if (Array.isArray(f.json) && !f.json.length) throw nf(`Akun X "${u}"`);
  throw new Blocked('twitter: diblokir / bentuk data berubah');
}
