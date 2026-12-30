// Lucius MD - zammsdev | Muat command pindahan Mora (LuciusMD/lib/mora/Plugins) dengan tampilan Lucius.
import { fromMora } from './mora.js'
import { groupInfo, targetOf, unwrap, textOrQuoted } from '../inti/kit.js'
import { digits } from '../inti/utils.js'
import { gayaContent } from '../pesan/gaya.js'
import moraConfig from '../modul/Core/config.js'

/** file = path di lib/mora/Plugins; nama = command yang diambil (selain itu diabaikan) */
export async function portMora(file, nama, { category } = {}) {
  const mod = (await import(new URL(`../mora/Plugins/${file}`, import.meta.url))).default
  const semua = [mod].flat()
  return semua.filter((c) => nama.includes(c.name)).map((c) => {
    const cmd = fromMora({ ...c, run: (x) => c.run(x) }, { category, needProgress: true })
    const run = cmd.run
    if (c.owner) cmd.ownerOnly = true
    cmd.run = async (ctx) => {
      let grup = null
      if (ctx.isGroup) { try { grup = await groupInfo(ctx) } catch {} }
      const ids = [ctx.senderPn, ctx.sender].filter(Boolean)
      return run({ ...ctx, cmd: ctx.command, tambah: {
      sender: { number: digits(ids[0]), ids }, senderMention: ctx.sender, pushName: ctx.m.pushName || '',
      meta: grup?.meta, isBotAdmin: !!grup?.isBotAdmin, groupName: grup?.meta?.subject,
      command: ctx.command, cmd: ctx.command, prefix: ctx.prefix,
      quotedText: textOrQuoted({ ...ctx, text: '' }),
      mentioned: unwrap(ctx.m.message)?.extendedTextMessage?.contextInfo?.mentionedJid || [],
      sendImage: (image, caption) => ctx.sock.sendMessage(ctx.from, gayaContent({ image, caption }, { prefix: moraConfig.prefix, menu: moraConfig.menu }), { quoted: ctx.quoted || ctx.m }),
      target: async () => { const jid = targetOf(ctx); return jid ? { ids: [jid], jid, mentionJid: jid, number: digits(jid), name: '' } : null }
    } })
    }
    return cmd
  })
}
