/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Saluran tujuan untuk .chvn .upsa .playch .chfollow dkk. Diatur lewat .setch (terpisah dari .setsaluran = label diteruskan).
import { resolveChannel, channelCode, isNewsletterJid } from './channel.js';
import { FriendlyError } from '../Core/Jaringan/netutil.js';
import { settings } from '../Core/settings.js';
import { mainPrefix } from '../Core/settings.js';

export const isChannelRef = (s) => !!channelCode(s) || isNewsletterJid(s);

/** ref = link | kode | ID@newsletter | '' (pakai saluran .setch). return { jid, name, role } */
export async function channelTarget(sock, ref = '') {
  if (!ref) {
    const t = settings.channelTarget;
    if (!t?.jid) throw new FriendlyError(`Belum ada saluran tujuan.\n> Atur dulu: ${mainPrefix()}setch <link saluran>\n> Atau tulis link-nya setelah perintah.`);
    return t;
  }
  if (!isChannelRef(ref)) throw new FriendlyError('Itu bukan link / ID saluran. Bentuknya: https://whatsapp.com/channel/xxxx');
  const r = await resolveChannel(sock, ref, { withWeb: true });
  if (r.meta) return { jid: r.meta.id, name: r.meta.name || r.web?.name || '', role: r.meta.role };
  if (isNewsletterJid(ref)) return { jid: String(ref).trim(), name: '', role: '' };
  console.log('[CHANNEL]', r.errors.join(' | '));
  throw new FriendlyError(`Saluran tidak bisa dibaca.${r.errors[0] ? `\n> Sebab: ${r.errors[0]}` : ''}`);
}

/** Kirim ke saluran butuh bot jadi admin. Peran kosong (tidak diketahui) dibiarkan dicoba. */
export function mustPost(t) {
  if (/^(guest|subscriber)$/i.test(String(t.role || ''))) throw new FriendlyError(`Nomor bot bukan admin di saluran ${t.name || t.jid}.`);
  return t;
}

export function needSock(sock, fn) {
  if (typeof sock?.[fn] !== 'function') throw new FriendlyError(`Library WhatsApp yang terpasang belum mendukung ${fn}.`);
}

/** Pisahkan link/ID saluran dari teks lain. return { ref, rest } */
export function splitRef(args = []) {
  const i = args.findIndex(isChannelRef);
  return { ref: i < 0 ? '' : args[i], rest: args.filter((_, k) => k !== i && args[k] !== '|').join(' ').replace(/\s*\|\s*$/, '').trim() };
}
