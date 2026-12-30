/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Stalk/bloodstrike.js — UID -> nickname Blood Strike (NetEase) lewat endpoint publik pay.neteasegames.com, tanpa API key / akun.
// Dipakai Plugins/Stalk/stalkbs.js. includePii BAWAAN false: login NetEase (username) dan account ID tidak pernah dibaca/ditampilkan bot.
const BASE = 'https://pay.neteasegames.com/gameclub';
const ALIAS = 'BloodStrike';
const HOST = -1;
const CLIENTS = ['gameclub', 'longe', 'envoy', 'fulgurite'];

const request = async (path, params) => {
  const url = new URL(BASE + path);
  Object.entries(params ?? {}).forEach(([k, v]) => v !== undefined && url.searchParams.set(k, String(v)));
  const res = await fetch(url, { headers: { accept: 'application/json', 'x-requested-with': 'XMLHttpRequest' } });
  const body = await res.text();
  let json = body;
  try { json = JSON.parse(body); } catch {}
  return { status: res.status, data: json };
};

const digits = (raw) => String(raw ?? '').replace(/[^0-9]/g, '');

const pick = (data) => ({
  nickname: data.rolename ?? null,
  uid: data.show_roleid ?? null,
  internalRoleId: data.roleid ?? null,
  accountId: data.aid ?? null,
  country: data.alpha2 ?? null,
  hostId: data.hostid ?? null,
  shipHostId: data.ship_hostid ?? null,
  level: data.level ?? null,
  channel: data.login_app_channel ?? null,
  account: data.username ?? null,
  limits: { products: data.product_limit ?? [], whitelist: data.product_whitelist ?? [], period: data.period_purchase_limit ?? [] },
});

const fromBody = ({ status, data }, includePii) => {
  const ok = status === 200 && data?.code === '0000' && data?.data;
  const picked = ok ? pick(data.data) : null;
  if (picked && !includePii) {
    picked.account = undefined;
    picked.accountId = undefined;
  }
  return {
    ok: Boolean(ok),
    status,
    code: data?.code ?? null,
    message: data?.msg ?? (ok ? null : data?.message ?? null),
    ...(ok ? picked : { reason: data?.code === '0206' ? 'not_found' : 'error' }),
    raw: includePii ? data : undefined,
  };
};

export const aliases = () => request('/games').then((r) => (r.data?.data ?? []).map((g) => g.gameid_alias ?? g.alias ?? g));

export const servers = (alias = ALIAS) => request(`/servers/${encodeURIComponent(alias)}`);

export const gameInfo = (alias = ALIAS, lan = 'en') => request(`/games/${encodeURIComponent(alias)}`, { lan_code: lan });

export const resolveRole = async (uid, { alias = ALIAS, host = HOST, client = 'gameclub', includePii = false } = {}) => {
  const id = digits(uid);
  if (!id) throw new Error('uid must contain digits');
  if (!CLIENTS.includes(client)) throw new Error(`client must be one of ${CLIENTS.join(', ')}`);
  const res = await request(`/${encodeURIComponent(alias)}/${host}/login-role`, { roleid: id, client_type: client });
  return { ...fromBody(res, includePii), query: { alias, host, uid: id, client } };
};

export const lookup = resolveRole;
export const uidInfo = (uid, options) => resolveRole(uid, options);

export const batchLookup = async (uids, options) => {
  const list = [...new Set((Array.isArray(uids) ? uids : String(uids).split(/[\s,;]+/)).map(digits).filter(Boolean))];
  const results = [];
  for (const uid of list) {
    try { results.push(await resolveRole(uid, options)); }
    catch (error) { results.push({ ok: false, uid, reason: 'exception', message: error.message }); }
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
  return results;
};

export default { resolveRole, lookup, uidInfo, batchLookup, servers, gameInfo, aliases, CLIENTS, ALIAS };
