import { box, guard } from '../../lib/inti/kit.js'
import { cekLimit, BATAS } from '../../lib/inti/limit.js'

export default [{
  name: 'limit', aliases: ['ceklimit', 'sisalimit'], desc: 'Cek sisa limit harian',
  async run(ctx) {
    const j = cekLimit(ctx.user, ctx.isOwner, ctx.isPremium)
    await ctx.reply(box(ctx, 'Limit Kamu', [['Status', ctx.isOwner ? 'Owner' : ctx.isPremium ? 'Premium' : 'Free'], ['Sisa', j.teks], ['Free', `${BATAS.free} per hari`], ['Premium', `${BATAS.premium} per hari`], ['Owner', '∞'], ['Reset', 'tiap hari 00.00 WIB']]))
  }
}].map(guard)
