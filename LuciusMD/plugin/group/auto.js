// Pengaturan otomatis grup (Lucius MD · Zammsdev)
import { guard, usage, needAdmin } from '../../lib/inti/kit.js'
import { digits } from '../../lib/inti/utils.js'
import { set, jenisMedia, ambilSholat, undi } from '../../lib/fitur/auto.js'

const boleh = async (ctx) => !ctx.isGroup || !!(await needAdmin(ctx, { bot: false }))
const saklar = (name, desc, syaratGrup = false) => ({
  name, desc, groupOnly: syaratGrup,
  async run(ctx) {
    const a = (ctx.args[0] || '').toLowerCase()
    if (!['on', 'off'].includes(a)) return ctx.reply(`♛ ${name} · ${set(name)[ctx.from] ? 'AKTIF' : 'MATI'}\n⛧ ${ctx.prefix}${name} on / off`)
    if (!(await boleh(ctx))) return
    if (a === 'on') set(name)[ctx.from] = true
    else delete set(name)[ctx.from]
    ctx.save()
    await ctx.reply(`♛ ${name} ${a === 'on' ? 'aktif' : 'dimatikan'}.`)
  }
})

export default [
  saklar('autodl', 'Link TikTok / IG / FB diunduh otomatis'),
  saklar('autostiker', 'Foto tanpa caption jadi stiker', true),
  {
    name: 'autosholat', desc: 'Pengingat sholat (.autosholat Jakarta)', groupOnly: true,
    async run(ctx) {
      const kota = ctx.text.trim()
      if (!kota) return usage(ctx, 'autosholat <kota> / off', 'autosholat Bandung')
      if (!(await boleh(ctx))) return
      if (kota.toLowerCase() === 'off') { delete set('autosholat')[ctx.from]; ctx.save(); return ctx.reply('♛ Pengingat sholat dimatikan.') }
      const { t } = await ambilSholat(kota)
      set('autosholat')[ctx.from] = kota.slice(0, 40); ctx.save()
      await ctx.reply(`🕌 Pengingat aktif untuk ${kota}\n⛧ Subuh ${t.Fajr} · Dzuhur ${t.Dhuhr} · Ashar ${t.Asr}\n⛧ Maghrib ${t.Maghrib} · Isya ${t.Isha}`)
    }
  },
  {
    name: 'antimedia', desc: 'Hapus media tertentu dari anggota', groupOnly: true,
    async run(ctx) {
      const [j, a] = ctx.args.map((x) => x.toLowerCase())
      const daftar = set('antimedia')[ctx.from] || []
      if (!jenisMedia.includes(j) || !['on', 'off'].includes(a)) return ctx.reply(`♛ Antimedia · ${daftar.join(', ') || 'mati'}\n⛧ ${ctx.prefix}antimedia <${jenisMedia.join('/')}> on/off\n⛧ Bot harus admin`)
      if (!(await boleh(ctx))) return
      const baru = daftar.filter((x) => x !== j)
      if (a === 'on') baru.push(j)
      set('antimedia')[ctx.from] = baru; ctx.save()
      await ctx.reply(`♛ Anti ${j} ${a === 'on' ? 'aktif' : 'dimatikan'}.`)
    }
  },
  {
    name: 'giveaway', desc: 'Buat giveaway (.giveaway 10 | hadiah | 1)', groupOnly: true,
    async run(ctx) {
      const [menit, hadiah, jumlah] = ctx.text.split('|').map((x) => x.trim())
      const n = Number(menit)
      if (!(n >= 1 && n <= 1440) || !hadiah) return usage(ctx, 'giveaway <menit> | <hadiah> | <jumlah pemenang>', 'giveaway 10 | pulsa 10k | 1')
      if (!(await boleh(ctx))) return
      if (set('giveaway')[ctx.from]) return ctx.fail('♛ Masih ada giveaway berjalan.')
      const pemenang = Math.min(10, Math.max(1, parseInt(jumlah) || 1))
      set('giveaway')[ctx.from] = { hadiah: hadiah.slice(0, 200), pemenang, sampai: Date.now() + n * 60_000, peserta: [] }; ctx.save()
      await ctx.reply(`🎁 *GIVEAWAY*\n⛧ Hadiah · ${hadiah.slice(0, 200)}\n⛧ Pemenang · ${pemenang}\n⛧ Durasi · ${n} menit\n⛧ Ikut · ${ctx.prefix}ikutga`)
    }
  },
  {
    name: 'ikutga', desc: 'Ikut giveaway', groupOnly: true,
    async run(ctx) {
      const g = set('giveaway')[ctx.from]
      if (!g) return ctx.fail('♛ Tidak ada giveaway.')
      if (g.peserta.some((p) => digits(p) === digits(ctx.sender))) return ctx.reply('♛ Kamu sudah ikut.')
      g.peserta.push(ctx.sender); ctx.save()
      await ctx.reply(`✅ Terdaftar (${g.peserta.length} peserta)`)
    }
  },
  {
    name: 'gacabut', aliases: ['undiga'], desc: 'Undi giveaway sekarang', groupOnly: true,
    async run(ctx) { if (!set('giveaway')[ctx.from]) return ctx.fail('♛ Tidak ada giveaway.'); if (await boleh(ctx)) await undi(ctx.sock, ctx.from) }
  },
  {
    name: 'batalga', desc: 'Batalkan giveaway', groupOnly: true,
    async run(ctx) { if (!set('giveaway')[ctx.from]) return ctx.fail('♛ Tidak ada giveaway.'); if (!(await boleh(ctx))) return; delete set('giveaway')[ctx.from]; ctx.save(); await ctx.reply('♛ Giveaway dibatalkan.') }
  }
].map(guard)
