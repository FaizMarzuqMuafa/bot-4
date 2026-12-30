// "Kutipan palsu" dari status@broadcast: balasan bot tampil sebagai membalas Status WhatsApp ✓
import { fancy } from './fancy.js'

const botJid = (sock) => `${String(sock?.user?.id || '0').split(':')[0].split('@')[0]}@s.whatsapp.net`

export function orderQuote(sock, config, total = 1, thumb, { title, message, token } = {}) {
  const f = (t) => fancy(t, config.prefix, config.menu?.smallCaps !== false)
  return {
    key: { fromMe: false, participant: '0@s.whatsapp.net', remoteJid: 'status@broadcast' },
    message: {
      orderMessage: {
        orderId: '4444444444444',
        thumbnail: thumb || undefined,
        itemCount: Math.max(1, total),
        status: 'INQUIRY',
        surface: 'CATALOG',
        message: f(message ?? `★ ${config.brand || config.botName}`),
        orderTitle: f(title ?? `📋 ${total} Fitur`),
        sellerJid: botJid(sock),
        token: token ?? 'lucius-menu',
        totalAmount1000: 1000000,
        totalCurrencyCode: 'IDR'
      }
    }
  }
}

// Kutipan untuk balasan biasa (.ping, .me, dll)
export function statusQuote(sock, config, thumb) {
  const q = orderQuote(sock, config, 1, thumb, {
    title: `✦ ${config.botName}`,
    message: `★ ${config.botName}`,
    token: 'lucius-reply'
  })
  q.key.id = 'LUCIUSSTATUS00000'
  return q
}
