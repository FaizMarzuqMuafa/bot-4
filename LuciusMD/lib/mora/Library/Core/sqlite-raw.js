/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Pintu tunggal ke node:sqlite (tanpa peringatan "experimental"). Dipakai Library/Core/sqlite.js dan alat-alat.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const emit = process.emitWarning;
process.emitWarning = (w, ...a) => (/sqlite/i.test(String(w?.message || w)) ? undefined : emit.call(process, w, ...a));
let mod;
try { mod = require('node:sqlite'); }
catch (e) { throw new Error(`Modul node:sqlite tidak ada — Mora MD butuh Node.js 22.5 atau lebih baru (sekarang ${process.version}). ${e.message}`); }
finally { process.emitWarning = emit; }
export const DatabaseSync = mod.DatabaseSync;
