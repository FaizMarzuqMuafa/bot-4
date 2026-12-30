/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 */
// Library/Stalk/ghstalk.js — stalk GitHub tanpa API key.

import { FriendlyError } from '../Core/Jaringan/netutil.js';
import { Blocked, nf, user, http } from './stalkutil.js';

// GitHub (API resmi, tanpa key; batas ±60 permintaan/jam per IP)
export async function github(p) {
  const u = user(p); const r = await http(`https://api.github.com/users/${encodeURIComponent(u)}`, { json: true, headers: { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' }, ua: 'MoraMD-Stalk' });
  if (r.status === 404) throw nf(`Akun GitHub "${u}"`);
  if (r.status === 403 || r.status === 429) throw new FriendlyError('Batas permintaan GitHub habis (±60 per jam per IP). Coba lagi nanti.');
  if (!r.json?.login) throw new Blocked('github: bentuk data tak dikenal');
  return r.json;
}
