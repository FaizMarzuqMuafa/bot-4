// Lucius MD - zammsdev | Menu RPG: karakter, kelas, bengkel, zona monster, arena, boss
import { box, usage, rand, pick, idr, profile, targetOf, clip } from '../../lib/inti/kit.js'
import { cooldown, dur, reward } from '../../lib/game/gamestate.js'
import { digits } from '../../lib/inti/utils.js'
import { CLASSES, FORGE, ZONES, WEAPONS, ARMORS, stats, hp, fight, inv, add, has, take, best, pet, lvl, rebirth, skillLv, PETS } from '../../lib/game/rpgdata.js'

const gem = (n) => `Rp${idr(n)}`
const BOSSES = [['Raja Goblin', 3000, 18], ['Golem Raksasa', 5000, 24], ['Naga Api', 6000, 30], ['Hydra Kuno', 8000, 36], ['Raja Lich', 10000, 44]]

const zoneCmds = Object.entries(ZONES).map(([name, z]) => ({
  name, desc: `Zona ${name}: butuh level ${z.lv}, cooldown ${dur(z.cd)}`,
  async run(ctx) {
    const u = profile(ctx.db, ctx.sender), S = stats(u)
    if (S.lv < z.lv) return ctx.fail(`♛ Zona ${name} butuh level ${z.lv}. Levelmu ${S.lv}.`)
    if (hp(u) < 20) return ctx.fail('♛ HP terlalu rendah. Pulihkan dengan .heal, .makan, atau .meditasi')
    const left = cooldown(ctx, `zona-${name}`, z.cd)
    if (left) return ctx.fail(`♛ Tunggu ${dur(left)} lagi untuk ${name}.`)
    const mon = pick(z.mon), r = fight(u, mon)
    u.hp = r.hpLeft
    if (r.win) {
      const n = Math.round(rand(...mon[3]) * S.gold), drop = mon[4] && Math.random() < 0.55 ? mon[4] : null
      if (drop) add(u, drop, rand(1, 2))
      reward(ctx, n)
      return ctx.reply(box(ctx, `Menang atas ${mon[0]}`, [['Zona', name], ['Ronde', r.rounds], ['Hadiah', gem(n)], drop && ['Drop', drop], ['HP', `${u.hp}/${S.maxhp}`]]))
    }
    const denda = Math.min(u.money || 0, Math.round(mon[3][0] / 5)); u.money = (u.money || 0) - denda; ctx.save()
    await ctx.reply(box(ctx, `Kalah dari ${mon[0]}`, [['Zona', name], ['Kehilangan', gem(denda)], ['HP', `${u.hp}/${S.maxhp}`], ['Saran', 'perkuat di .bengkel / .latihan']]))
  }
}))

