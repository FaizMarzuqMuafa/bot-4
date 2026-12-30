// Lucius MD - zammsdev | Menu RPG: ladang, ternak, dapur, peliharaan
import { box, usage, rand, pick, idr, profile } from '../../lib/inti/kit.js'
import { cooldown, dur, reward } from '../../lib/game/gamestate.js'
import { CROPS, ANIMALS, COOK, FOODS, POTIONS, PETS, inv, add, has, take, stats, hp, pet } from '../../lib/game/rpgdata.js'

const gem = (n) => `Rp${idr(n)}`
const need = (u, rec) => Object.entries(rec).filter(([i, n]) => !has(u, i, n)).map(([i, n]) => `${i} ${inv(u)[i] || 0}/${n}`)
const recipe = (rec) => Object.entries(rec).map(([a, n]) => `${a}×${n}`).join(' + ')
const maxPlots = (u) => 3 + (u.lahanExtra || 0)

export default [
  {
    name: 'bibit', aliases: ['daftarbibit', 'tanaman'], desc: 'Daftar tanaman, waktu tumbuh, dan harga bibit',
    async run(ctx) { await ctx.reply(box(ctx, 'Bibit', [...Object.entries(CROPS).map(([k, c]) => [`${k} · ${gem(c.bibit)}`, `${c.menit} menit → ${c.item} ×${c.qty[0]}–${c.qty[1]}`]), ['Tanam', `${ctx.prefix}tanam <nama> [jumlah petak]`]])) }
  },
  {
    name: 'tanam', aliases: ['plant', 'menanam'], desc: 'Tanam bibit di ladang: tanam jagung 2',
    async run(ctx) {
      const k = (ctx.args[0] || '').toLowerCase(), c = CROPS[k], n = Math.min(Math.max(Math.floor(Number(ctx.args[1]) || 1), 1), 8)
      if (!c) return usage(ctx, 'tanam', 'tanam jagung 2  (lihat .bibit)')
      const u = profile(ctx.db, ctx.sender), f = (u.ladang ||= [])
      const bebas = maxPlots(u) - f.length
      if (bebas <= 0) return ctx.fail(`♛ Petak penuh (${maxPlots(u)}). Panen dulu atau .luaslahan`)
      const jml = Math.min(n, bebas), biaya = jml * c.bibit
      if ((u.money || 0) < biaya) return ctx.fail(`♛ Saldo kurang. Butuh ${gem(biaya)}.`)
      u.money -= biaya
      for (let i = 0; i < jml; i++) f.push({ crop: k, ready: Date.now() + c.menit * 60_000 })
      ctx.save()
      await ctx.reply(box(ctx, 'Menanam', [['Tanaman', `${k} ×${jml}`], ['Biaya', gem(biaya)], ['Siap panen', `${c.menit} menit lagi`]]))
    }
  },
  {
    name: 'ladang', aliases: ['kebun', 'lahan'], desc: 'Lihat petak ladangmu',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), f = u.ladang || []
      const rows = f.map((p, i) => { const s = Math.ceil((p.ready - Date.now()) / 1000); return [`Petak ${i + 1} · ${p.crop}`, s <= 0 ? 'SIAP PANEN ✅' : `${dur(s)} lagi`] })
      await ctx.reply(box(ctx, `Ladang (${f.length}/${maxPlots(u)})`, rows.length ? [...rows, ['Panen', `${ctx.prefix}panen`]] : [['Kosong', `${ctx.prefix}tanam jagung`]]))
    }
  },
  {
    name: 'panen', aliases: ['harvest', 'memanen'], desc: 'Panen semua tanaman yang sudah siap',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), f = u.ladang || []
      const siap = f.filter((p) => p.ready <= Date.now())
      if (!siap.length) return ctx.fail(f.length ? '♛ Belum ada yang siap panen.' : '♛ Ladang kosong. .tanam dulu.')
      const got = {}
      for (const p of siap) { const c = CROPS[p.crop], n = rand(...c.qty); add(u, c.item, n); got[c.item] = (got[c.item] || 0) + n }
      u.ladang = f.filter((p) => p.ready > Date.now()); u.xp = (u.xp || 0) + siap.length * 5; ctx.save()
      await ctx.reply(box(ctx, 'Panen', [['Petak', siap.length], ...Object.entries(got).map(([k, n]) => [k, `×${n}`]), ['Jual', `${ctx.prefix}jual semua`]]))
    }
  },
  {
    name: 'luaslahan', aliases: ['tambahpetak', 'upgradelahan'], desc: 'Tambah satu petak ladang (maks 10)',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), harga = 2000 * (1 + (u.lahanExtra || 0))
      if (maxPlots(u) >= 10) return ctx.fail('♛ Petak sudah maksimal (10).')
      if ((u.money || 0) < harga) return ctx.fail(`♛ Butuh ${gem(harga)} untuk petak berikutnya.`)
      u.money -= harga; u.lahanExtra = (u.lahanExtra || 0) + 1; ctx.save()
      await ctx.reply(box(ctx, 'Lahan Diperluas', [['Biaya', gem(harga)], ['Total petak', maxPlots(u)]]))
    }
  },
  {
    name: 'beliternak', aliases: ['belihewan', 'buyanimal'], desc: 'Beli hewan ternak: beliternak ayam 2',
    async run(ctx) {
      const k = (ctx.args[0] || '').toLowerCase(), a = ANIMALS[k], n = Math.min(Math.max(Math.floor(Number(ctx.args[1]) || 1), 1), 10)
      if (!a) return ctx.reply(box(ctx, 'Pasar Hewan', [...Object.entries(ANIMALS).map(([x, v]) => [`${x} · ${gem(v.harga)}`, `1 ${v.item} tiap ${v.jam} jam`]), ['Beli', `${ctx.prefix}beliternak ayam 2`]]))
      const u = profile(ctx.db, ctx.sender), t = (u.ternak ||= {})
      if ((t[k]?.n || 0) + n > 10) return ctx.fail('♛ Maksimal 10 ekor per jenis.')
      if ((u.money || 0) < a.harga * n) return ctx.fail(`♛ Butuh ${gem(a.harga * n)}.`)
      u.money -= a.harga * n
      if (!t[k]) t[k] = { n: 0, at: Date.now() }
      else { const out = Math.floor(((Date.now() - t[k].at) / 3600_000 / a.jam)) * t[k].n; if (out) add(u, a.item, Math.min(out, 100)); t[k].at = Date.now() }
      t[k].n += n; ctx.save()
      await ctx.reply(box(ctx, 'Membeli Ternak', [['Hewan', `${k} ×${n}`], ['Biaya', gem(a.harga * n)], ['Total', `${t[k].n} ekor`]]))
    }
  },
  {
    name: 'kandang', aliases: ['ternakku', 'peternakan'], desc: 'Lihat ternak & hasil yang siap diambil',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), t = u.ternak || {}
      const rows = Object.entries(t).map(([k, v]) => { const a = ANIMALS[k], siap = Math.min(Math.floor((Date.now() - v.at) / 3600_000 / a.jam), 24) * v.n; return [`${k} ×${v.n}`, `${siap} ${a.item} siap`] })
      await ctx.reply(rows.length ? box(ctx, 'Kandang', [...rows, ['Ambil', `${ctx.prefix}ambilternak`]]) : box(ctx, 'Kandang', [['Kosong', `${ctx.prefix}beliternak ayam`]]))
    }
  },
  {
    name: 'ambilternak', aliases: ['panenternak', 'ambilhasil'], desc: 'Ambil hasil ternak (telur, susu, wol)',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), t = u.ternak || {}, got = {}
      for (const [k, v] of Object.entries(t)) { const a = ANIMALS[k], per = Math.floor((Date.now() - v.at) / 3600_000 / a.jam); if (per > 0) { const n = Math.min(per, 24) * v.n; add(u, a.item, n); got[a.item] = (got[a.item] || 0) + n; v.at += per * a.jam * 3600_000 } }
      if (!Object.keys(got).length) return ctx.fail('♛ Belum ada hasil ternak yang siap.')
      ctx.save()
      await ctx.reply(box(ctx, 'Hasil Ternak', Object.entries(got).map(([k, n]) => [k, `×${n}`])))
    }
  },
  {
    name: 'resep', aliases: ['resepmasak', 'menumasak'], desc: 'Daftar resep masakan & ramuan',
    async run(ctx) { await ctx.reply(box(ctx, 'Resep', [...Object.entries(COOK).map(([k, r]) => [`${k} (+${FOODS[k].heal} HP)`, recipe(r)]), ...Object.entries(POTIONS).map(([k, r]) => [k, recipe(r)]), ['Masak', `${ctx.prefix}masak <nama>`], ['Ramuan', `${ctx.prefix}racik ramuan`]])) }
  },
  {
    name: 'masak', aliases: ['cook', 'memasak'], desc: 'Masak makanan dari bahan: masak nasi goreng',
    async run(ctx) {
      const k = ctx.args.join(' ').toLowerCase(), rec = COOK[k]
      if (!rec) return usage(ctx, 'masak', 'masak ikan bakar  (lihat .resep)')
      const u = profile(ctx.db, ctx.sender), kurang = need(u, rec)
      if (kurang.length) return ctx.fail(`♛ Bahan kurang: ${kurang.join(', ')}`)
      for (const [i, n] of Object.entries(rec)) take(u, i, n)
      add(u, k); u.xp = (u.xp || 0) + 8; ctx.save()
      await ctx.reply(box(ctx, 'Selesai Memasak', [['Jadi', k], ['Pulihkan', `${FOODS[k].heal} HP`], ['Makan', `${ctx.prefix}makan ${k}`]]))
    }
  },
  {
    name: 'racik', aliases: ['ramu', 'buatramuan'], desc: 'Racik ramuan dari bahan: racik ramuan | racik ramuanbesar',
    async run(ctx) {
      const k = (ctx.args[0] || '').toLowerCase(), rec = POTIONS[k]
      if (!rec) return usage(ctx, 'racik', 'racik ramuan  |  racik ramuanbesar')
      const u = profile(ctx.db, ctx.sender), kurang = need(u, rec)
      if (kurang.length) return ctx.fail(`♛ Bahan kurang: ${kurang.join(', ')}`)
      for (const [i, n] of Object.entries(rec)) take(u, i, n)
      add(u, k); ctx.save()
      await ctx.reply(box(ctx, 'Meracik', [['Jadi', k], ['Pakai', k === 'ramuan' ? `${ctx.prefix}heal` : `${ctx.prefix}heal besar`]]))
    }
  },
  {
    name: 'makan', aliases: ['eat', 'santap'], desc: 'Makan masakan untuk memulihkan HP: makan sup daging',
    async run(ctx) {
      const k = ctx.args.join(' ').toLowerCase()
      const u = profile(ctx.db, ctx.sender), S = stats(u)
      if (!FOODS[k]) return usage(ctx, 'makan', 'makan nasi goreng')
      if (!has(u, k)) return ctx.fail(`♛ Kamu tidak punya ${k}. Masak dulu: .masak ${k}`)
      if (hp(u) >= S.maxhp) return ctx.fail('♛ HP sudah penuh.')
      take(u, k); u.hp = Math.min(S.maxhp, hp(u) + FOODS[k].heal); ctx.save()
      await ctx.reply(box(ctx, 'Makan', [['Makanan', k], ['HP', `${u.hp}/${S.maxhp}`]]))
    }
  },
  {
    name: 'adopsihewan', aliases: ['adopsipet', 'belipet'], desc: 'Adopsi pendamping bertarung: adopsihewan kucing',
    async run(ctx) {
      const k = ctx.args.join(' ').toLowerCase(), p = PETS[k]
      const u = profile(ctx.db, ctx.sender)
      if (!p) return ctx.reply(box(ctx, 'Pusat Adopsi', [...Object.entries(PETS).map(([n, v]) => [`${v.emoji} ${n} · ${gem(v.harga)}`, `+${v.atk} serangan`]), ['Adopsi', `${ctx.prefix}adopsihewan kucing`]]))
      if (u.pet) return ctx.fail('♛ Kamu sudah punya pendamping. .lepaspet dulu.')
      if ((u.money || 0) < p.harga) return ctx.fail(`♛ Butuh ${gem(p.harga)}.`)
      u.money -= p.harga; u.pet = { jenis: k, nama: k, xp: 0 }; ctx.save()
      await ctx.reply(box(ctx, 'Adopsi Berhasil', [['Pendamping', `${p.emoji} ${k}`], ['Bonus', `+${p.atk} serangan`], ['Beri nama', `${ctx.prefix}namapet <nama>`]]))
    }
  },
  {
    name: 'peliharaan', aliases: ['petku', 'pendamping'], desc: 'Status pendamping bertarungmu',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), p = pet(u)
      if (!p) return ctx.fail('♛ Belum punya pendamping. Lihat .adopsihewan')
      await ctx.reply(box(ctx, `${PETS[p.jenis].emoji} ${p.nama}`, [['Jenis', p.jenis], ['Level', p.lv], ['XP', p.xp], ['Bonus serangan', `+${p.atk}`], ['Beri makan', `${ctx.prefix}makanpet daging`]]))
    }
  },
  {
    name: 'makanpet', aliases: ['beripakan', 'feedpet'], desc: 'Beri makan pendamping: makanpet daging|ikan|apel',
    async run(ctx) {
      const k = (ctx.args[0] || '').toLowerCase(), xp = { daging: 12, ikan: 8, apel: 4, telur: 5, 'ikan besar': 20 }[k]
      const u = profile(ctx.db, ctx.sender)
      if (!u.pet) return ctx.fail('♛ Belum punya pendamping.')
      if (!xp) return usage(ctx, 'makanpet', 'makanpet daging  (daging, ikan, ikan besar, apel, telur)')
      if (!has(u, k)) return ctx.fail(`♛ Tidak punya ${k}.`)
      take(u, k); u.pet.xp += xp; ctx.save()
      await ctx.reply(box(ctx, 'Diberi Makan', [['Makanan', k], ['XP pendamping', `+${xp}`], ['Level', pet(u).lv]]))
    }
  },
  {
    name: 'namapet', aliases: ['namahewan'], desc: 'Beri nama pendamping: namapet Mochi',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender); const n = ctx.text.replace(/[*_~`@]/g, '').trim().slice(0, 16)
      if (!u.pet) return ctx.fail('♛ Belum punya pendamping.')
      if (n.length < 2) return usage(ctx, 'namapet', 'namapet Mochi')
      u.pet.nama = n; ctx.save(); await ctx.reply(box(ctx, 'Nama Pendamping', [['Nama', n]]))
    }
  },
  {
    name: 'lepaspet', aliases: ['lepashewan'], desc: 'Lepas pendamping (tidak bisa dikembalikan): lepaspet ya',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender)
      if (!u.pet) return ctx.fail('♛ Belum punya pendamping.')
      if ((ctx.args[0] || '').toLowerCase() !== 'ya') return ctx.fail(`♛ Yakin? Ketik ${ctx.prefix}lepaspet ya`)
      delete u.pet; ctx.save(); await ctx.reply(box(ctx, 'Pendamping Dilepas', []))
    }
  }
]
