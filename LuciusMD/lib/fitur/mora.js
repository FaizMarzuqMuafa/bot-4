// Jembatan: fitur dari Mora MD (folder LuciusMD/lib/modules) dijalankan sebagai command Lucius.
import moraConfig from '../modul/Core/config.js'
import { storeMessage } from '../modul/Log/msgstore.js'
import { autoReveal } from '../modul/Media/viewonce.js'
import { quotedOf, unwrap, groupInfo } from '../inti/kit.js'
import { digits } from '../inti/utils.js'
import { gayaContent, isFailText } from '../pesan/gaya.js'

export function initMora(config) {
  Object.assign(moraConfig, {
    botName: config.botName, owner: config.owner, ownerName: config.sticker?.author || 'zammsdev',
    sticker: config.sticker, prefix: config.prefix, androidIdentity: config.androidIdentity === true
  })
}

/** Dipanggil untuk SETIAP pesan masuk: simpan salinan asli + tangkap pesan sekali-lihat */
export function watchMessage(sock, m) {
  storeMessage(m)
  autoReveal(sock, m).catch((e) => console.log('[rvo]', e?.message || e))
}

/** ctx bergaya Mora dari data pesan Lucius */
export async function moraCtx(base) {
  const { sock, m, from, isGroup, isOwner, sender, senderPn, args = [], text = '' } = base
  const q = quotedOf(m)
  const msg = unwrap(m.message)
  const number = digits(senderPn || sender)
  // balasan fitur warisan Mora: memakai kutipan & gaya Lucius (bukan gaya Mora)
  const cfg = { prefix: moraConfig.prefix, menu: moraConfig.menu }
  const replyQuote = base.quoted || m
  const say = (t) => sock.sendMessage(from, gayaContent({ text: t }, cfg), { quoted: replyQuote })
  let isAdmin = isOwner
  if (isGroup && !isAdmin) { try { isAdmin = (await groupInfo({ ...base, from })).isAdmin } catch {} }
  return {
    sock, m, jid: from, key: m.key, isGroup, isOwner, isAdmin, args, text,
    sender: { number, ids: [number] },
    quoted: q ? { id: q.key.id, sender: q.participant, message: q.message, text: q.message?.conversation || q.message?.extendedTextMessage?.text || '' } : null,
    cmd: base.cmd,
    rawText: msg?.conversation || '',
    reply: say,
    send: (content, opts) => sock.sendMessage(from, gayaContent(content, cfg), opts),
    react: async () => {}
  }
}

/** Bungkus command Mora jadi command Lucius (stiker status proses/berhasil/gagal tetap jalan) */
export function fromMora(cmd, { category, needProgress = false } = {}) {
  return {
    name: cmd.name, aliases: cmd.alias || [], desc: cmd.desc, category, hide: cmd.hide,
    async run(ctx) {
      const c = await moraCtx(ctx)
      let failed = false
      c.react = async (e) => { if (e === '❌') failed = true }
      if (ctx.tambah) Object.assign(c, ctx.tambah)
      // pesan gagal (err() / ❌): tandai perintah gagal
      const reply = c.reply
      c.reply = (t) => { if (isFailText(String(t)) || /^❌/.test(String(t))) failed = true; return reply(t) }
      // proses bertahap (.vidlirik) meng-edit kartu proses yang sama
      if (needProgress && ctx.card) c.proc = { edit: (t) => ctx.card.edit(t), finish: (t) => ctx.card.finish(t) }
      await cmd.run(c)
      if (failed || c.failed) ctx.markFailed()
    }
  }
}
