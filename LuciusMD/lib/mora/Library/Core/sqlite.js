/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Inti SQLite Mora MD — memakai modul BAWAAN Node (node:sqlite, Node 22.5+). Tanpa npm, tanpa server, tanpa library luar.
// Satu file .db = satu "bidang" data (owner.db, partner.db, premium.db, user.db, group.db, game.db, ...).
import fs from 'fs';
import path from 'path';

import { DatabaseSync } from './sqlite-raw.js';
import { ROOT, DATA_DIR } from './paths.js';

export { ROOT, DATA_DIR };
/** Soal game (Database/soal.db, tabel <nama>) — bawaan proyek, hanya dibaca. */
export const SOAL_FILE = path.join(DATA_DIR, 'soal.db');

const handles = new Map();   // file -> DatabaseSync

export function openDb(file, { readOnly = false } = {}) {
  const hit = handles.get(file);
  if (hit) return hit;
  if (!readOnly) fs.mkdirSync(path.dirname(file), { recursive: true });
  const h = new DatabaseSync(file, readOnly ? { readOnly: true } : {});
  if (!readOnly) h.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;');
  else h.exec('PRAGMA busy_timeout = 5000;');
  handles.set(file, h);
  return h;
}
export const dbFile = (dir) => path.join(DATA_DIR, `${dir}.db`);
export const openDir = (dir) => openDb(dbFile(dir));

/** Jalankan fn di dalam satu transaksi (semua berhasil atau tidak sama sekali). */
export function tx(h, fn) {
  h.exec('BEGIN');
  try { const r = fn(); h.exec('COMMIT'); return r; }
  catch (e) { try { h.exec('ROLLBACK'); } catch { /* sudah batal */ } throw e; }
}
export const q = (name) => `"${String(name).replace(/"/g, '""')}"`;   // nama tabel/kolom aman

export function closeAll() {
  for (const h of handles.values()) { try { h.exec('PRAGMA wal_checkpoint(TRUNCATE)'); } catch { /* abaikan */ } try { h.close(); } catch { /* abaikan */ } }
  handles.clear();
}
export const openFiles = () => [...handles.keys()];
/** Salin utuh satu database ke file lain (konsisten walau bot sedang menulis). */
export function copyDb(file, dest) {
  const h = openDb(file);
  try { fs.rmSync(dest, { force: true }); } catch { /* abaikan */ }
  h.exec(`VACUUM INTO '${String(dest).replace(/'/g, "''")}'`);
}

/* ---------------------------------------------------------------- waktu: teks rapi "2027-01-31 23:59:00" (jam server) <-> ms */
const p2 = (n) => String(n).padStart(2, '0');
export function toDbTime(ms) {
  if (ms == null || !Number.isFinite(Number(ms))) return null;
  const d = new Date(Number(ms));
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
}
/** Terima "2027-01-31", "2027-01-31 23:59", "2027-01-31T23:59:00", atau angka ms. Kosong / tidak valid -> null. */
export function fromDbTime(v) {
  if (v == null) return null;
  const s = String(v).trim();
  if (!s) return null;
  if (/^\d{11,}$/.test(s)) return Number(s);
  const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) { console.log(`[DB] format waktu tidak dikenal: "${s}" (pakai YYYY-MM-DD HH:MM) — dianggap kosong`); return null; }
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
}
