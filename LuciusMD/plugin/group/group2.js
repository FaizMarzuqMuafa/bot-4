// Lucius MD - zammsdev | Menu Group: lanjutan (peringatan, bisukan, catatan, absen, polling, pengaturan)
import { box, usage, needAdmin, groupInfo, targetOf, quotedOf, mediaOf, downloadMedia, textOrQuoted, clip } from '../../lib/inti/kit.js'
import { digits } from '../../lib/inti/utils.js'

const only = { groupOnly: true }
const gs = (ctx) => (ctx.db.groups[ctx.from] ||= {})
const jidOf = (p) => p.phoneNumber || p.id
const onoff = (v) => (['on', 'aktif', 'nyala', '1'].includes(v) ? true : ['off', 'mati', 'nonaktif', '0'].includes(v) ? false : null)
const toggle = (name, key, desc, label) => ({
  ...only, name, desc: `${desc}: on | off (admin)`,
  async run(ctx) {
    const g = await needAdmin(ctx); if (!g) return
    const v = onoff((ctx.args[0] || '').toLowerCase())
    if (v === null) return usage(ctx, name, `${name} on | off`)
    gs(ctx)[key] = v; ctx.save()
    await ctx.reply(box(ctx, label, [['Status', v ? 'aktif' : 'mati']]))
  }
})

