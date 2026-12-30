/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 */
// Library/Stalk/tgstalk.js — stalk Telegram tanpa API key.

import { Blocked, dec, meta, num, nf, user, http } from './stalkutil.js';

// Telegram (halaman publik t.me)
export async function telegram(p) {
  const u = user(p).replace(/^.*t\.me\//i, '').split(/[/?#]/)[0];
  const r = await http(`https://t.me/${encodeURIComponent(u)}`);
  if (r.status !== 200) throw new Blocked(`telegram: HTTP ${r.status}`);
  const title = dec(/<div class="tgme_page_title"[^>]*>\s*<span[^>]*>([\s\S]*?)<\/span>/.exec(r.text)?.[1] || '').replace(/<[^>]+>/g, '').trim();
  const extra = dec(/<div class="tgme_page_extra">([\s\S]*?)<\/div>/.exec(r.text)?.[1] || '').replace(/<[^>]+>/g, '').trim();
  const desc = dec(/<div class="tgme_page_description[^"]*"[^>]*>([\s\S]*?)<\/div>/.exec(r.text)?.[1] || '').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').trim();
  const photo = /<img class="tgme_page_photo_image"[^>]+src="([^"]+)"/.exec(r.text)?.[1] || meta(r.text, 'og:image');
  if (!title && !photo) throw nf(`Akun / kanal Telegram "${u}"`);
  const subs = /([\d\s]+)\s*(subscribers|members)/i.exec(extra);
  const isBot = /bot$/i.test(u) || /tgme_page_action[\s\S]{0,300}Start Bot/i.test(r.text);
  return {
    name: title || u, username: u, bio: desc, avatar: photo,
    type: subs ? (/subscribers/i.test(subs[2]) ? 'Channel' : 'Grup') : isBot ? 'Bot' : 'Akun',
    subscribers: subs ? num(subs[1]) : null, bot: isBot || undefined, verified: /tgme_page_title[\s\S]{0,200}verified-icon|class="verified-icon"/.test(r.text) || undefined,
  };
}
