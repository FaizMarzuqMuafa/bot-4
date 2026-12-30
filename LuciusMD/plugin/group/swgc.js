// .swgc : kirim status grup (teks / foto / video / audio)
import { guard, usage, mediaOf, downloadMedia, needAdmin, quotedOf } from '../../lib/inti/kit.js'

export default [{
  name: 'swgc', aliases: ['upswgc', 'swgrup'], groupOnly: true, adminOnly: true, usage: '<teks> (atau kirim/reply media)', desc: 'Upload status grup',
  async run(ctx) {
    if (!(await needAdmin(ctx, { bot: false }))) return
    const med = mediaOf(ctx.m, ['imageMessage', 'videoMessage', 'audioMessage'])
    const q = quotedOf(ctx.m)?.message
    const teks = ctx.text || (med ? '' : q?.conversation || q?.extendedTextMessage?.text || '')
    if (!med && !teks) return usage(ctx, 'swgc <teks> (atau reply media)', 'swgc Halo semua')
    let isi = { text: teks }
    if (med) {
      const buf = await downloadMedia(ctx.sock, med)
      if (buf.length > 20 * 1024 * 1024) return ctx.fail('♛ Maksimal 20 MB.')
      const jenis = med.type.replace('Message', '')
      isi = jenis === 'audio' ? { audio: buf, mimetype: med.node.mimetype || 'audio/mpeg' } : { [jenis]: buf, caption: teks }
    }
    await ctx.sock.sendMessage(ctx.from, { ...isi, groupStatus: true })
    await ctx.reply('✅ Status grup terkirim.')
  }
}].map(guard)
