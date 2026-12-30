// Kirim stiker persis cara Mora MD: sock.sendMessage + label saluran, membalas pesan perintah.
import { imageToWebp, addExif, readExif, isAnimatedWebp } from '../modul/Stiker/stk-core.js'

function saluran(config) {
  const c = config?.react?.saluran
  if (!c?.jid?.endsWith('@newsletter')) return undefined
  return { isForwarded: true, forwardingScore: 1, forwardedNewsletterMessageInfo: { newsletterJid: c.jid, newsletterName: c.nama || config.botName, serverMessageId: 100 } }
}

export async function samakanMora(buf) {
  if (isAnimatedWebp(buf)) return buf
  const meta = readExif(buf)
  return addExif(await imageToWebp(buf), meta?.pack, meta?.author)
}

export async function kirimStiker(ctx, buf, { tanpaSaluran = false } = {}) {
  const sticker = await samakanMora(buf)
  const info = tanpaSaluran ? undefined : saluran(ctx.config)
  const sent = await ctx.sock.sendMessage(ctx.from, { sticker, ...(info ? { contextInfo: info } : {}) }, { quoted: ctx.m })
  console.log(`[stiker] terkirim ${(sticker.length / 1024).toFixed(1)}KB`)
  return sent
}
