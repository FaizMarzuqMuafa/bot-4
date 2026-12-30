// .lucius - ngobrol dengan Lucius + pengaturan auto AI (seperti .mora di Mora MD)
import { needAdmin, textOrQuoted, guard } from '../../lib/inti/kit.js'
import * as AI from '../../lib/fitur/luciusai.js'

export default guard({
  name: 'lucius', aliases: ['autoai'], desc: 'Lucius AI: ngobrol, auto AI, ingatan, rekap',
  async run(ctx) {
    const k = `${ctx.from}|${ctx.sender}`
    const p = ctx.prefix
    const a = (ctx.args[0] || '').toLowerCase()
    const satu = ctx.args.length === 1

    if (ctx.args.length === 0 && !textOrQuoted(ctx)) {
      return ctx.reply(`♛ LUCIUS · AUTO AI ♛
⛧ Status · ${AI.autoAktif(ctx.from) ? 'AKTIF' : 'MATI'}
⛧ Karakter · ${AI.modeSekarang()}

⛧ ${p}lucius <pesan> · ngobrol
⛧ ${p}lucius on / off
⛧ ${p}lucius mode ${AI.MODE.join(' | ')} (owner)
⛧ ${p}lucius rekap (grup)
⛧ ${p}lucius profil · yang diingat tentang kamu
⛧ ${p}lucius reset · mulai obrolan baru
⛧ ${p}lucius lupa · hapus semua ingatanmu

✦ Tanpa prefix: "luc play musik sedih", "luc cariin 3 gambar kucing", reply gambar "luc jadiin stiker".
✦ "gpt ..." atau "gemini ..." memindahkan obrolan ke mesin itu.`)
    }
    if (satu && ['on', 'off'].includes(a)) {
      if (ctx.isGroup && !(await needAdmin(ctx, { bot: false }))) return
      AI.setAuto(ctx.from, a === 'on')
      return ctx.reply(a === 'on' ? '♛ Auto AI aktif. Di grup: reply, tag, atau panggil "luc".' : '♛ Auto AI dimatikan.')
    }
    if (a === 'mode' && ctx.args.length <= 2) {
      if (!ctx.isOwner) return ctx.fail('♛ Ganti karakter khusus owner.')
      const m = (ctx.args[1] || '').toLowerCase()
      if (!AI.MODE.includes(m)) return ctx.reply(`♛ Pilihan: ${AI.MODE.join(' | ')}`)
      AI.setMode(m)
      return ctx.reply(`♛ Karakter diganti ke ${m}.`)
    }
    if (satu && a === 'rekap') {
      if (!ctx.isGroup) return ctx.fail('♛ Rekap hanya untuk grup.')
      return ctx.reply(await AI.rekap(ctx.from))
    }
    if (satu && a === 'profil') {
      const f = AI.faktaDari(ctx.sender)
      const i = AI.infoIngatan(k, ctx.sender)
      return ctx.reply(`♛ Yang aku ingat ♛\n⛧ Obrolan · ${i.pesan} pesan\n${f.length ? f.map((x) => `⛧ ${x}`).join('\n') : '⛧ Belum ada. Ketik "luc inget ya ..."'}`)
    }
    if (satu && a === 'reset') { AI.lupakan(k); return ctx.reply('♛ Obrolan dimulai dari nol.') }
    if (satu && a === 'lupa') { AI.lupakan(k); AI.lupakanFakta(ctx.sender); return ctx.reply('♛ Semua ingatan tentang kamu dihapus.') }

    const jawab = await AI.obrol(k, textOrQuoted(ctx), { nama: ctx.user?.name || '', user: ctx.sender })
    const sent = await AI.kirimJawaban(ctx.sock, ctx.from, jawab, ctx.quoted)
    AI.tandai(sent?.key?.id, k, 'lucius')
    if (ctx.card) await ctx.card.finish('> ✦ ✅ Berhasil')
  }
})
