/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// QRIS: baca isi QRIS statis, ubah jadi dinamis (nominal terkunci), cek CRC. Standar EMV QRCPS (tag-length-value).
import config from '../Core/config.js';

/** CRC16-CCITT (poly 0x1021, awal 0xFFFF) -> 4 hex huruf besar */
export function crc16(s) {
  let c = 0xffff;
  for (const b of Buffer.from(s, 'utf8')) { c ^= b << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; }
  return c.toString(16).toUpperCase().padStart(4, '0');
}

/** "0002010102.." -> [{ tag, val }]. Lempar error kalau formatnya rusak. */
export function parseTLV(s) {
  const out = []; let i = 0;
  while (i < s.length) {
    const tag = s.slice(i, i + 2), len = Number(s.slice(i + 2, i + 4));
    if (!/^\d{2}$/.test(tag) || !Number.isInteger(len) || i + 4 + len > s.length) throw new Error('Format QRIS rusak');
    out.push({ tag, val: s.slice(i + 4, i + 4 + len) }); i += 4 + len;
  }
  return out;
}
const enc = (tag, val) => `${tag}${String(val.length).padStart(2, '0')}${val}`;

export function validQris(s) {
  try {
    s = String(s || '').trim();
    if (!s.startsWith('000201') || s.slice(-8, -4) !== '6304') return false;
    parseTLV(s);
    return crc16(s.slice(0, -4)) === s.slice(-4).toUpperCase();
  } catch { return false; }
}

/** Info merchant dari isi QRIS: { name, city, nmid, terminal, dynamic, amount } */
export function qrisInfo(s = config.donasi.qris) {
  const t = parseTLV(String(s).trim()); const get = (tag) => t.find((x) => x.tag === tag)?.val || '';
  let nmid = '';
  for (const x of t) if (/^(2[6-9]|3\d|4\d|51)$/.test(x.tag)) { try { const sub = parseTLV(x.val); if (/QRIS/i.test(sub.find((y) => y.tag === '00')?.val || '')) nmid = sub.find((y) => y.tag === '02')?.val || nmid; } catch { /* lewati */ } }
  let terminal = ''; try { terminal = parseTLV(get('62')).find((x) => x.tag === '07')?.val || ''; } catch { /* kosong */ }
  return { name: get('59'), city: get('60'), nmid, terminal, dynamic: get('01') === '12', amount: Number(get('54')) || 0 };
}

/** QRIS statis + nominal -> QRIS dinamis (tag 01 = 12, tag 54 = nominal, CRC dihitung ulang) */
export function qrisDynamic(amount, base = config.donasi.qris) {
  amount = Math.round(Number(amount));
  if (!Number.isFinite(amount) || amount < 1) throw new Error('Nominal tidak valid');
  const t = parseTLV(String(base).trim()).filter((x) => x.tag !== '63' && x.tag !== '54');
  const fixed = t.map((x) => (x.tag === '01' ? { tag: '01', val: '12' } : x));
  const at = fixed.findIndex((x) => x.tag === '53');
  fixed.splice(at >= 0 ? at + 1 : fixed.length, 0, { tag: '54', val: String(amount) });
  const body = fixed.map((x) => enc(x.tag, x.val)).join('') + '6304';
  return body + crc16(body);
}

/** QRIS statis (nominal bebas) = isi asli */
export const qrisStatic = (base = config.donasi.qris) => String(base).trim();

/** "4000" "4.000" "70rb" "5k" "1,5jt" "rp 25.000" -> angka rupiah (bulat) atau null */
export function parseAmount(raw) {
  let s = String(raw || '').toLowerCase().replace(/rp\.?/g, '').replace(/\s+/g, '');
  if (!s) return null;
  const m = s.match(/^(\d+(?:[.,]\d+)?)(k|rb|ribu|jt|juta)$/);
  if (m) { const n = Number(m[1].replace(',', '.')); const mult = /^(k|rb|ribu)$/.test(m[2]) ? 1e3 : 1e6; const v = Math.round(n * mult); return v > 0 ? v : null; }
  if (/^\d{1,3}([.,]\d{3})+$/.test(s) || /^\d+$/.test(s)) { const v = Number(s.replace(/[.,]/g, '')); return v > 0 ? v : null; }
  return null;
}

export const fmtRp = (n) => `Rp ${new Intl.NumberFormat('id-ID').format(n)}`;
