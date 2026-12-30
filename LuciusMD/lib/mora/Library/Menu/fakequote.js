/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// "Kutipan palsu" dari status@broadcast: balasan bot tampil sebagai membalas Status WhatsApp ✓ dengan kartu pesanan
// ("WhatsApp ✓ • Status", "🛒 N item", "★ Mora · Asisten Grup"). Dipakai menu.
import config from '../Core/config.js';

const botJid = (sock) => `${String(sock?.user?.id || '0').split(':')[0].split('@')[0]}@s.whatsapp.net`;

export function orderQuote(sock, total = 1, thumb, { title, message, token } = {}) {
  return {
    key: { fromMe: false, participant: '0@s.whatsapp.net', remoteJid: 'status@broadcast' },
    message: {
      orderMessage: {
        orderId: '4444444444444',
        thumbnail: thumb || undefined,
        itemCount: Math.max(1, total),
        status: 'INQUIRY',
        surface: 'CATALOG',
        message: message ?? `★ ${config.brand}`,
        orderTitle: title ?? `📋 ${total} Fitur`,
        sellerJid: botJid(sock),
        token: token ?? 'mora-menu',
        totalAmount1000: 1000000,
        totalCurrencyCode: 'IDR',
      },
    },
  };
}

/** Kutipan "WhatsApp ✓ • Status" untuk SEMUA balasan bot (bisa dimatikan: .statusreply off). Foto = profil pengirim; id tetap supaya bisa dipakai kartu proses. */
export const statusQuote = (sock, thumb) => {
  const q = orderQuote(sock, 1, thumb, { title: `✦ ${config.botName || 'Mora MD'}`, message: `★ ${String(config.brand || 'Mora').split(' · ').pop()}`, token: 'mora-reply' });
  q.key.id = 'MORASTATUS0000000';
  return q;
};
