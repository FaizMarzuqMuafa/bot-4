// Lucius MD - zammsdev | Menu Owner: lanjutan (khusus owner)
import os from 'os'
import { box, usage, idr, clip, targetOf, mediaOf, downloadMedia } from '../../lib/inti/kit.js'
import { digits, runtime } from '../../lib/inti/utils.js'
import { rapikanDaftar } from '../../lib/inti/idwa.js'

const O = { ownerOnly: true }
const arr = (db, k) => (db.settings[k] ||= [])
const onoff = (v) => (['on', 'aktif', '1'].includes(v) ? true : ['off', 'mati', '0'].includes(v) ? false : null)
const flag = (name, key, desc, label, extra = []) => ({
  ...O, name, aliases: extra, desc: `${desc}: on | off`,
  async run(ctx) {
    const v = onoff((ctx.args[0] || '').toLowerCase())
    if (v === null) return usage(ctx, name, `${name} on | off`)
    ctx.db.settings[key] = v; ctx.save()
    await ctx.reply(box(ctx, label, [['Status', v ? 'aktif' : 'mati']]))
  }
})
const people = (add, del, list, key, label) => [
  { ...O, name: add, desc: `Tambah ${label}`, async run(ctx) { const n = digits(targetOf(ctx)); if (!n) return usage(ctx, add, `${add} @user  (atau nomor)`); if (!arr(ctx.db, key).includes(n)) arr(ctx.db, key).push(n); ctx.save(); await ctx.reply(box(ctx, `${label} Ditambah`, [['Nomor', n], ['Total', arr(ctx.db, key).length]])) } },
  { ...O, name: del, desc: `Hapus ${label}`, async run(ctx) { const n = digits(targetOf(ctx)); if (!n) return usage(ctx, del, `${del} @user`); ctx.db.settings[key] = arr(ctx.db, key).filter((x) => x !== n); ctx.save(); await ctx.reply(box(ctx, `${label} Dihapus`, [['Nomor', n]])) } },
  { ...O, name: list, desc: `Daftar ${label}`, async run(ctx) { const l = ctx.db.settings[key] = await rapikanDaftar(ctx.sock, ctx.from, arr(ctx.db, key)); ctx.save(); await ctx.reply(l.length ? box(ctx, `Daftar ${label}`, l.map((n, i) => [`${i + 1}`, n])) : ctx.f(`♛ Belum ada ${label.toLowerCase()}.`)) } }
]

