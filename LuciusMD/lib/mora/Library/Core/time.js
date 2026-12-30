/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Semua waktu dihitung dalam WIB (UTC+7).
import config from './config.js';
const OFF = (config.timezoneOffsetHours ?? 7) * 3600_000;
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const p2 = (n) => String(n).padStart(2, '0');

export function wib(ts = Date.now()) {
  const d = new Date(ts + OFF);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), dow: d.getUTCDay() };
}
export const fromWib = (y, m, d, h = 0, mi = 0) => Date.UTC(y, m - 1, d, h, mi) - OFF;

/** 23:59 WIB pada hari ke-(hari ini + days) */
export function endOfDayPlus(days, now = Date.now()) {
  const w = wib(now + days * 86400_000);
  return fromWib(w.y, w.m, w.d, 23, 59);
}
export function fmtDate(ts) {
  const w = wib(ts);
  return `${HARI[w.dow]}, ${w.d} ${BULAN[w.m - 1]} ${w.y} ${p2(w.h)}:${p2(w.mi)} WIB`;
}
export function runtime(ms) {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return [d && `${d}h`, (d || h) && `${h}j`, (d || h || m) && `${m}m`, `${x}d`].filter(Boolean).join(' ');
}

const BLN3 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
/** "19:01:22 WIB" (jam:menit:detik) */
export function fmtClock(ts) {
  const d = new Date(ts + OFF);
  return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())} WIB`;
}
/** "5 Des 2026 · 19:01:22 WIB" */
export function fmtStamp(ts) {
  const d = new Date(ts + OFF);
  return `${d.getUTCDate()} ${BLN3[d.getUTCMonth()]} ${d.getUTCFullYear()} · ${fmtClock(ts)}`;
}
