/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Catatan "per-orang" berbatas waktu: owner, partner, premium, ban (dan ban menfess).
// Tiap jenis = satu database sendiri (Database/owner.db, partner/partner.db, premium/premium.db, ban/ban.db) dengan kolom yang rapi:
//     nomor | nama | sampai | ditambah_oleh | ditambah_dari | ditambah_pada      (+ peran di owner, + alasan di ban)
// Mau tambah orang manual? Cukup INSERT satu baris dengan `nomor` (lihat TEMPLATE.sql di foldernya) — bot membaca langsung dari database,
// jadi tidak perlu restart. `sampai` kosong = permanen. Baris yang sudah lewat `sampai` dibuang otomatis.
// Kolom `extra` dan tabel `<nama>_id` dipakai bot (LID WhatsApp yang dipelajari otomatis) — tidak perlu diisi.
import { openDir, tx, q, toDbTime, fromDbTime } from './sqlite.js';
import { locate } from '../Menu/layout.js';
import { uniq, userPart, numberOf, bestJid, isLid } from './identity.js';

const all = [];
const KNOWN = new Set(['ids', 'number', 'jid', 'key', 'name', 'until', 'at', 'reason', 'role']);

function schema(table, kind) {
  const t = q(table), ti = q(`${table}_id`);
  const peran = kind === 'owner' ? `\n  peran          TEXT NOT NULL DEFAULT 'biasa',        -- utama = dari Setting/ / Library/Core/config.js, biasa = ditambah lewat .addowner / manual` : '';
  const alasan = kind === 'ban' ? `\n  alasan         TEXT NOT NULL DEFAULT '',             -- alasan diblokir (boleh kosong)` : '';
  return `
CREATE TABLE IF NOT EXISTS ${t} (
  nomor          TEXT PRIMARY KEY,                     -- 628xxxxxxxxxx (tanpa + / spasi). Satu-satunya kolom yang WAJIB diisi.
  nama           TEXT NOT NULL DEFAULT '',             -- nama (bebas, boleh kosong)${peran}${alasan}
  sampai         TEXT,                                 -- kosong = PERMANEN. Atau 'YYYY-MM-DD HH:MM', contoh '2027-01-31 23:59'
  ditambah_oleh  TEXT NOT NULL DEFAULT '',             -- diisi bot
  ditambah_dari  TEXT NOT NULL DEFAULT '',             -- grup tempat ditambahkan (diisi bot)
  ditambah_pada  TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  extra          TEXT                                  -- internal bot (JSON), jangan diisi
);
CREATE TABLE IF NOT EXISTS ${ti} (                      -- internal: nomor <-> LID yang dipelajari bot, jangan diisi manual
  id    TEXT PRIMARY KEY,
  nomor TEXT NOT NULL,
  jenis TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ${q(`${table}_id_nomor`)} ON ${ti} (nomor);`;
}

