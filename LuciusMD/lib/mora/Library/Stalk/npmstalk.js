/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 */
// Library/Stalk/npmstalk.js — stalk NPM tanpa API key.

import { Blocked, nf, http } from './stalkutil.js';

// NPM (registry resmi)
export async function npm(p) {
  const n = String(p.name ?? '').trim(), enc = n.replace('/', '%2f');
  const r = await http(`https://registry.npmjs.org/${enc}`, { json: true, ua: 'MoraMD-Stalk' });
  if (r.status === 404) throw nf(`Package "${n}"`);
  if (!r.json?.name) throw new Blocked('npm: bentuk data tak dikenal');
  const j = r.json, latest = j['dist-tags']?.latest, v = j.versions?.[latest] || {};
  const [wk, mo] = await Promise.all(['last-week', 'last-month'].map((w) => http(`https://api.npmjs.org/downloads/point/${w}/${enc}`, { json: true, ua: 'MoraMD-Stalk' }).then((x) => x.json?.downloads ?? null).catch(() => null)));
  const author = typeof j.author === 'string' ? j.author : j.author?.name || v._npmUser?.name || j.maintainers?.[0]?.name || '';
  const repo = typeof j.repository === 'string' ? j.repository : j.repository?.url || '';
  return {
    name: j.name, description: j.description || '', version: latest || '', license: typeof j.license === 'object' ? j.license?.type : j.license || v.license || '', author,
    weekly_downloads: wk, monthly_downloads: mo, versions_count: Object.keys(j.versions || {}).length, created: j.time?.created, modified: j.time?.modified,
    homepage: j.homepage || '', repository: repo.replace(/^git\+/, '').replace(/\.git$/, '').replace(/^git:\/\//, 'https://'), keywords: (j.keywords || []).join(', '),
  };
}
