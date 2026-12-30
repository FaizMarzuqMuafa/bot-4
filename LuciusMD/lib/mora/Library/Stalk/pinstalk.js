/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 */
// Library/Stalk/pinstalk.js — stalk Pinterest tanpa API key.

import { Blocked, meta, nf, user, http } from './stalkutil.js';

// Pinterest (resource API web publik, cadangan: meta halaman)
export async function pinterest(p) {
  const u = user(p);
  const data = encodeURIComponent(JSON.stringify({ options: { username: u, field_set_key: 'profile' }, context: {} }));
  const r = await http(`https://www.pinterest.com/resource/UserResource/get/?source_url=${encodeURIComponent(`/${u}/`)}&data=${data}`, { json: true, headers: { 'x-requested-with': 'XMLHttpRequest', 'x-pinterest-pws-handler': 'www/[username].js' } });
  const d = r.json?.resource_response?.data;
  if (d?.username) return d;
  if (r.status === 404 || r.json?.resource_response?.status === 'failure') throw nf(`Akun Pinterest "${u}"`);
  const h = await http(`https://www.pinterest.com/${encodeURIComponent(u)}/`);
  const t = meta(h.text, 'og:title'); if (!t) throw new Blocked('pinterest: diblokir / bentuk data berubah');
  return { username: u, full_name: t.replace(/\s*\(.*$/, ''), about: meta(h.text, 'og:description'), image_xlarge_url: meta(h.text, 'og:image') };
}
