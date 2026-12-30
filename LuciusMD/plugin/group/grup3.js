// Lucius MD - zammsdev | fitur grup pindahan Mora
import { guard, usage, needAdmin, groupInfo, targetOf, quotedOf, box, clip } from '../../lib/inti/kit.js'
import { digits } from '../../lib/inti/utils.js'
import { gr, PROTEKSI } from '../../lib/fitur/grupmora.js'

const HARI = 86_400_000
const vote = new Map() // chat -> { target, id, suara:Set, sampai }
const tag = (j) => `@${digits(j)}`
const waktu = (t) => /^([01]?\d|2[0-3])[:.][0-5]\d$/.test(t) ? t.replace('.', ':').padStart(5, '0') : null
const cmd = (name, desc, run) => guard({ name, desc, groupOnly: true, run })
const admin = (name, desc, run, opsi = { bot: false }) => cmd(name, desc, async (ctx) => { const i = await needAdmin(ctx, opsi); if (i) await run(ctx, i) })

const jadwal = (aksi) => admin(`jadwal${aksi}`, `Jadwal ${aksi} grup otomatis (WIB)`, async (ctx) => {
  const t = waktu(ctx.args[0] || '')
  if (!t) return usage(ctx, `jadwal${aksi} 07:00`)
  ;(gr(ctx.from).jadwal ||= {})[aksi] = t; ctx.save()
  await ctx.reply(box(ctx, 'Jadwal Disimpan', [[aksi, `${t} WIB`]]))
})
const saklar = (name, desc, kunci) => admin(name, desc, async (ctx) => {
  const a = (ctx.args[0] || '').toLowerCase()
  if (!['on', 'off'].includes(a)) return ctx.reply(`♛ ${name} · ${gr(ctx.from)[kunci] ? 'ON' : 'OFF'}\n⛧ ${ctx.prefix}${name} on / off`)
  gr(ctx.from)[kunci] = a === 'on'; ctx.save()
  await ctx.reply(`♛ ${name} ${a === 'on' ? 'aktif' : 'mati'}.`)
})

