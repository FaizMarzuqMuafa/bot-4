// Lucius MD - zammsdev | Menu User: catatan, tugas, pengingat, hadiah, status hubungan
import { box, usage, clip, profile, targetOf, idr } from '../../lib/inti/kit.js'
import { cooldown, dur, reward } from '../../lib/game/gamestate.js'
import { digits } from '../../lib/inti/utils.js'

const list = (u, k) => (u[k] ||= [])
const parseDur = (s) => { const m = /^(\d+)\s*(d|detik|s|m|menit|j|jam|h|hari)$/i.exec(s || ''); if (!m) return 0; const n = +m[1]; const u = m[2].toLowerCase(); return n * ({ d: 1, detik: 1, s: 1, m: 60, menit: 60, j: 3600, jam: 3600, h: 86400, hari: 86400 }[u]) * 1000 }
const keyOf = (db, t) => Object.keys(db.users).find((k) => digits(k) === digits(t))

export default [
  {
    name: 'catat', aliases: ['memo'], desc: 'Simpan catatan pribadi (maks 30)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'catat', 'catat beli susu besok')
      const u = profile(ctx.db, ctx.sender), n = list(u, 'catatan')
      if (n.length >= 30) return ctx.fail('♛ Catatan penuh (30). Hapus dulu dengan .hapuscatat <no>')
      n.push({ t: clip(ctx.text, 500), at: Date.now() }); ctx.save()
      await ctx.reply(box(ctx, 'Catatan Disimpan', [['Nomor', n.length], ['Lihat', `${ctx.prefix}listcatat`]]))
    }
  },
  {
    name: 'listcatat', aliases: ['catatanku', 'notes'], desc: 'Lihat catatan pribadi',
    async run(ctx) {
      const n = list(profile(ctx.db, ctx.sender), 'catatan')
      await ctx.reply(n.length ? box(ctx, 'Catatanku', n.map((x, i) => [`${i + 1}`, x.t])) : ctx.f('♛ Belum ada catatan.'))
    }
  },
  {
    name: 'hapuscatat', aliases: ['delcatat'], desc: 'Hapus catatan pribadi: hapuscatat 2 | semua',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), n = list(u, 'catatan'), a = ctx.args[0]
      if (a === 'semua') { u.catatan = []; ctx.save(); return ctx.reply(box(ctx, 'Catatan Dihapus', [['Semua', 'ya']])) }
      const i = Number(a) - 1
      if (!(i >= 0 && i < n.length)) return usage(ctx, 'hapuscatat', 'hapuscatat 2')
      n.splice(i, 1); ctx.save(); await ctx.reply(box(ctx, 'Catatan Dihapus', [['Sisa', n.length]]))
    }
  },
  {
    name: 'todo', aliases: ['tugas', 'daftartugas'], desc: 'Daftar tugas: todo tambah <isi> | todo selesai <no> | todo hapus <no> | todo',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), t = list(u, 'todo'), [a, ...r] = ctx.args, rest = r.join(' ')
      if (a === 'tambah' && rest) { if (t.length >= 40) return ctx.fail('♛ Daftar penuh (40).'); t.push({ t: clip(rest, 200), done: false }); ctx.save(); return ctx.reply(box(ctx, 'Tugas Ditambah', [['Nomor', t.length]])) }
      if (a === 'selesai' || a === 'hapus') {
        const i = Number(r[0]) - 1; if (!(i >= 0 && i < t.length)) return usage(ctx, 'todo', `todo ${a} 1`)
        if (a === 'selesai') t[i].done = !t[i].done; else t.splice(i, 1)
        ctx.save()
      }
      if (a === 'bersih') { u.todo = t.filter((x) => !x.done); ctx.save() }
      const cur = list(u, 'todo')
      await ctx.reply(cur.length ? box(ctx, 'Daftar Tugas', [...cur.map((x, i) => [`${i + 1}. ${x.done ? '✅' : '⬜'}`, x.t]), ['Perintah', 'todo tambah · selesai · hapus · bersih']]) : box(ctx, 'Daftar Tugas', [['Kosong', `${ctx.prefix}todo tambah beli kopi`]]))
    }
  },
  {
    name: 'ingatkan', aliases: ['remind'], desc: 'Pengingat: ingatkan 10m minum obat (d/m/j/h)',
    async run(ctx) {
      const ms = parseDur(ctx.args[0]), text = ctx.args.slice(1).join(' ')
      if (!ms || !text) return usage(ctx, 'ingatkan', 'ingatkan 30m rapat  |  ingatkan 2j jemur baju  |  ingatkan 1h bayar listrik')
      if (ms < 10_000 || ms > 30 * 86400_000) return ctx.fail('♛ Rentang waktu: 10 detik – 30 hari.')
      const mine = (ctx.db.reminders ||= []).filter((r) => r.user === ctx.sender)
      if (mine.length >= 10) return ctx.fail('♛ Maksimal 10 pengingat aktif.')
      ctx.db.reminders.push({ chat: ctx.from, user: ctx.sender, at: Date.now() + ms, text: clip(text, 300) }); ctx.save()
      await ctx.reply(box(ctx, 'Pengingat Dibuat', [['Isi', clip(text, 100)], ['Dalam', dur(Math.round(ms / 1000))]]))
    }
  },
  {
    name: 'pengingatku', aliases: ['listremind'], desc: 'Daftar pengingat aktif',
    async run(ctx) {
      const mine = (ctx.db.reminders || []).filter((r) => r.user === ctx.sender)
      await ctx.reply(mine.length ? box(ctx, 'Pengingat Aktif', mine.map((r, i) => [`${i + 1}. ${new Date(r.at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}`, clip(r.text, 70)])) : ctx.f('♛ Tidak ada pengingat aktif.'))
    }
  },
  {
    name: 'batalingat', aliases: ['hapusingat'], desc: 'Batalkan semua pengingat milikmu',
    async run(ctx) { const n = (ctx.db.reminders || []).length; ctx.db.reminders = (ctx.db.reminders || []).filter((r) => r.user !== ctx.sender); ctx.save(); await ctx.reply(box(ctx, 'Pengingat Dibatalkan', [['Jumlah', n - ctx.db.reminders.length]])) }
  },
  {
    name: 'weekly', aliases: ['mingguan', 'hadiahmingguan'], desc: 'Hadiah mingguan',
    async run(ctx) {
      const left = cooldown(ctx, 'weekly', 7 * 86400); if (left) return ctx.fail(`♛ Belum waktunya. Tunggu ${dur(left)}.`)
      reward(ctx, 5000); await ctx.reply(box(ctx, 'Hadiah Mingguan', [['Dapat', 'Rp5.000'], ['Saldo', `Rp${idr(profile(ctx.db, ctx.sender).money)}`]]))
    }
  },
  {
    name: 'monthly', aliases: ['bulanan', 'hadiahbulanan'], desc: 'Hadiah bulanan',
    async run(ctx) {
      const left = cooldown(ctx, 'monthly', 30 * 86400); if (left) return ctx.fail(`♛ Belum waktunya. Tunggu ${dur(left)}.`)
      reward(ctx, 25000); await ctx.reply(box(ctx, 'Hadiah Bulanan', [['Dapat', 'Rp25.000'], ['Saldo', `Rp${idr(profile(ctx.db, ctx.sender).money)}`]]))
    }
  },
  {
    name: 'ulangtahun', aliases: ['setultah', 'ultah'], desc: 'Atur tanggal ulang tahun: ulangtahun 17-08',
    async run(ctx) {
      const m = /^(\d{1,2})[-/.](\d{1,2})$/.exec(ctx.text.trim())
      if (!m || +m[1] < 1 || +m[1] > 31 || +m[2] < 1 || +m[2] > 12) return usage(ctx, 'ulangtahun', 'ulangtahun 17-08')
      profile(ctx.db, ctx.sender).ultah = `${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`; ctx.save()
      await ctx.reply(box(ctx, 'Ulang Tahun Disimpan', [['Tanggal', profile(ctx.db, ctx.sender).ultah], ['Cek bersama', `${ctx.prefix}ultahterdekat`]]))
    }
  },
  {
    name: 'ultahterdekat', aliases: ['ultahbulanini'], desc: 'Ulang tahun pengguna dalam 30 hari ke depan',
    async run(ctx) {
      const now = new Date(), y = now.getFullYear()
      const rows = Object.values(ctx.db.users).filter((u) => u.ultah).map((u) => { const [d, m] = u.ultah.split('-').map(Number); let t = new Date(y, m - 1, d); if (t < new Date(y, now.getMonth(), now.getDate())) t = new Date(y + 1, m - 1, d); return [u, Math.ceil((t - now) / 86400000)] }).filter(([, d]) => d <= 30).sort((a, b) => a[1] - b[1]).slice(0, 10)
      await ctx.reply(rows.length ? box(ctx, 'Ulang Tahun Terdekat', rows.map(([u, d]) => [u.name || 'Pengguna', d <= 0 ? 'hari ini 🎂' : `${d} hari lagi (${u.ultah})`])) : ctx.f('♛ Tidak ada ulang tahun dalam 30 hari.'))
    }
  },
  {
    name: 'gelar', aliases: ['title', 'settitle'], desc: 'Atur gelar di kartu profil',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'gelar', 'gelar Raja Rebahan')
      profile(ctx.db, ctx.sender).gelar = clip(ctx.text.replace(/[*_~`]/g, ''), 30); ctx.save()
      await ctx.reply(box(ctx, 'Gelar Disimpan', [['Gelar', profile(ctx.db, ctx.sender).gelar]]))
    }
  },
  {
    name: 'lamar', aliases: ['propose', 'tembak'], desc: 'Lamar pengguna lain (hiburan)',
    async run(ctx) {
      const t = targetOf(ctx); if (!t) return usage(ctx, 'lamar', 'lamar @user')
      const k = keyOf(ctx.db, t); if (!k || ctx.db.users[k] === ctx.db.users[ctx.sender]) return ctx.fail('♛ Target tidak valid / belum pernah memakai bot.')
      const me = profile(ctx.db, ctx.sender), you = ctx.db.users[k]
      if (me.pasangan) return ctx.fail('♛ Kamu sudah punya pasangan. .cerai dulu.')
      if (you.pasangan) return ctx.fail('♛ Dia sudah punya pasangan.')
      you.lamaran = { dari: ctx.sender, at: Date.now() }; ctx.save()
      await ctx.sock.sendMessage(ctx.from, { text: box(ctx, 'Lamaran', [['Dari', `@${digits(ctx.sender)}`], ['Untuk', `@${digits(t)}`], ['Jawab', `${ctx.prefix}terima  atau  ${ctx.prefix}tolak`]]), mentions: [ctx.senderPn || ctx.sender, t] }, { quoted: ctx.m })
    }
  },
  {
    name: 'terima', aliases: ['accept'], desc: 'Terima lamaran',
    async run(ctx) {
      const me = profile(ctx.db, ctx.sender), l = me.lamaran
      if (!l || Date.now() - l.at > 3600_000) return ctx.fail('♛ Tidak ada lamaran aktif.')
      const dari = ctx.db.users[l.dari]; if (!dari || dari.pasangan) { delete me.lamaran; return ctx.fail('♛ Lamaran tidak berlaku lagi.') }
      me.pasangan = l.dari; dari.pasangan = ctx.sender; me.sejak = dari.sejak = Date.now(); delete me.lamaran; ctx.save()
      await ctx.reply(box(ctx, 'Resmi Berpasangan 💍', [['Kalian', `${me.name || digits(ctx.sender)} & ${dari.name || digits(l.dari)}`]]))
    }
  },
  {
    name: 'tolak', aliases: ['reject'], desc: 'Tolak lamaran',
    async run(ctx) { const me = profile(ctx.db, ctx.sender); if (!me.lamaran) return ctx.fail('♛ Tidak ada lamaran aktif.'); delete me.lamaran; ctx.save(); await ctx.reply(box(ctx, 'Lamaran Ditolak', [])) }
  },
  {
    name: 'cerai', aliases: ['putus', 'breakup'], desc: 'Akhiri hubungan',
    async run(ctx) {
      const me = profile(ctx.db, ctx.sender)
      if (!me.pasangan) return ctx.fail('♛ Kamu tidak punya pasangan.')
      const other = ctx.db.users[me.pasangan]; if (other) { delete other.pasangan; delete other.sejak }
      delete me.pasangan; delete me.sejak; ctx.save(); await ctx.reply(box(ctx, 'Hubungan Berakhir', [['Info', 'kalian kembali sendiri-sendiri']]))
    }
  },
  {
    name: 'pasanganku', aliases: ['couplestatus', 'status.hubungan'.replace('.', '')], desc: 'Lihat status pasangan',
    async run(ctx) {
      const me = profile(ctx.db, ctx.sender)
      if (!me.pasangan) return ctx.reply(box(ctx, 'Status Hubungan', [['Status', 'sendiri'], ['Coba', `${ctx.prefix}lamar @user`]]))
      const o = ctx.db.users[me.pasangan]
      await ctx.reply(box(ctx, 'Status Hubungan', [['Pasangan', o?.name || digits(me.pasangan)], ['Sejak', new Date(me.sejak).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' })], ['Lama', `${Math.floor((Date.now() - me.sejak) / 86400000)} hari`]]))
    }
  },
  {
    name: 'rekap', aliases: ['aktivitasku', 'myusage'], desc: 'Ringkasan aktivitasmu',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender)
      await ctx.reply(box(ctx, 'Rekap Aktivitas', [['Perintah dipakai', u.cmd || 0], ['XP', u.xp || 0], ['Streak harian', `${u.streak || 0} hari`], ['Catatan', (u.catatan || []).length], ['Tugas', (u.todo || []).length], ['Barang di tas', Object.values(u.tas || {}).reduce((a, b) => a + b, 0)], ['Pengguna sejak', new Date(u.firstSeen).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' })]]))
    }
  }
]