export function recordStore(name) {
  const loc = locate(name), table = loc.table, h = openDir(loc.dir);
  const kind = name === 'owner/owner' ? 'owner' : /ban/.test(name) ? 'ban' : 'biasa';
  h.exec(schema(table, kind));
  const t = q(table), ti = q(`${table}_id`);
  const alive = (r) => r.until == null || r.until > Date.now();

  const idsOf = (nomor) => {
    const l = h.prepare(`SELECT id, jenis FROM ${ti} WHERE nomor = ?`).all(nomor).map((r) => `${r.id}${r.jenis === 'lid' ? '@lid' : '@s.whatsapp.net'}`);
    if (/^\d+$/.test(nomor)) l.unshift(`${nomor}@s.whatsapp.net`);
    return uniq(l);
  };
  function toRec(row) {
    let extra = {};
    if (row.extra) { try { extra = JSON.parse(row.extra) || {}; } catch { extra = {}; } }
    const ids = idsOf(row.nomor);
    const rec = { ...extra, key: row.nomor, ids, number: /^\d+$/.test(row.nomor) ? row.nomor : '', jid: bestJid(ids), name: row.nama || '', until: fromDbTime(row.sampai), at: fromDbTime(row.ditambah_pada) || Date.now() };
    if (kind === 'owner') rec.role = row.peran || 'biasa';
    if (kind === 'ban') rec.reason = row.alasan || '';
    if (!rec.by && row.ditambah_oleh) rec.by = { name: row.ditambah_oleh };
    if (!rec.group && row.ditambah_dari) rec.group = { name: row.ditambah_dari };
    return rec;
  }
  const drop = (nomor) => tx(h, () => { h.prepare(`DELETE FROM ${t} WHERE nomor = ?`).run(nomor); h.prepare(`DELETE FROM ${ti} WHERE nomor = ?`).run(nomor); });
  function learn(nomor, ids) {
    const st = h.prepare(`INSERT INTO ${ti} (id, nomor, jenis) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING`);
    for (const id of ids) { const p = userPart(id); if (p && p !== nomor) st.run(p, nomor, isLid(id) ? 'lid' : 'pn'); }
  }
  const matches = (ids) => {
    const parts = uniq(ids.map(userPart));
    if (!parts.length) return [];
    const ph = parts.map(() => '?').join(',');
    return h.prepare(`SELECT * FROM ${t} WHERE nomor IN (${ph}) OR nomor IN (${parts.map(() => '?').join(',')}) OR nomor IN (SELECT nomor FROM ${ti} WHERE id IN (${ph})) ORDER BY ditambah_pada`)
      .all(...parts, ...parts.map((p) => `lid:${p}`), ...parts);
  };

  const api = {
    name, kind, table,
    /** Cari catatan aktif berdasarkan salah satu id. Id baru yang belum tercatat ikut dipelajari. */
    find(ids = []) {
      for (const row of matches(ids)) {
        const rec = toRec(row);
        if (!alive(rec)) { drop(row.nomor); continue; }
        const known = new Set(rec.ids.map(userPart));
        const fresh = ids.filter((i) => userPart(i) && !known.has(userPart(i)));
        if (!fresh.length) return rec;
        learn(row.nomor, fresh);   // id baru (mis. LID) dipelajari otomatis
        return toRec(row);
      }
      return undefined;
    },
    get(key) { const row = h.prepare(`SELECT * FROM ${t} WHERE nomor = ?`).get(String(key)); if (!row) return undefined; const r = toRec(row); return alive(r) ? r : undefined; },
    /** Tambah / timpa catatan. rec minimal: { ids, until }. Mengembalikan catatan. */
    set(rec) {
      const old = api.find(rec.ids);
      const ids = uniq([...(old?.ids || []), ...rec.ids]);
      const number = numberOf(ids);
      const key = number || `lid:${userPart(ids[0])}`;
      const extra = {};
      for (const [k, v] of Object.entries(rec)) if (!KNOWN.has(k) && v !== undefined) extra[k] = v;
      const by = rec.by?.name || (rec.by?.jid ? userPart(rec.by.jid) : '') || (typeof rec.addedBy === 'string' ? rec.addedBy : '');
      tx(h, () => {
        if (old && old.key !== key) { h.prepare(`DELETE FROM ${t} WHERE nomor = ?`).run(old.key); h.prepare(`DELETE FROM ${ti} WHERE nomor = ?`).run(old.key); }
        const cols = ['nomor', 'nama', 'sampai', 'ditambah_oleh', 'ditambah_dari', 'ditambah_pada', 'extra'];
        const vals = [key, String(rec.name || ''), toDbTime(rec.until), String(by), String(rec.group?.name || ''), toDbTime(rec.at ?? Date.now()), Object.keys(extra).length ? JSON.stringify(extra) : null];
        if (kind === 'owner') { cols.splice(2, 0, 'peran'); vals.splice(2, 0, String(rec.role || 'biasa')); }
        if (kind === 'ban') { cols.splice(2, 0, 'alasan'); vals.splice(2, 0, String(rec.reason || '')); }
        h.prepare(`INSERT OR REPLACE INTO ${t} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`).run(...vals);
        learn(key, ids);
      });
      return toRec(h.prepare(`SELECT * FROM ${t} WHERE nomor = ?`).get(key));
    },
    remove(ids = []) {
      const rec = api.find(ids);
      if (!rec) return undefined;
      drop(rec.key);
      return rec;
    },
    list: () => h.prepare(`SELECT * FROM ${t} ORDER BY ditambah_pada`).all().map(toRec).filter(alive),
    entries: () => api.list().map((r) => [r.key, r]),
    /** Objek { kunci: catatan } (hanya untuk kompatibilitas; dibuat ulang tiap dibaca) */
    get users() { return Object.fromEntries(api.entries()); },
    sweep() {
      let n = 0;
      for (const row of h.prepare(`SELECT nomor, sampai FROM ${t} WHERE sampai IS NOT NULL AND sampai != ''`).all()) {
        const u = fromDbTime(row.sampai);
        if (u != null && u <= Date.now()) { drop(row.nomor); n++; }
      }
      return n;
    },
  };
  all.push(api);
  return api;
}
export const sweepAll = () => all.reduce((n, s) => n + s.sweep(), 0);