export default [
  jadwal('buka'), jadwal('tutup'),
  admin('hapusjadwal', 'Hapus jadwal buka/tutup', async (ctx) => { delete gr(ctx.from).jadwal; ctx.save(); await ctx.reply('♛ Jadwal dihapus.') }),
  saklar('onlyadmin', 'Bot hanya melayani admin', 'onlyAdmin'),
  saklar('notif', 'Kabar saat admin naik/turun', 'notif'),
  admin('joinreq', 'Permintaan gabung: list | terima | tolak', async (ctx) => {
    const list = await ctx.sock.groupRequestParticipantsList(ctx.from)
    const a = (ctx.args[0] || '').toLowerCase()
    if (!list.length) return ctx.reply('♛ Tidak ada permintaan gabung.')
    if (a === 'terima' || a === 'tolak') {
      await ctx.sock.groupRequestParticipantsUpdate(ctx.from, list.map((x) => x.jid), a === 'terima' ? 'approve' : 'reject')
      return ctx.reply(`♛ ${list.length} permintaan di${a}.`)
    }
    await ctx.reply(`${box(ctx, 'Permintaan Gabung', list.slice(0, 30).map((x, i) => [i + 1, digits(x.phone_number || x.jid)]))}\n\n⛧ ${ctx.prefix}joinreq terima / tolak`)
  }, {}),
  cmd('topchat', 'Peringkat paling aktif', async (ctx) => {
    const top = Object.entries(gr(ctx.from).aktif || {}).sort((a, b) => b[1].n - a[1].n).slice(0, 10)
    if (!top.length) return ctx.reply('♛ Belum ada data chat.')
    await ctx.sock.sendMessage(ctx.from, { text: `♛ TOP CHAT ♛\n${top.map(([j, v], i) => `⛧ ${i + 1}. ${tag(j)} · ${v.n} pesan`).join('\n')}`, mentions: top.map(([j]) => j) }, { quoted: ctx.m })
  }),
  admin('kickinaktif', 'Daftar/keluarkan anggota tidak aktif', async (ctx, info) => {
    const hari = Math.min(90, Math.max(1, parseInt(ctx.args[0]) || 0))
    if (!hari) return usage(ctx, 'kickinaktif <hari> [ya]', 'kickinaktif 14')
    const g = gr(ctx.from)
    if (Date.now() - (g.sejak || Date.now()) < hari * HARI) return ctx.fail(`♛ Data aktivitas belum genap ${hari} hari.`)
    const aktif = new Set(Object.entries(g.aktif || {}).filter(([, v]) => Date.now() - v.at < hari * HARI).map(([j]) => digits(j)))
    const bot = [ctx.sock.user?.id, ctx.sock.user?.lid].map((x) => digits(String(x || '').split(':')[0].split('@')[0]))
    const diam = info.meta.participants.filter((p) => !p.admin && ![p.id, p.lid, p.phoneNumber].map(digits).some((d) => d && (aktif.has(d) || bot.includes(d))))
    if (!diam.length) return ctx.reply('♛ Tidak ada anggota inaktif.')
    if (ctx.args[1] !== 'ya') return ctx.sock.sendMessage(ctx.from, { text: `♛ INAKTIF ${hari} HARI (${diam.length}) ♛\n${diam.slice(0, 50).map((p) => `⛧ ${tag(p.id)}`).join('\n')}\n\n⛧ Keluarkan · ${ctx.prefix}kickinaktif ${hari} ya`, mentions: diam.map((p) => p.id) })
    await ctx.sock.groupParticipantsUpdate(ctx.from, diam.slice(0, 30).map((p) => p.id), 'remove')
    await ctx.reply(`♛ ${Math.min(30, diam.length)} anggota dikeluarkan.`)
  }, {}),
  cmd('idgc', 'ID grup ini', async (ctx) => ctx.reply(box(ctx, 'ID Grup', [['ID', ctx.from]]))),
  admin('votekickmin', 'Jumlah suara untuk votekick', async (ctx) => {
    const n = parseInt(ctx.args[0])
    if (!(n >= 2 && n <= 50)) return usage(ctx, 'votekickmin 2-50', 'votekickmin 5')
    gr(ctx.from).votekickMin = n; ctx.save(); await ctx.reply(`♛ Votekick butuh ${n} suara.`)
  }),
  cmd('votekick', 'Voting keluarkan anggota', async (ctx) => {
    const info = await groupInfo(ctx)
    if (!info.isBotAdmin) return ctx.fail('♛ Jadikan bot admin dulu.')
    const min = gr(ctx.from).votekickMin || 5
    let v = vote.get(ctx.from)
    if (v && v.sampai < Date.now()) { vote.delete(ctx.from); v = null }
    const t = targetOf(ctx)
    if (!v) {
      if (!t) return usage(ctx, 'votekick @user', 'votekick @user')
      const id = info.resolve(t)
      if (info.meta.participants.find((p) => p.id === id)?.admin) return ctx.fail('♛ Admin tidak bisa di-votekick.')
      v = { id, suara: new Set([ctx.sender]), sampai: Date.now() + 5 * 60_000 }
      vote.set(ctx.from, v)
    } else v.suara.add(ctx.sender)
    if (v.suara.size >= min) {
      vote.delete(ctx.from)
      await ctx.sock.groupParticipantsUpdate(ctx.from, [v.id], 'remove')
      return ctx.reply('♛ Suara cukup, anggota dikeluarkan.')
    }
    await ctx.sock.sendMessage(ctx.from, { text: `♛ VOTEKICK ${tag(v.id)} ♛\n⛧ Suara · ${v.suara.size}/${min}\n⛧ Setuju · ketik ${ctx.prefix}votekick\n⛧ Berlaku 5 menit`, mentions: [v.id] })
  }),
  admin('pinpesan', 'Sematkan pesan yang di-reply', async (ctx) => {
    const q = quotedOf(ctx.m)
    if (!q) return usage(ctx, 'pinpesan (reply pesan) 24j|7h|30h')
    const time = { '24j': 86400, '7h': 604800, '30h': 2592000 }[ctx.args[0]] || 86400
    await ctx.sock.sendMessage(ctx.from, { pin: q.key, type: 1, time })
    await ctx.reply('♛ Pesan disematkan.')
  }, {}),
  cmd('cekwarn', 'Cek peringatan anggota', async (ctx) => {
    const t = targetOf(ctx) || ctx.sender
    await ctx.reply(box(ctx, 'Peringatan', [['Nomor', digits(t)], ['Jumlah', `${gr(ctx.from).warns?.[digits(t)] || 0}/3`]]))
  }),
  admin('ubahwarn', 'Ubah jumlah peringatan', async (ctx) => {
    const t = targetOf(ctx), n = Number(ctx.args.at(-1))
    if (!t || !(n >= 0 && n <= 2) || !Number.isInteger(n)) return usage(ctx, 'ubahwarn @user 0-2', 'ubahwarn @user 1')
    const w = (gr(ctx.from).warns ||= {})
    if (n) w[digits(t)] = n; else delete w[digits(t)]
    ctx.save(); await ctx.reply(box(ctx, 'Peringatan Diubah', [['Jumlah', `${n}/3`]]))
  }),
  admin('delrules', 'Hapus aturan grup', async (ctx) => { delete gr(ctx.from).aturan; ctx.save(); await ctx.reply('♛ Aturan dihapus.') }),
  admin('setintro', 'Atur format intro anggota baru (off = matikan)', async (ctx) => {
    if (!ctx.text) return usage(ctx, 'setintro <format>', 'setintro Nama:\nUmur:\nAsal:')
    if (ctx.text === 'off') delete gr(ctx.from).intro; else gr(ctx.from).intro = clip(ctx.text, 1000)
    ctx.save(); await ctx.reply('♛ Intro disimpan.')
  }),
  cmd('intro', 'Tampilkan format intro', async (ctx) => ctx.reply(gr(ctx.from).intro ? `♛ INTRO ♛\n${gr(ctx.from).intro}` : `♛ Belum diatur. ${ctx.prefix}setintro <format>`)),
  cmd('proteksi', 'Proteksi grup: lihat / on / off', async (ctx) => {
    const [j = '', a = ''] = ctx.args.map((x) => x.toLowerCase())
    const p = (gr(ctx.from).proteksi ||= {})
    if (!(j in PROTEKSI) || !['on', 'off'].includes(a)) return ctx.reply(`${box(ctx, 'Proteksi', Object.keys(PROTEKSI).map((k) => [k, p[k] ? 'ON' : 'OFF']))}\n\n⛧ ${ctx.prefix}proteksi <jenis> on/off`)
    if (!(await needAdmin(ctx))) return
    if (a === 'on') p[j] = true; else delete p[j]
    ctx.save(); await ctx.reply(`♛ Proteksi ${j} ${a === 'on' ? 'aktif' : 'mati'}.`)
  }),
  // Tambahkan Meta AI (bot resmi Meta di WhatsApp) ke grup. Khusus admin grup & owner bot (needAdmin sudah meloloskan ctx.isOwner).
  // Bot harus admin di grup karena nambah "anggota" lewat groupParticipantsUpdate.
  { ...admin('addmeta', 'Tambahkan Meta AI ke grup', async (ctx) => {
      const JID_META = ['867051314767696@bot', '13135550002@s.whatsapp.net'] // JID resmi Meta AI, beda-beda per wilayah/server, dicoba satu per satu
      for (const jid of JID_META) {
        try {
          const r = await ctx.sock.groupParticipantsUpdate(ctx.from, [jid], 'add')
          const st = String(r?.[0]?.status || '200')
          if (st === '200') return ctx.reply('♛ Meta AI berhasil ditambahkan ke grup.')
          if (st === '409') return ctx.reply('♛ Meta AI sudah ada di grup ini.')
        } catch {} // coba JID berikutnya
      }
      return ctx.fail('♛ Meta AI belum tersedia untuk grup ini (mungkin belum didukung di wilayah/server ini).')
    }, {}),
    aliases: ['metaai', 'tambahmeta']
  }
]
