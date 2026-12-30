/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Helper JID. WhatsApp sekarang memakai 2 jenis ID per orang: nomor (@s.whatsapp.net) dan LID (@lid).
// Satu orang bisa muncul dengan salah satunya, jadi semua pencocokan dilakukan atas DAFTAR id (ids).
export const userPart = (jid = '') => String(jid).split('@')[0].split(':')[0];
export const isGroupJid = (jid = '') => String(jid).endsWith('@g.us');
export const isLid = (jid = '') => String(jid).endsWith('@lid');
export const isPn = (jid = '') => String(jid).endsWith('@s.whatsapp.net');
export const pnJid = (digits) => `${String(digits).replace(/\D/g, '')}@s.whatsapp.net`;
export const digitsOf = (x) => String(x || '').replace(/\D/g, '');

/** Semua id yang dimiliki satu peserta grup */
export const pIds = (p) => (p ? [p.id, p.lid, p.phoneNumber, p.jid].filter(Boolean) : []);
export const isAdminP = (p) => !!p && (p.admin === 'admin' || p.admin === 'superadmin' || p.isAdmin === true || p.isSuperAdmin === true);

export function sameUser(a = [], b = []) {
  const A = new Set(a.filter(Boolean).map(userPart));
  return b.filter(Boolean).some((x) => A.has(userPart(x)));
}
export const findParticipant = (meta, ids) => (meta?.participants || []).find((p) => sameUser(pIds(p), ids));

/** Nomor HP (digit) dari kumpulan id, '' bila hanya ada LID */
export const numberOf = (ids = []) => { const pn = ids.find(isPn); return pn ? userPart(pn) : ''; };
/** Id terbaik untuk disimpan: nomor kalau ada */
export const bestJid = (ids = []) => ids.find(isPn) || ids.find(Boolean) || '';
export const uniq = (arr) => [...new Set(arr.filter(Boolean))];
