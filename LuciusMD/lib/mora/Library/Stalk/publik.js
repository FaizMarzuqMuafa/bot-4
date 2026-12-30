/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 */
// Library/Stalk/publik.js — pintu masuk stalk TANPA API key. Satu platform = satu file Library/Stalk/<singkatan>stalk.js (igstalk, ttstalk, ytstalk, ...).
// Dipakai Plugins/Stalk/stalk.js. Tidak ketemu = FriendlyError (final). Diblokir / bentuk berubah = error lain (stalk.js boleh jatuh ke API Theresav bila key ada).
// Tambah platform baru: buat file <singkatan>stalk.js lalu daftarkan di bawah. coc: wajib API resmi, tidak ada jalur publik.
export { Blocked } from './stalkutil.js';
import { github } from './ghstalk.js';
import { npm } from './npmstalk.js';
import { telegram } from './tgstalk.js';
import { tgnft } from './nftstalk.js';
import { twitter } from './twstalk.js';
import { tiktok } from './ttstalk.js';
import { youtube } from './ytstalk.js';
import { pinterest } from './pinstalk.js';
import { instagram } from './igstalk.js';

export const PUBLIK = { github, npm, telegram, tgnft, twitter, tiktok, youtube, pinterest, instagram };
export default PUBLIK;
