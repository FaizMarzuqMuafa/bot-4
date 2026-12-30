// batasunduh.js — SATU batas ukuran unduhan untuk semua fitur streaming/unduh besar (nanime, donghua, dll).
// Diatur di Setting/baseapi.js -> layanan.unduhan.maksMB (bawaan 2048 MB = batas dokumen WhatsApp). Bisa diubah lewat .setting.
// Fitur baru cukup memanggil batasUnduhMB() / batasUnduhBytes(); jangan membuat setting batas sendiri.
import { S } from '../Core/setting.js';

export const MAKS_WA_MB = 2048;   // batas keras dokumen WhatsApp

/** Batas unduhan global dalam MB (20 .. 2048). */
export const batasUnduhMB = () => Math.min(MAKS_WA_MB, Math.max(20, Number(S('layanan.unduhan.maksMB', MAKS_WA_MB)) || MAKS_WA_MB));
export const batasUnduhBytes = () => batasUnduhMB() * 1024 * 1024;

export default { batasUnduhMB, batasUnduhBytes, MAKS_WA_MB };