export default [
  ...people('addowner', 'delowner', 'listowner', 'owners', 'Owner'),
  ...people('addprem', 'delprem', 'listprem', 'premium', 'Premium'),
  flag('autoread', 'autoread', 'Tandai pesan terbaca otomatis', 'Auto Read'),
  flag('autotyping', 'autotyping', 'Tampilkan "mengetik..." saat memproses', 'Auto Typing'),
  flag('anticall', 'anticall', 'Tolak panggilan masuk', 'Anti Call'),
  flag('maintenance', 'maintenance', 'Mode perbaikan (hanya owner)', 'Maintenance', ['perbaikan']),
  {
    ...O, name: 'matikanfitur', aliases: ['disablecmd', 'nonaktifkan'], desc: 'Matikan satu fitur untuk umum',
    async run(ctx) {
      const n = (ctx.args[0] || '').toLowerCase().replace(/^\./, ''), c = ctx.commandList.find((x) => x.name === n || x.aliases?.includes(n))
      if (!c) return usage(ctx, 'matikanfitur', 'matikanfitur tiktok')
      if (['matikanfitur', 'nyalakanfitur', 'menu'].includes(c.name)) return ctx.fail('♛ Fitur itu tidak boleh dimatikan.')
      if (!arr(ctx.db, 'disabled').includes(c.name)) arr(ctx.db, 'disabled').push(c.name); ctx.save()
      await ctx.reply(box(ctx, 'Fitur Dimatikan', [['Fitur', c.name]]))
    }
  },
  {
    ...O, name: 'nyalakanfitur', aliases: ['enablecmd', 'aktifkan'], desc: 'Nyalakan lagi fitur yang dimatikan',
    async run(ctx) {
      const n = (ctx.args[0] || '').toLowerCase(), c = ctx.commandList.find((x) => x.name === n || x.aliases?.includes(n))
      if (!c) return usage(ctx, 'nyalakanfitur', 'nyalakanfitur tiktok')
      ctx.db.settings.disabled = arr(ctx.db, 'disabled').filter((x) => x !== c.name); ctx.save()
      await ctx.reply(box(ctx, 'Fitur Dinyalakan', [['Fitur', c.name]]))
    }
  },
  {
    ...O, name: 'fituroff', aliases: ['listdisabled', 'fiturmati'], desc: 'Daftar fitur yang dimatikan',
    async run(ctx) { const d = arr(ctx.db, 'disabled'); await ctx.reply(d.length ? box(ctx, 'Fitur Dimatikan', d.map((x, i) => [`${i + 1}`, x])) : ctx.f('♛ Semua fitur menyala.')) }
  },
  {
    ...O, name: 'topfitur', aliases: ['cmdstats', 'terpopuler'], desc: 'Fitur yang paling sering dipakai',
    async run(ctx) {
      const t = Object.entries(ctx.db.stats.cmds || {}).sort((a, b) => b[1] - a[1]).slice(0, 15)
      await ctx.reply(t.length ? box(ctx, 'Fitur Terpopuler', t.map(([k, v], i) => [`${i + 1}. ${k}`, `${idr(v)}x`])) : ctx.f('♛ Belum ada data.'))
    }
  },
  {
    ...O, name: 'sysinfo', aliases: ['server', 'infoserver'], desc: 'Info server: CPU, RAM, beban, OS',
    async run(ctx) {
      const cpu = os.cpus(), tot = os.totalmem(), free = os.freemem(), mem = process.memoryUsage()
      await ctx.reply(box(ctx, 'Info Server', [['OS', `${os.type()} ${os.release()} (${os.arch()})`], ['CPU', `${cpu[0]?.model?.trim() || '-'} ×${cpu.length}`], ['Beban (1/5/15m)', os.loadavg().map((x) => x.toFixed(2)).join(' / ')], ['RAM server', `${((tot - free) / 1073741824).toFixed(2)} / ${(tot / 1073741824).toFixed(2)} GB`], ['RAM bot', `${(mem.rss / 1048576).toFixed(0)} MB`], ['Node', process.version], ['Aktif bot', runtime(process.uptime())], ['Aktif server', runtime(os.uptime())]]))
    }
  },
  {
    ...O, name: 'setpp', aliases: ['setppbot', 'fotobot'], desc: 'Ganti foto profil bot (kirim/reply gambar)',
    async run(ctx) {
      const f = mediaOf(ctx.m, ['imageMessage'])
      if (!f) return usage(ctx, 'setpp', 'setpp  (kirim/reply gambar)')
      await ctx.sock.updateProfilePicture(ctx.sock.user.id, await downloadMedia(ctx.sock, f))
      await ctx.reply(box(ctx, 'Foto Bot Diganti', []))
    }
  },
  {
    ...O, name: 'join', aliases: ['gabung', 'masukgrup'], desc: 'Bot masuk grup lewat link undangan',
    async run(ctx) {
      const code = (ctx.text.match(/chat\.whatsapp\.com\/([A-Za-z0-9]{10,})/) || [])[1]
      if (!code) return usage(ctx, 'join', 'join https://chat.whatsapp.com/xxxx')
      const id = await ctx.sock.groupAcceptInvite(code)
      await ctx.reply(box(ctx, 'Bergabung', [['Grup', id || 'permintaan terkirim']]))
    }
  },
  {
    ...O, name: 'kirimpesan', aliases: ['pm', 'sendpm'], desc: 'Kirim pesan ke nomor: kirimpesan 628xxx isi pesan',
    async run(ctx) {
      const n = digits(ctx.args[0]), t = ctx.args.slice(1).join(' ')
      if (n.length < 8 || !t) return usage(ctx, 'kirimpesan', 'kirimpesan 6281234567890 Halo!')
      await ctx.sock.sendMessage(`${n}@s.whatsapp.net`, { text: t })
      await ctx.reply(box(ctx, 'Pesan Terkirim', [['Ke', n]]))
    }
  },
  {
    ...O, name: 'setpack', aliases: ['setstikerpack'], desc: 'Atur nama paket & pembuat stiker bawaan: setpack Paket | Pembuat',
    async run(ctx) {
      const [a, b] = ctx.text.split('|').map((x) => x.trim())
      if (!a) return usage(ctx, 'setpack', 'setpack Lucius MD | zammsdev')
      ctx.db.settings.sticker = { pack: clip(a, 40), author: clip(b || ctx.config.sticker?.author || 'zammsdev', 40) }; ctx.save()
      await ctx.reply(box(ctx, 'Pack Stiker', [['Paket', ctx.db.settings.sticker.pack], ['Pembuat', ctx.db.settings.sticker.author]]))
    }
  },
  {
    ...O, name: 'listblokir', aliases: ['blocklist'], desc: 'Daftar nomor yang diblokir di WhatsApp bot',
    async run(ctx) { const l = await ctx.sock.fetchBlocklist(); await ctx.reply(l.length ? box(ctx, `Diblokir (${l.length})`, l.slice(0, 50).map((j, i) => [`${i + 1}`, digits(j)])) : ctx.f('♛ Tidak ada yang diblokir.')) }
  },
  {
    ...O, name: 'unbanall', aliases: ['bersihban'], desc: 'Cabut semua ban',
    async run(ctx) { const n = arr(ctx.db, 'banned').length; ctx.db.settings.banned = []; ctx.save(); await ctx.reply(box(ctx, 'Ban Dibersihkan', [['Dicabut', n]])) }
  },
  {
    ...O, name: 'infopengguna', aliases: ['getuser', 'cekuser'], desc: 'Data seorang pengguna',
    async run(ctx) {
      const t = targetOf(ctx); if (!t) return usage(ctx, 'infopengguna', 'infopengguna @user')
      const k = Object.keys(ctx.db.users).find((x) => digits(x) === digits(t)); const u = ctx.db.users[k]
      if (!u) return ctx.fail('♛ Pengguna belum pernah memakai bot.')
      await ctx.reply(box(ctx, 'Data Pengguna', [['Nomor', digits(k)], ['Nama', u.name || '-'], ['Perintah', u.cmd || 0], ['XP', u.xp || 0], ['Saldo', `Rp${idr(u.money || 0)}`], ['Tabungan', `Rp${idr(u.bank || 0)}`], ['Banned', arr(ctx.db, 'banned').includes(digits(k)) ? 'ya' : 'tidak'], ['Premium', arr(ctx.db, 'premium').includes(digits(k)) ? 'ya' : 'tidak'], ['Pertama kali', new Date(u.firstSeen).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })]]))
    }
  },
  {
    ...O, name: 'totalpengguna', aliases: ['jumlahuser', 'userstat'], desc: 'Ringkasan jumlah pengguna & grup',
    async run(ctx) {
      const us = Object.values(ctx.db.users)
      await ctx.reply(box(ctx, 'Ringkasan', [['Pengguna', idr(us.length)], ['Aktif 24 jam', idr(us.filter((u) => u.lastSeen && Date.now() - u.lastSeen < 86400000).length || '-')], ['Total saldo beredar', `Rp${idr(us.reduce((s, u) => s + (u.money || 0) + (u.bank || 0), 0))}`], ['Grup tercatat', idr(Object.keys(ctx.db.groups).length)], ['Banned', arr(ctx.db, 'banned').length], ['Premium', arr(ctx.db, 'premium').length]]))
    }
  },
  {
    ...O, name: 'setmode', desc: 'Ganti mode bot: public | self',
    async run(ctx) { const m = (ctx.args[0] || '').toLowerCase(); if (!['public', 'self'].includes(m)) return usage(ctx, 'setmode', 'setmode public'); ctx.db.settings.mode = m; ctx.save(); await ctx.reply(box(ctx, 'Mode', [['Sekarang', m]])) }
  },
  {
    ...O, name: 'reloadmenu', aliases: ['jumlahfitur'], desc: 'Jumlah fitur per kategori saat ini',
    async run(ctx) {
      const c = {}; for (const x of ctx.commandList) if (!x.hide) c[x.category] = (c[x.category] || 0) + 1
      await ctx.reply(box(ctx, `Fitur (${Object.values(c).reduce((a, b) => a + b, 0)})`, Object.entries(c).map(([k, v]) => [k, v])))
    }
  },
  {
    ...O, name: 'resetgrup', desc: 'Hapus semua pengaturan grup ini (welcome, antilink, catatan...)',
    async run(ctx) { if (!ctx.isGroup) return ctx.fail('♛ Hanya di grup.'); delete ctx.db.groups[ctx.from]; ctx.save(); await ctx.reply(box(ctx, 'Pengaturan Grup Direset', [])) }
  }
]
