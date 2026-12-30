/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Saklar fitur PER GRUP (game & rpg). Data: Database/group.db (tabel fitur_grup)  ->  { groups: { "<jid>": { name, game?: bool, rpg?: bool } } }
// Aturan: pengaturan khusus grup menang; grup tanpa pengaturan khusus mengikuti pengaturan global (settings.game / settings.rpg).
// Menfess TIDAK termasuk — menfess lewat chat pribadi, jadi tetap satu saklar global (.menfess on|off).
import { db, save } from '../Core/database.js';
import { settings, saveSettings, mainPrefix } from '../Core/settings.js';
import { ok, info } from '../Menu/ui.js';
import { onOff } from '../Core/cmdkit.js';

export const FEATURES = ['game', 'rpg'];
const d = db('owner/groupfeatures', { groups: {} });
const bool = (v) => typeof v === 'boolean';

/** Apakah fitur menyala di chat ini? jid grup (atau null/chat pribadi -> pengaturan global). */
export function featureOn(feature, jid) {
  const own = jid ? d.groups[jid]?.[feature] : undefined;
  return bool(own) ? own : settings[feature] !== false;
}
export const groupOverride = (feature, jid) => (bool(d.groups[jid]?.[feature]) ? d.groups[jid][feature] : null);

export function setGroupFeature(feature, jid, name, value) {
  const r = d.groups[jid] ||= { name: name || jid };
  if (name) r.name = name;
  r[feature] = !!value; r.at = Date.now();
  save('owner/groupfeatures');
}
export function resetGroupFeature(feature, jid) {
  const r = d.groups[jid]; if (!r || !bool(r[feature])) return false;
  delete r[feature];
  if (!FEATURES.some((f) => bool(r[f]))) delete d.groups[jid];
  save('owner/groupfeatures'); return true;
}
/** Hapus pengaturan khusus fitur ini di SEMUA grup. Return jumlah grup yang direset. */
export function resetAllGroups(feature) {
  let n = 0;
  for (const jid of Object.keys(d.groups)) if (resetGroupFeature(feature, jid)) n++;
  return n;
}
export const listOverrides = (feature) => Object.entries(d.groups).filter(([, r]) => bool(r[feature])).map(([jid, r]) => ({ jid, name: r.name || jid, on: r[feature] }));

/** Command .game / .rpg: di grup = grup itu saja; `all` = semua grup; di chat pribadi = pengaturan global (bawaan). */
export function featureCommand({ feature, label, sec = 'Mode', desc }) {
  const p = () => mainPrefix(), cmd = feature;
  const help = () => [
    `◇ ${p()}${cmd} on | off → grup ini saja`,
    `◇ ${p()}${cmd} on | off all → SEMUA grup`,
    `◇ ${p()}${cmd} reset → grup ini ikut bawaan`,
    `◇ ${p()}${cmd} list → grup dengan pengaturan khusus`,
  ].join('\n> ');
  return {
    sec, name: cmd, desc, usage: 'on | off [all] | reset | list', partner: true,
    async run(ctx) {
      const a0 = String(ctx.args[0] || '').toLowerCase(), all = /^(all|semua|global)$/.test(String(ctx.args[1] || '').toLowerCase());
      const jid = ctx.isGroup ? ctx.jid : null;
      if (a0 === 'list' || a0 === 'daftar') {
        const l = listOverrides(feature);
        return ctx.reply(info(`${label} bawaan (global): *${settings[feature] !== false ? 'on' : 'off'}*\n> Grup dengan pengaturan khusus: ${l.length || 'tidak ada'}${l.length ? '\n> ' + l.map((x) => `${x.on ? '✅' : '⛔'} ${x.name}`).join('\n> ') : ''}`));
      }
      if (a0 === 'reset') {
        if (all) { const n = resetAllGroups(feature); return ctx.reply(ok(`Pengaturan khusus ${label} dihapus di ${n} grup. Semua grup ikut bawaan (${settings[feature] !== false ? 'on' : 'off'}).`)); }
        if (!jid) return ctx.reply(info(`Pakai di grup yang mau di-reset, atau ${p()}${cmd} reset all untuk semua grup.`));
        const had = resetGroupFeature(feature, jid);
        return ctx.reply(ok(had ? `${label} di grup ini kembali ikut bawaan (${settings[feature] !== false ? 'on' : 'off'}).` : `Grup ini memang belum punya pengaturan khusus ${label}.`));
      }
      const v = onOff(a0);
      if (v === undefined) {
        const own = jid ? groupOverride(feature, jid) : null;
        const here = jid ? `${label} di grup ini: *${featureOn(feature, jid) ? 'on' : 'off'}* (${own === null ? 'ikut bawaan' : 'pengaturan grup'})\n> ` : '';
        return ctx.reply(info(`${here}${label} bawaan (global): *${settings[feature] !== false ? 'on' : 'off'}*\n> ${help()}`));
      }
      if (all) {
        settings[feature] = v; saveSettings();
        const n = resetAllGroups(feature);
        return ctx.reply(ok(`${label} ${v ? 'dinyalakan' : 'dimatikan'} di SEMUA grup${n ? ` (${n} pengaturan khusus grup direset)` : ''}.`));
      }
      if (jid) {
        setGroupFeature(feature, jid, ctx.groupName, v);
        return ctx.reply(ok(`${label} ${v ? 'dinyalakan' : 'dimatikan'} di grup ini saja. Grup lain tidak terpengaruh.`));
      }
      settings[feature] = v; saveSettings();
      return ctx.reply(ok(`${label} bawaan ${v ? 'dinyalakan' : 'dimatikan'} (berlaku untuk chat pribadi dan grup tanpa pengaturan khusus).`));
    },
  };
}
