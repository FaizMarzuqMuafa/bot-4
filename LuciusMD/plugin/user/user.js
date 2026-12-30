// Lucius MD - zammsdev | Menu User: profil, saldo, level, harian
import { box, usage, idr, profile, levelOf, targetOf, rand, clip } from '../../lib/inti/kit.js'
import { digits } from '../../lib/inti/utils.js'
import { kartu, perintah } from '../../lib/pesan/tombol.js'
import { profileThumb } from '../../lib/pesan/profilepic.js'
import { kirimKartu } from '../../lib/pesan/kartulink.js'
import { kartuDaftar } from '../../lib/pesan/kartudaftar.js'

const nameOf = (db, jid) => db.users[jid]?.name || digits(jid)
const nextXp = (lv) => (lv + 1) ** 2 * 25
const DAY = 86400000

export default [
  {
    name: 'daftar', aliases: ['register'], usage: 'nama,umur,l/p', desc: 'Daftar sebelum memakai bot',
    async run(ctx) {
      const [n = '', u = '', j = ''] = ctx.text.split(',').map((x) => x.replace(/[*_~`@]/g, '').trim())
      const umur = Number(u)
      if (n.length < 2 || n.length > 24 || !Number.isInteger(umur) || umur < 5 || umur > 90) return usage(ctx, 'daftar', 'daftar Budi,17,l')
      const jk = /^(l|laki|laki-laki|cowok|pria)$/i.test(j) ? 'L' : /^(p|perempuan|cewek|wanita)$/i.test(j) ? 'P' : ''
      if (!jk) return kartu(ctx, `♛ Pilih jenis kelamin\n⛧ Nama · ${n}\n⛧ Umur · ${umur}`, [perintah('♂ Laki-laki', `daftar ${n},${umur},l`), perintah('♀ Perempuan', `daftar ${n},${umur},p`)])
      const user = profile(ctx.db, ctx.sender)
      const nomor = user.daftar?.nomor || Object.values(ctx.db.users).filter((x) => x.daftar).length + 1
      user.name = n
      user.daftar = { umur, jk, nomor, waktu: user.daftar?.waktu || Date.now() }
      ctx.save()
      const teks = `♛ TERDAFTAR ♛\n⛧ Nama · ${n}\n⛧ Umur · ${umur}\n⛧ JK · ${jk === 'L' ? 'Laki-laki' : 'Perempuan'}\n⛧ No · ${nomor}`
      let image
      try { image = await kartuDaftar({ foto: await profileThumb(ctx.sock, ctx.sender, ctx.config), nama: n, umur, jk, nomor, waktu: user.daftar.waktu }) } catch (e) { console.log('[daftar]', e?.message || e) }
      if (image) await kirimKartu(ctx, { image, teks: `${teks}\n\n✦ Ketik ${ctx.prefix}menu`, judul: 'Terdaftar', ket: n })
      else await kartu(ctx, teks, [perintah('📜 Buka Menu', 'menu')])
    }
  },
  {
    name: 'saldo', aliases: ['dompet', 'bal', 'uang'], desc: 'Lihat saldo & level',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender)
      const lv = levelOf(u.xp)
      await ctx.reply(box(ctx, 'Dompet', [['Nama', u.name || '-'], ['Saldo', `Rp${idr(u.money || 0)}`], ['Level', lv], ['XP', `${u.xp || 0}/${nextXp(lv)}`]]))
    }
  },
  {
    name: 'daily', aliases: ['harian', 'claim'], desc: 'Hadiah harian',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender)
      const left = (u.dailyAt || 0) + DAY - Date.now()
      if (left > 0) return ctx.fail(`♛ Sudah diambil. Lagi ${Math.floor(left / 3600000)} jam ${Math.floor((left % 3600000) / 60000)} menit.`)
      const streak = Date.now() - (u.dailyAt || 0) < DAY * 2 ? (u.streak || 0) + 1 : 1
      const bonus = rand(500, 1000) + Math.min(streak, 7) * 100
      u.dailyAt = Date.now(); u.streak = streak; u.money = (u.money || 0) + bonus; u.xp = (u.xp || 0) + 20
      ctx.save()
      await ctx.reply(box(ctx, 'Hadiah Harian', [['Dapat', `Rp${idr(bonus)}`], ['Beruntun', `${streak} hari`], ['Saldo', `Rp${idr(u.money)}`]]))
    }
  },
  {
    name: 'transfer', aliases: ['tf', 'kirimuang'], desc: 'Kirim saldo ke pengguna lain',
    async run(ctx) {
      const to = targetOf(ctx)
      const amt = Math.floor(Number(ctx.args.find((a) => /^\d+$/.test(a) && a.length < 9) || 0))
      if (!to || amt < 1) return usage(ctx, 'transfer', 'transfer @user 1000  (atau reply pesannya)')
      const me = profile(ctx.db, ctx.sender)
      if ((me.money || 0) < amt) return ctx.fail(`♛ Saldo kurang. Saldo · Rp${idr(me.money || 0)}`)
      const key = Object.keys(ctx.db.users).find((k) => digits(k) === digits(to)) || to
      if (ctx.db.users[key] === ctx.db.users[ctx.sender]) return ctx.fail('♛ Tidak bisa transfer ke diri sendiri.')
      const you = profile(ctx.db, key)
      me.money -= amt; you.money = (you.money || 0) + amt
      ctx.save()
      await ctx.reply(box(ctx, 'Transfer Berhasil', [['Ke', nameOf(ctx.db, key)], ['Jumlah', `Rp${idr(amt)}`], ['Sisa saldo', `Rp${idr(me.money)}`]]))
    }
  },
  {
    name: 'leaderboard', aliases: ['top', 'lb', 'peringkat'], desc: 'Peringkat terkaya & level tertinggi',
    async run(ctx) {
      const by = (ctx.args[0] || '').toLowerCase() === 'level' ? 'xp' : 'money'
      const rows = Object.entries(ctx.db.users).filter(([, u]) => u[by] > 0).sort((a, b) => b[1][by] - a[1][by]).slice(0, 10)
      if (!rows.length) return ctx.fail('♛ Belum ada data.')
      await ctx.reply(box(ctx, by === 'xp' ? 'Top Level' : 'Top Saldo', rows.map(([jid, u], i) => [`${i + 1}. ${clip(nameOf(ctx.db, jid), 18)}`, by === 'xp' ? `Lv ${levelOf(u.xp)}` : `Rp${idr(u.money)}`])))
    }
  },
  {
    name: 'level', aliases: ['rank', 'lvl', 'xp'], desc: 'Level & XP kamu',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender)
      const lv = levelOf(u.xp), cur = u.xp || 0
      const base = lv ** 2 * 25, need = nextXp(lv) - base
      const done = Math.round(((cur - base) / need) * 10)
      const peringkat = Object.values(ctx.db.users).filter((x) => (x.xp || 0) > cur).length + 1
      await ctx.reply(box(ctx, 'Level', [['Level', lv], ['XP', `${cur}/${nextXp(lv)}`], ['Progres', '▰'.repeat(done) + '▱'.repeat(10 - done)], ['Peringkat', `#${peringkat}`]]))
    }
  },
  {
    name: 'afk', desc: 'Tandai kamu sedang afk (di grup)',
    async run(ctx) {
      profile(ctx.db, ctx.sender).afk = { since: Date.now(), reason: ctx.text || 'tanpa alasan' }
      ctx.save()
      await ctx.reply(box(ctx, 'Mode AFK', [['Alasan', ctx.text || 'tanpa alasan'], ['Info', 'Otomatis mati saat kamu kirim pesan lagi']]))
    }
  },
  {
    name: 'setbio', aliases: ['bio'], desc: 'Atur bio di profil bot',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'setbio', 'setbio Suka ngopi')
      profile(ctx.db, ctx.sender).bio = clip(ctx.text, 100)
      ctx.save()
      await ctx.reply(box(ctx, 'Bio Disimpan', [['Bio', clip(ctx.text, 100)]]))
    }
  },
  {
    name: 'profile', aliases: ['cekprofil', 'kartu'], desc: 'Kartu profil lengkap (atau milik orang yang di-reply)',
    async run(ctx) {
      const t = targetOf(ctx)
      const key = (t && Object.keys(ctx.db.users).find((k) => digits(k) === digits(t))) || ctx.sender
      const u = ctx.db.users[key] || profile(ctx.db, key)
      await ctx.reply(box(ctx, 'Kartu Profil', [['Nama', u.name || digits(key)], ['Bio', u.bio || '-'], ['Level', levelOf(u.xp)], ['Saldo', `Rp${idr(u.money || 0)}`], ['Perintah dipakai', u.cmd || 0], ['Bergabung', new Date(u.firstSeen).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' })]]))
    }
  },
  {
    name: 'ceknomor', aliases: ['cekid', 'idku'], desc: 'ID & nomor kamu / chat ini',
    async run(ctx) {
      await ctx.reply(box(ctx, 'ID', [['Kamu', ctx.senderPn ? digits(ctx.senderPn) : digits(ctx.sender)], ['JID', ctx.sender], ['Chat', ctx.from]]))
    }
  },
  {
    name: 'getpp', aliases: ['ppwa', 'fotoprofil'], desc: 'Foto profil seseorang (reply / @tag / nomor)',
    async run(ctx) {
      const jid = targetOf(ctx) || ctx.sender
      let url
      try { url = await ctx.sock.profilePictureUrl(jid, 'image') } catch {}
      if (!url) return ctx.fail('♛ Foto profil tidak ada / disembunyikan.')
      await ctx.sock.sendMessage(ctx.from, { image: { url }, caption: ctx.f('♛ Foto profil') }, { quoted: ctx.m })
    }
  }
]
