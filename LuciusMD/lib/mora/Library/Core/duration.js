/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Durasi untuk command berwaktu:  .mute @tag 2 m   |  .banuser @tag 1d   |  .addprem @tag 30 hari   |  permanen
const UNITS = {
  s: 1000, dtk: 1000, detik: 1000, sec: 1000,
  m: 60_000, mnt: 60_000, menit: 60_000, min: 60_000,
  h: 3_600_000, j: 3_600_000, jam: 3_600_000, hr: 3_600_000,
  d: 86_400_000, hari: 86_400_000, day: 86_400_000,
  w: 604_800_000, mgg: 604_800_000, minggu: 604_800_000,
};
const PERM = new Set(['perm', 'permanen', 'permanent', 'selamanya', 'forever', 'sp']);
export const MAX_MS = 3650 * 86_400_000; // 10 tahun

const toMs = (n, unit) => {
  const u = UNITS[String(unit).toLowerCase()];
  if (!u || !(n > 0)) return null;
  const ms = Math.round(n * u);
  return ms > MAX_MS ? null : ms;
};

/** "2d" / "2 d" / "90 menit" -> ms ; "perm" -> null(permanen) ; tidak valid -> undefined */
export function parseDuration(str) {
  const s = String(str || '').trim().toLowerCase();
  if (PERM.has(s)) return null;
  const m = s.match(/^(\d+(?:[.,]\d+)?)\s*([a-z]+)$/);
  return m ? (toMs(Number(m[1].replace(',', '.')), m[2]) ?? undefined) : undefined;
}

/**
 * Cari durasi di daftar argumen (di posisi mana pun). Sisa argumen dikembalikan di `rest`.
 * return { found, ms (null = permanen), rest }
 */
export function extractDuration(args = []) {
  const a = [...args];
  for (let i = 0; i < a.length; i++) {
    const t = String(a[i]).toLowerCase();
    if (PERM.has(t)) { a.splice(i, 1); return { found: true, ms: null, rest: a }; }
    if (/^\d{1,6}([.,]\d+)?[a-z]+$/.test(t)) {                       // "2d"
      const m = t.match(/^(\d+(?:[.,]\d+)?)([a-z]+)$/);
      const ms = toMs(Number(m[1].replace(',', '.')), m[2]);
      if (ms) { a.splice(i, 1); return { found: true, ms, rest: a }; }
    } else if (/^\d{1,6}([.,]\d+)?$/.test(t) && a[i + 1]) {         // "2" "d"
      const ms = toMs(Number(t.replace(',', '.')), a[i + 1]);
      if (ms) { a.splice(i, 2); return { found: true, ms, rest: a }; }
    }
  }
  return { found: false, ms: undefined, rest: a };
}

/** 93784000 -> "1 hari 2 jam 3 menit" */
export function fmtDuration(ms) {
  if (ms == null) return 'permanen';
  let s = Math.max(1, Math.round(ms / 1000));
  const parts = [];
  for (const [n, label] of [[86400, 'hari'], [3600, 'jam'], [60, 'menit'], [1, 'detik']]) {
    if (s >= n) { parts.push(`${Math.floor(s / n)} ${label}`); s %= n; }
    if (parts.length === 2) break;
  }
  return parts.join(' ');
}
export const fmtRemaining = (until) => (until == null ? 'permanen' : `${fmtDuration(until - Date.now())} lagi`);
export const DURATION_HELP = 's = detik, m = menit, h = jam, d = hari, w = minggu, atau "permanen"';
