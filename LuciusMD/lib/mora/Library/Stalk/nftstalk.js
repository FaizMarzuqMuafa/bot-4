/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 */
// Library/Stalk/nftstalk.js — stalk Telegram NFT Gift tanpa API key.

import { Blocked, meta, nf, http } from './stalkutil.js';

// Telegram NFT Gift
export async function tgnft(p) {
  const slug = String(p.url ?? '').replace(/^.*t\.me\/nft\//i, '').split(/[/?#]/)[0];
  const r = await http(`https://t.me/nft/${encodeURIComponent(slug)}`);
  if (r.status !== 200) throw new Blocked(`tgnft: HTTP ${r.status}`);
  const title = meta(r.text, 'og:title'), desc = meta(r.text, 'og:description'), img = meta(r.text, 'og:image');
  if (!title || /^Telegram:/i.test(title)) throw nf(`NFT "${slug}"`);
  const kv = {}; for (const line of desc.split(/\n+/)) { const m = /^([^:]{2,20}):\s*(.+)$/.exec(line.trim()); if (m) kv[m[1].trim().toLowerCase()] = m[2].trim(); }
  return { name: title, slug, image: img, model: kv.model || '', backdrop: kv.backdrop || '', symbol: kv.symbol || '', owner: kv.owner || '', link: `https://t.me/nft/${slug}` };
}