export default [
  {
    ...only, name: 'antiswgc', desc: 'Hapus status grup: on | kick | off (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      const a = (ctx.args[0] || '').toLowerCase()
      const v = a === 'kick' ? 'kick' : onoff(a)
      if (v === null) return usage(ctx, 'antiswgc', 'antiswgc on | kick | off')
      gs(ctx).antiswgc = v; ctx.save()
      await ctx.reply(box(ctx, 'Anti SWGC', [['Status', v === 'kick' ? 'aktif + kick' : v ? 'aktif' : 'mati']]))
    }
  },
  toggle('antitoxic', 'antitoxic', 'Hapus kata kasar; 3 peringatan = dikeluarkan', 'Antitoxic'),
  toggle('antispam', 'antispam', 'Hapus pesan beruntun (7 pesan / 8 detik)', 'Antispam'),
  {
    ...only, name: 'warn', aliases: ['peringatan', 'beriperingatan'], desc: 'Beri peringatan; 3x = dikeluarkan (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      const t = targetOf(ctx); if (!t) return usage(ctx, 'warn', 'warn @user alasan')
      const who = digits(t), s = gs(ctx); s.warns ||= {}
      s.warns[who] = (s.warns[who] || 0) + 1; ctx.save()
      const n = s.warns[who]
      await ctx.sock.sendMessage(ctx.from, { text: box(ctx, 'Peringatan', [['Anggota', `@${who}`], ['Ke', `${n}/3`], ['Alasan', ctx.args.filter((a) => !a.startsWith('@') && !/^\d{8,}$/.test(a)).join(' ') || '-']]), mentions: [t] }, { quoted: ctx.m })
      if (n >= 3) { delete s.warns[who]; ctx.save(); await ctx.sock.groupParticipantsUpdate(ctx.from, [g.resolve(t)], 'remove') }
    }
  },
  {
    ...only, name: 'unwarn', aliases: ['hapusperingatan'], desc: 'Kurangi satu peringatan (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx, { bot: false }); if (!g) return
      const t = targetOf(ctx); if (!t) return usage(ctx, 'unwarn', 'unwarn @user')
      const s = gs(ctx); const who = digits(t)
      if (!s.warns?.[who]) return ctx.fail('♛ Dia tidak punya peringatan.')
      s.warns[who]--; if (!s.warns[who]) delete s.warns[who]; ctx.save()
      await ctx.reply(box(ctx, 'Peringatan Dikurangi', [['Sisa', s.warns[who] || 0]]))
    }
  },
  {
    ...only, name: 'listwarn', aliases: ['daftarperingatan'], desc: 'Daftar peringatan anggota',
    async run(ctx) {
      const w = Object.entries(gs(ctx).warns || {})
      if (!w.length) return ctx.reply(ctx.f('♛ Tidak ada yang punya peringatan.'))
      await ctx.reply(box(ctx, 'Daftar Peringatan', w.map(([n, c]) => [n, `${c}/3`])))
    }
  },
  {
    ...only, name: 'resetwarn', desc: 'Hapus semua peringatan di grup (admin)',
    async run(ctx) { const g = await needAdmin(ctx, { bot: false }); if (!g) return; gs(ctx).warns = {}; ctx.save(); await ctx.reply(box(ctx, 'Peringatan Direset', [])) }
  },
  {
    ...only, name: 'mute', aliases: ['bisukan', 'diamkan'], desc: 'Hapus otomatis pesan seseorang (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      const t = targetOf(ctx); if (!t) return usage(ctx, 'mute', 'mute @user')
      const who = digits(t), s = gs(ctx); s.muted ||= []
      if (g.meta.participants.find((p) => digits(jidOf(p)) === who)?.admin) return ctx.fail('♛ Admin tidak bisa dibisukan.')
      if (!s.muted.includes(who)) s.muted.push(who); ctx.save()
      await ctx.reply(box(ctx, 'Dibisukan', [['Anggota', who], ['Info', 'pesannya akan dihapus bot']]))
    }
  },
  {
    ...only, name: 'unmute', aliases: ['bukabisu'], desc: 'Cabut bisu (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx, { bot: false }); if (!g) return
      const t = targetOf(ctx); if (!t) return usage(ctx, 'unmute', 'unmute @user')
      const s = gs(ctx); s.muted = (s.muted || []).filter((x) => x !== digits(t)); ctx.save()
      await ctx.reply(box(ctx, 'Bisu Dicabut', [['Anggota', digits(t)]]))
    }
  },
  {
    ...only, name: 'listmute', desc: 'Daftar anggota yang dibisukan',
    async run(ctx) { const m = gs(ctx).muted || []; await ctx.reply(m.length ? box(ctx, 'Dibisukan', m.map((n, i) => [`${i + 1}`, n])) : ctx.f('♛ Tidak ada yang dibisukan.')) }
  },
  {
    ...only, name: 'tagadmin', aliases: ['panggiladmin', 'admins'], desc: 'Panggil semua admin',
    async run(ctx) {
      const { meta } = await groupInfo(ctx)
      const a = meta.participants.filter((p) => p.admin).map(jidOf)
      await ctx.sock.sendMessage(ctx.from, { text: `${ctx.f('♛ Panggilan Admin ♛')}\n${ctx.f('⛧ Pesan ·')} ${ctx.text || '-'}\n${a.map((j) => `@${digits(j)}`).join(' ')}`, mentions: a }, { quoted: ctx.quoted })
    }
  },
  {
    ...only, name: 'listmember', aliases: ['daftaranggota', 'anggota'], desc: 'Daftar semua anggota (maks 80)',
    async run(ctx) {
      const { meta } = await groupInfo(ctx)
      const p = meta.participants.slice(0, 80).map(jidOf)
      await ctx.sock.sendMessage(ctx.from, { text: `${ctx.f(`♛ Anggota (${meta.participants.length}) ♛`)}\n${p.map((j, i) => `${i + 1}. @${digits(j)}`).join('\n')}`, mentions: p }, { quoted: ctx.quoted })
    }
  },
  {
    ...only, name: 'setppgc', aliases: ['fotogrup', 'setfotogrup'], desc: 'Ganti foto grup (kirim/reply gambar) (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      const f = mediaOf(ctx.m, ['imageMessage'])
      if (!f) return usage(ctx, 'setppgc', 'setppgc  (kirim/reply gambar)')
      await ctx.sock.updateProfilePicture(ctx.from, await downloadMedia(ctx.sock, f))
      await ctx.reply(box(ctx, 'Foto Grup Diganti', []))
    }
  },
  {
    ...only, name: 'hapusppgc', desc: 'Hapus foto grup (admin)',
    async run(ctx) { const g = await needAdmin(ctx); if (!g) return; await ctx.sock.removeProfilePicture(ctx.from); await ctx.reply(box(ctx, 'Foto Grup Dihapus', [])) }
  },
  {
    ...only, name: 'polling', aliases: ['poll', 'jajak'], desc: 'Buat polling: polling Judul | opsi1 | opsi2 | ...',
    async run(ctx) {
      const [name, ...values] = ctx.text.split('|').map((x) => x.trim()).filter(Boolean)
      if (!name || values.length < 2) return usage(ctx, 'polling', 'polling Makan apa? | Nasi | Mie | Roti')
      await ctx.sock.sendMessage(ctx.from, { poll: { name: clip(name, 100), values: values.slice(0, 12).map((v) => clip(v, 90)), selectableCount: 1 } })
    }
  },
  {
    ...only, name: 'absen', aliases: ['hadir', 'presensi'], desc: 'Absen: absen mulai | absen (hadir) | absen daftar | absen hapus',
    async run(ctx) {
      const s = gs(ctx), a = (ctx.args[0] || '').toLowerCase()
      if (['mulai', 'buka'].includes(a)) { const g = await needAdmin(ctx, { bot: false }); if (!g) return; s.absen = { judul: clip(ctx.args.slice(1).join(' ') || 'Absen', 60), hadir: {} }; ctx.save(); return ctx.reply(box(ctx, 'Absen Dibuka', [['Judul', s.absen.judul], ['Hadir', `${ctx.prefix}absen`]])) }
      if (['hapus', 'tutup'].includes(a)) { const g = await needAdmin(ctx, { bot: false }); if (!g) return; delete s.absen; ctx.save(); return ctx.reply(box(ctx, 'Absen Ditutup', [])) }
      if (!s.absen) return ctx.fail('♛ Belum ada absen. Admin: .absen mulai <judul>')
      if (['daftar', 'list'].includes(a)) { const h = Object.entries(s.absen.hadir); return ctx.sock.sendMessage(ctx.from, { text: `${ctx.f(`♛ ${s.absen.judul} (${h.length}) ♛`)}\n${h.map(([n, t], i) => `${i + 1}. @${n} · ${t}`).join('\n') || '-'}`, mentions: h.map(([n]) => `${n}@s.whatsapp.net`) }, { quoted: ctx.m }) }
      const me = digits(ctx.senderPn || ctx.sender)
      if (s.absen.hadir[me]) return ctx.fail('♛ Kamu sudah absen.')
      s.absen.hadir[me] = new Date().toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' }); ctx.save()
      await ctx.reply(box(ctx, 'Hadir', [['Judul', s.absen.judul], ['Urutan', Object.keys(s.absen.hadir).length]]))
    }
  },
  {
    ...only, name: 'simpancatatan', aliases: ['addnote', 'catatgrup'], desc: 'Simpan catatan grup: simpancatatan nama isi (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx, { bot: false }); if (!g) return
      const [k, ...r] = ctx.text.split(/\s+/); const v = r.join(' ') || textOrQuoted({ ...ctx, text: '' })
      if (!k || !v) return usage(ctx, 'simpancatatan', 'simpancatatan wifi password: 12345')
      ;(gs(ctx).notes ||= {})[k.toLowerCase()] = clip(v, 1500); ctx.save()
      await ctx.reply(box(ctx, 'Catatan Disimpan', [['Nama', k.toLowerCase()], ['Ambil', `${ctx.prefix}catatan ${k.toLowerCase()}`]]))
    }
  },
  {
    ...only, name: 'catatan', aliases: ['getnote', 'note'], desc: 'Ambil catatan grup (tanpa nama = daftar)',
    async run(ctx) {
      const n = gs(ctx).notes || {}, k = (ctx.args[0] || '').toLowerCase()
      if (!k) return ctx.reply(Object.keys(n).length ? box(ctx, 'Catatan Grup', Object.keys(n).map((x, i) => [`${i + 1}`, x])) : ctx.f('♛ Belum ada catatan.'))
      if (!n[k]) return ctx.fail('♛ Catatan tidak ada.')
      await ctx.reply(`${ctx.f(`♛ ${k} ♛`)}\n${n[k]}`)
    }
  },
  {
    ...only, name: 'hapuscatatan', aliases: ['delnote'], desc: 'Hapus catatan grup (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx, { bot: false }); if (!g) return
      const k = (ctx.args[0] || '').toLowerCase(), n = gs(ctx).notes || {}
      if (!n[k]) return usage(ctx, 'hapuscatatan', 'hapuscatatan wifi')
      delete n[k]; ctx.save(); await ctx.reply(box(ctx, 'Catatan Dihapus', [['Nama', k]]))
    }
  },
  {
    ...only, name: 'setaturan', aliases: ['setrules'], desc: 'Atur aturan grup yang ditampilkan .aturan (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx, { bot: false }); if (!g) return
      if (!ctx.text) return usage(ctx, 'setaturan', 'setaturan 1. Sopan 2. Dilarang spam')
      gs(ctx).aturan = clip(ctx.text, 1500); ctx.save(); await ctx.reply(box(ctx, 'Aturan Disimpan', [['Lihat', `${ctx.prefix}aturan`]]))
    }
  },
  {
    ...only, name: 'pesansementara', aliases: ['ephemeral', 'disappearing'], desc: 'Pesan menghilang: off | 24j | 7h | 90h (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      const m = { off: 0, '24j': 86400, '1h': 86400, '7h': 604800, '90h': 7776000 }[(ctx.args[0] || '').toLowerCase()]
      if (m === undefined) return usage(ctx, 'pesansementara', 'pesansementara 7h  (off | 24j | 7h | 90h)')
      await ctx.sock.groupToggleEphemeral(ctx.from, m); await ctx.reply(box(ctx, 'Pesan Sementara', [['Durasi', m ? ctx.args[0] : 'dimatikan']]))
    }
  },
  {
    ...only, name: 'kunciinfo', aliases: ['lockinfo'], desc: 'Hanya admin yang boleh ubah info grup: on | off (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      const v = onoff((ctx.args[0] || '').toLowerCase()); if (v === null) return usage(ctx, 'kunciinfo', 'kunciinfo on | off')
      await ctx.sock.groupSettingUpdate(ctx.from, v ? 'locked' : 'unlocked'); await ctx.reply(box(ctx, 'Info Grup', [['Dikunci admin', v ? 'ya' : 'tidak']]))
    }
  },
  {
    ...only, name: 'modeadd', desc: 'Siapa yang boleh menambah anggota: admin | semua (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      const a = (ctx.args[0] || '').toLowerCase(); if (!['admin', 'semua'].includes(a)) return usage(ctx, 'modeadd', 'modeadd admin')
      await ctx.sock.groupMemberAddMode(ctx.from, a === 'admin' ? 'admin_add' : 'all_member_add'); await ctx.reply(box(ctx, 'Tambah Anggota', [['Boleh oleh', a]]))
    }
  },
  {
    ...only, name: 'persetujuan', aliases: ['joinapproval'], desc: 'Anggota baru perlu disetujui admin: on | off (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      const v = onoff((ctx.args[0] || '').toLowerCase()); if (v === null) return usage(ctx, 'persetujuan', 'persetujuan on | off')
      await ctx.sock.groupJoinApprovalMode(ctx.from, v ? 'on' : 'off'); await ctx.reply(box(ctx, 'Persetujuan Gabung', [['Status', v ? 'aktif' : 'mati']]))
    }
  },
  {
    ...only, name: 'terimasemua', aliases: ['approveall', 'setujuisemua'], desc: 'Setujui semua permintaan bergabung (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      const list = await ctx.sock.groupRequestParticipantsList(ctx.from)
      if (!list?.length) return ctx.fail('♛ Tidak ada permintaan bergabung.')
      await ctx.sock.groupRequestParticipantsUpdate(ctx.from, list.map((x) => x.jid || x.phone_number || x.id), 'approve')
      await ctx.reply(box(ctx, 'Permintaan Disetujui', [['Jumlah', list.length]]))
    }
  },
  {
    ...only, name: 'tolaksemua', aliases: ['rejectall'], desc: 'Tolak semua permintaan bergabung (admin)',
    async run(ctx) {
      const g = await needAdmin(ctx); if (!g) return
      const list = await ctx.sock.groupRequestParticipantsList(ctx.from)
      if (!list?.length) return ctx.fail('♛ Tidak ada permintaan bergabung.')
      await ctx.sock.groupRequestParticipantsUpdate(ctx.from, list.map((x) => x.jid || x.phone_number || x.id), 'reject')
      await ctx.reply(box(ctx, 'Permintaan Ditolak', [['Jumlah', list.length]]))
    }
  },
  {
    ...only, name: 'cekadmin', aliases: ['amiadmin'], desc: 'Cek status kamu & bot di grup',
    async run(ctx) {
      const g = await groupInfo(ctx)
      await ctx.reply(box(ctx, 'Status Admin', [['Kamu admin', g.isAdmin ? 'ya' : 'bukan'], ['Bot admin', g.isBotAdmin ? 'ya' : 'bukan']]))
    }
  }
]
