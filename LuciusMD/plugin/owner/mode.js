export default {
  name: 'mode',
  desc: 'Ganti mode bot: public / self',
  ownerOnly: true,
  async run({ reply, f, args, prefix, db, save, config }) {
    const now = db.settings.mode || config.mode || 'public'
    const pilih = (args[0] || '').toLowerCase()
    if (!['public', 'self'].includes(pilih)) {
      return reply(f(`♛ Mode\n⛧ Sekarang · ${now}\n⛧ Pakai · ${prefix}mode public | self`))
    }
    db.settings.mode = pilih
    save()
    await reply(f(`♛ Mode diganti ke ${pilih}`))
  }
}