export default [
  ...zoneCmds,
  {
    name: 'karakter', aliases: ['char', 'statrpg', 'rpgku'], desc: 'Kartu karakter RPG lengkap',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), S = stats(u), p = pet(u), w = best(u, WEAPONS)[0], a = best(u, ARMORS)[0]
      await ctx.reply(box(ctx, u.name || 'Karakter', [['Kelas', u.kelas || 'belum dipilih (.kelas)'], ['Level', `${S.lv}${rebirth(u) ? ` · lahir ulang ×${rebirth(u)}` : ''}`], ['HP', `${hp(u)}/${S.maxhp}`], ['Serangan / Pertahanan', `${S.atk} / ${S.def}`], ['Kekuatan', S.power], ['Senjata', w || 'tangan kosong'], ['Pelindung', a || 'tanpa pelindung'], p && ['Pendamping', `${PETS[p.jenis].emoji} ${p.nama || p.jenis} Lv ${p.lv}`], u.guild && ['Guild', ctx.db.guilds?.[u.guild]?.name || '-'], ['Saldo', gem(u.money || 0)]]))
    }
  },
  {
    name: 'kelas', aliases: ['class', 'pilihkelas'], desc: 'Pilih kelas karakter (ganti Rp5.000)',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), k = (ctx.args[0] || '').toLowerCase()
      if (!k) return ctx.reply(box(ctx, 'Kelas RPG', [...Object.entries(CLASSES).map(([n, c]) => [n, c.desc]), ['Pilih', `${ctx.prefix}kelas petarung`], u.kelas && ['Kelasmu', u.kelas]]))
      if (!CLASSES[k]) return usage(ctx, 'kelas', 'kelas penyihir')
      if (u.kelas === k) return ctx.fail('♛ Itu kelasmu sekarang.')
      if (u.kelas) { if ((u.money || 0) < 5000) return ctx.fail('♛ Ganti kelas butuh Rp5.000.'); u.money -= 5000 }
      u.kelas = k; ctx.save()
      await ctx.reply(box(ctx, 'Kelas Dipilih', [['Kelas', k], ['Bonus', CLASSES[k].desc]]))
    }
  },
  {
    name: 'perlengkapan', aliases: ['equipment', 'gear'], desc: 'Senjata, pelindung, dan alat yang kamu punya',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender)
      const gear = Object.keys(inv(u)).filter((k) => [...WEAPONS, ...ARMORS].some(([n]) => n === k) || /^(pancing|kapak|beliung)/.test(k))
      await ctx.reply(gear.length ? box(ctx, 'Perlengkapan', [['Terpakai (otomatis terbaik)', `${best(u, WEAPONS)[0] || '-'} / ${best(u, ARMORS)[0] || '-'}`], ...gear.map((g) => [g, '✓'])]) : ctx.f('♛ Belum punya perlengkapan. Lihat .toko dan .bengkel'))
    }
  },
  {
    name: 'bengkel', aliases: ['resepbengkel', 'forge'], desc: 'Daftar resep tempa senjata, zirah, alat',
    async run(ctx) { await ctx.reply(box(ctx, 'Bengkel Lucius', [...Object.entries(FORGE).map(([k, m]) => [k, Object.entries(m).map(([a, n]) => `${a}×${n}`).join(' + ')]), ['Tempa', `${ctx.prefix}tempa <nama>`]])) }
  },
  {
    name: 'tempa', aliases: ['craft', 'buat'], desc: 'Tempa perlengkapan dari bahan: tempa pedangbesi',
    async run(ctx) {
      const k = (ctx.args[0] || '').toLowerCase(), rec = FORGE[k]
      if (!rec) return usage(ctx, 'tempa', 'tempa pedangbesi  (lihat .bengkel)')
      const u = profile(ctx.db, ctx.sender)
      if (has(u, k)) return ctx.fail('♛ Kamu sudah punya itu.')
      const kurang = Object.entries(rec).filter(([i, n]) => !has(u, i, n)).map(([i, n]) => `${i} ${inv(u)[i] || 0}/${n}`)
      if (kurang.length) return ctx.fail(`♛ Bahan kurang: ${kurang.join(', ')}`)
      for (const [i, n] of Object.entries(rec)) take(u, i, n)
      add(u, k); ctx.save()
      const S = stats(u)
      await ctx.reply(box(ctx, 'Berhasil Menempa', [['Jadi', k], ['Serangan / Pertahanan', `${S.atk} / ${S.def}`]]))
    }
  },
  {
    name: 'latihan', aliases: ['train', 'berlatih'], desc: 'Berlatih (Rp100) untuk menambah XP, cooldown 30 menit',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender)
      if ((u.money || 0) < 100) return ctx.fail('♛ Biaya latihan Rp100.')
      const left = cooldown(ctx, 'latihan', 1800); if (left) return ctx.fail(`♛ Istirahat ${dur(left)} lagi.`)
      const xp = rand(25, 55); u.money -= 100; u.xp = (u.xp || 0) + xp; ctx.save()
      await ctx.reply(box(ctx, 'Latihan', [['Gerakan', pick(['Latihan pedang melawan boneka jerami', 'Lari mengelilingi desa', 'Latihan memanah sasaran', 'Meditasi pernapasan', 'Angkat batu besar'])], ['XP', `+${xp}`], ['Level', lvl(u)]]))
    }
  },
  {
    name: 'meditasi', aliases: ['istirahat', 'rest'], desc: 'Pulihkan 25% HP, cooldown 15 menit',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), S = stats(u)
      if (hp(u) >= S.maxhp) return ctx.fail('♛ HP sudah penuh.')
      const left = cooldown(ctx, 'meditasi', 900); if (left) return ctx.fail(`♛ Tunggu ${dur(left)} lagi.`)
      u.hp = Math.min(S.maxhp, hp(u) + Math.round(S.maxhp * 0.25)); ctx.save()
      await ctx.reply(box(ctx, 'Meditasi', [['HP', `${u.hp}/${S.maxhp}`]]))
    }
  },
  {
    name: 'arena', aliases: ['duelrpg', 'tantang'], desc: 'Duel dengan pemain lain: arena @user (cooldown 10 menit)',
    async run(ctx) {
      const t = targetOf(ctx); if (!t) return usage(ctx, 'arena', 'arena @user')
      const key = Object.keys(ctx.db.users).find((k) => digits(k) === digits(t))
      if (!key || ctx.db.users[key] === ctx.db.users[ctx.sender]) return ctx.fail('♛ Lawan tidak valid / belum pernah memakai bot.')
      const left = cooldown(ctx, 'arena', 600); if (left) return ctx.fail(`♛ Atur napas dulu ${dur(left)}.`)
      const A = profile(ctx.db, ctx.sender), B = ctx.db.users[key], sa = stats(A), sb = stats(B)
      const ra = sa.power * (rand(80, 120) / 100), rb = sb.power * (rand(80, 120) / 100)
      const menang = ra >= rb, W = menang ? A : B, L = menang ? B : A
      const taruhan = Math.min(Math.floor((L.money || 0) * 0.05), 1500)
      L.money = (L.money || 0) - taruhan; W.money = (W.money || 0) + taruhan; W.xp = (W.xp || 0) + 20; ctx.save()
      await ctx.sock.sendMessage(ctx.from, { text: box(ctx, 'Arena', [['Penantang', `@${digits(ctx.sender)} · kekuatan ${sa.power}`], ['Lawan', `@${digits(key)} · kekuatan ${sb.power}`], ['Pemenang', `@${digits(menang ? ctx.sender : key)}`], ['Taruhan', gem(taruhan)]]), mentions: [ctx.senderPn || ctx.sender, key] }, { quoted: ctx.m })
    }
  },
  {
    name: 'boss', aliases: ['bosraid', 'raid'], groupOnly: true, desc: 'Lihat / panggil boss grup (spawn tiap 1 jam)',
    async run(ctx) {
      const bs = (ctx.db.bosses ||= {})
      let b = bs[ctx.from]
      if (b && b.until < Date.now()) { delete bs[ctx.from]; b = null }
      if (!b) {
        const left = cooldown(ctx, `boss-${ctx.from}`, 3600)
        if (left) return ctx.fail(`♛ Boss berikutnya bisa dipanggil ${dur(left)} lagi.`)
        const [n, h, a] = pick(BOSSES)
        b = bs[ctx.from] = { nama: n, hp: h, max: h, atk: a, hits: {}, until: Date.now() + 24 * 3600_000 }
        ctx.save()
        return ctx.reply(box(ctx, 'Boss Muncul!', [['Nama', n], ['HP', `${h}/${h}`], ['Serang', `${ctx.prefix}serangboss`], ['Batas waktu', '24 jam']]))
      }
      const top = Object.entries(b.hits).sort((x, y) => y[1] - x[1]).slice(0, 5)
      await ctx.reply(box(ctx, b.nama, [['HP', `${b.hp}/${b.max} ${'▰'.repeat(Math.round((b.hp / b.max) * 10))}${'▱'.repeat(10 - Math.round((b.hp / b.max) * 10))}`], ...top.map(([j, d], i) => [`#${i + 1} ${digits(j)}`, `${idr(d)} dmg`])]))
    }
  },
  {
    name: 'serangboss', aliases: ['hajarboss', 'attackboss'], groupOnly: true, desc: 'Serang boss grup (cooldown 5 menit)',
    async run(ctx) {
      const b = ctx.db.bosses?.[ctx.from]
      if (!b || b.until < Date.now()) return ctx.fail('♛ Tidak ada boss. Panggil dengan .boss')
      const u = profile(ctx.db, ctx.sender), S = stats(u)
      if (hp(u) < 20) return ctx.fail('♛ HP terlalu rendah. .heal / .makan / .meditasi')
      const left = cooldown(ctx, 'serangboss', 300); if (left) return ctx.fail(`♛ Tunggu ${dur(left)} lagi.`)
      const dmg = Math.round(S.atk * rand(30, 60) / 10), balas = Math.max(1, Math.round((b.atk - S.def * 0.5) * rand(80, 130) / 100))
      b.hp = Math.max(0, b.hp - dmg); b.hits[ctx.sender] = (b.hits[ctx.sender] || 0) + dmg; u.hp = Math.max(1, hp(u) - balas)
      if (b.hp > 0) { ctx.save(); return ctx.reply(box(ctx, `Serangan ke ${b.nama}`, [['Damage', idr(dmg)], ['Sisa HP boss', `${idr(b.hp)}/${idr(b.max)}`], ['HP kamu', `${u.hp}/${S.maxhp}`]])) }
      const total = Object.values(b.hits).reduce((a, c) => a + c, 0), pool = 12000 + b.max
      const rows = []
      for (const [j, d] of Object.entries(b.hits).sort((x, y) => y[1] - x[1])) { const n = Math.max(300, Math.round((d / total) * pool)); reward(ctx, n, j); if (rows.length < 5) rows.push([`${digits(j)} (${Math.round((d / total) * 100)}%)`, gem(n)]) }
      const mvp = Object.entries(b.hits).sort((x, y) => y[1] - x[1])[0][0]
      add(profile(ctx.db, mvp), 'berlian'); delete ctx.db.bosses[ctx.from]; ctx.save()
      await ctx.reply(box(ctx, `${b.nama} Tumbang!`, [['Pukulan terakhir', `${idr(dmg)} dmg`], ...rows, ['MVP', `${digits(mvp)} dapat berlian`]]))
    }
  },
  {
    name: 'kekuatan', aliases: ['cp'], desc: 'Angka kekuatan karakter',
    async run(ctx) { const S = stats(profile(ctx.db, ctx.sender)); await ctx.reply(box(ctx, 'Kekuatan', [['Total', S.power], ['Serangan', S.atk], ['Pertahanan', S.def], ['HP maks', S.maxhp]])) }
  },
  {
    name: 'peringkatrpg', aliases: ['toprpg', 'lbrpg'], desc: 'Peringkat kekuatan karakter',
    async run(ctx) {
      const rows = Object.entries(ctx.db.users).filter(([, u]) => (u.xp || 0) > 0).map(([j, u]) => [u.name || digits(j), stats(u)]).sort((a, b) => b[1].power - a[1].power).slice(0, 10)
      await ctx.reply(rows.length ? box(ctx, 'Peringkat Kekuatan', rows.map(([n, s], i) => [`${i + 1}. ${clip(n, 16)}`, `${s.power} (Lv ${s.lv})`])) : ctx.f('♛ Belum ada data.'))
    }
  },
  {
    name: 'skill', aliases: ['keterampilan', 'skillku'], desc: 'Level keterampilan dari kegiatan',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), names = ['kerja', 'mancing', 'tebang', 'tambang', 'berburu', 'petik']
      await ctx.reply(box(ctx, 'Keterampilan', [...names.map((k) => [k, `Lv ${skillLv(u, k)} (${u.skill?.[k] || 0}x) · bonus +${skillLv(u, k) * 3}%`]), ['Info', 'naik tiap kamu melakukan kegiatannya']]))
    }
  }
]
