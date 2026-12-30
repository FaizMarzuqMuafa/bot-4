// Game grup & werewolf (Lucius MD · Zammsdev)
import { guard, groupInfo } from '../../lib/inti/kit.js'
import { mulai, hentikan, main } from '../../lib/game/gamegrup.js'
import * as ww from '../../lib/game/werewolf.js'

const game = (name, jenis, desc) => ({
  name, desc, groupOnly: true,
  async run(ctx) {
    const t = mulai(ctx.sock, ctx.from, jenis, ctx.sender)
    await ctx.reply(t || `♛ Masih ada game berjalan. Hentikan: ${ctx.prefix}stopgame`)
  }
})

export default [
  game('family100', 'family', 'Family 100'),
  game('sambungkata', 'sambung', 'Sambung kata'),
  { name: 'stopgame', desc: 'Hentikan game grup', groupOnly: true, async run(ctx) { await ctx.reply(main.has(ctx.from) && hentikan(ctx.from) ? '♛ Game dihentikan.' : '♛ Tidak ada game.') } },
  {
    name: 'ww', aliases: ['werewolf'], desc: 'Werewolf (.ww buat/join/mulai/vote)',
    async run(ctx) {
      const [sub = '', no] = ctx.args.map((a) => a.toLowerCase())
      const ids = ww.nomorDari(ctx.sender, ctx.senderPn)
      if (['bunuh', 'cek', 'jaga'].includes(sub)) {
        if (ctx.isGroup) return ctx.fail('♛ Aksi malam dikirim di chat pribadi bot.')
        return ctx.reply(await ww.aksi(ids, sub, Number(no)))
      }
      if (!ctx.isGroup) return ctx.fail('♛ Werewolf dimainkan di grup.')
      let g = ww.ruang.get(ctx.from)
      const saya = { jid: ctx.sender, ids }
      const help = `♛ Werewolf (min ${ww.MIN})\n⛧ ${ctx.prefix}ww buat · join · mulai · vote <no> · pemain · stop`
      if (sub === 'buat') return ctx.reply(ww.buat(ctx.sock, ctx.from, saya) ? `🐺 Lobi dibuat. Ketik ${ctx.prefix}ww join` : '♛ Sudah ada lobi / game.')
      if (!g) return ctx.reply(help)
      if (sub === 'join') {
        if (g.fase !== 'lobi') return ctx.fail('♛ Game sudah jalan.')
        if ([...ww.ruang.values()].some((x) => ww.cariPemain(x, ids))) return ctx.fail('♛ Kamu sudah ikut.')
        if (g.pemain.length >= 15) return ctx.fail('♛ Penuh.')
        g.pemain.push({ ...saya, hidup: true })
        return ctx.reply(`✅ Masuk (${g.pemain.length} pemain)`)
      }
      if (sub === 'mulai') {
        if (g.fase !== 'lobi') return ctx.fail('♛ Game sudah jalan.')
        if (!ww.cariPemain(g, ids)) return ctx.fail('♛ Join dulu.')
        if (g.pemain.length < ww.MIN) return ctx.fail(`♛ Minimal ${ww.MIN} pemain.`)
        g.fase = 'mulai'
        return ww.mulaiGame(g)
      }
      if (sub === 'vote') return ctx.reply(await ww.vote(g, ids, Number(no)))
      if (sub === 'pemain') return ctx.sock.sendMessage(ctx.from, { text: ww.daftar(g), mentions: g.pemain.map((p) => p.jid) })
      if (sub === 'stop') {
        const admin = ctx.isOwner || g.host === ctx.sender || (await groupInfo(ctx)).isAdmin
        if (!admin) return ctx.fail('♛ Hanya pembuat lobi / admin.')
        ww.bubar(ctx.from)
        return ctx.reply('♛ Werewolf dihentikan.')
      }
      return ctx.reply(help)
    }
  }
].map(guard)
