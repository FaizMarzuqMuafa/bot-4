// Lucius MD - zammsdev | Menu RPG: kegiatan harian, toko, tas, bank, petualangan
import { box, usage, rand, pick, idr, profile, targetOf } from '../../lib/inti/kit.js'
import { cooldown, dur, reward } from '../../lib/game/gamestate.js'
import { digits } from '../../lib/inti/utils.js'
import { ITEMS, SELL_PRICE, FOODS, SHOP, inv, add, has, take, toolMult, skillLv, stats, hp, fight, ZONES, pet, lvl } from '../../lib/game/rpgdata.js'

const gem = (n) => `Rp${idr(n)}`

// kegiatan: nama, cooldown (detik), [min, maks], alat, drop [[item, peluang]], kalimat, alias, keterampilan
const KEGIATAN = [
  ['kerja', 3600, [300, 900], null, [], ['Kamu lembur jadi kurir', 'Kamu jadi kasir minimarket', 'Kamu jadi barista sehari', 'Kamu membantu proyek renovasi', 'Kamu jadi admin toko online'], ['bekerja', 'jobs'], 'kerja'],
  ['mancing', 600, [100, 400], 'pancing', [['ikan', 0.55], ['ikan besar', 0.15], ['sepatu butut', 0.15]], ['Kamu melempar kail di danau', 'Kamu memancing di pelabuhan', 'Kamu memancing di tepi sungai'], ['memancing', 'fishing'], 'mancing'],
  ['tebangpohon', 900, [150, 500], 'kapak', [['kayu', 0.6], ['kayu jati', 0.15]], ['Kamu menebang pohon di hutan', 'Kamu membersihkan lahan', 'Kamu membelah kayu bakar'], ['menebang', 'nebang'], 'tebang'],
  ['tambang', 1200, [200, 700], 'beliung', [['batu', 0.5], ['besi', 0.3], ['emas', 0.1], ['berlian', 0.02]], ['Kamu masuk ke terowongan tambang', 'Kamu menggali di lereng gunung', 'Kamu menyusuri gua bawah tanah'], ['menambang', 'mining'], 'tambang'],
  ['berburu', 1500, [250, 800], 'pedang', [['daging', 0.5], ['kulit', 0.25], ['tanduk', 0.1]], ['Kamu berburu rusa di hutan', 'Kamu mengejar babi hutan', 'Kamu menjebak kelinci liar'], ['hunt'], 'berburu'],
  ['petik', 400, [80, 250], null, [['apel', 0.6], ['jamur', 0.3]], ['Kamu memetik buah di kebun', 'Kamu mencari jamur setelah hujan'], ['memetik', 'berkebun'], 'petik'],
  ['ngamen', 300, [40, 200], null, [], ['Kamu ngamen di lampu merah', 'Kamu bernyanyi di alun-alun', 'Kamu main gitar di taman'], ['mengamen'], 'kerja'],
  ['mulung', 450, [60, 220], null, [['besi', 0.2]], ['Kamu memungut barang bekas', 'Kamu mengumpulkan botol plastik'], ['memulung'], 'kerja'],
  ['ojek', 700, [120, 400], null, [], ['Kamu mengantar penumpang ke stasiun', 'Kamu mengantar paket ke kantor', 'Kamu mengantar makanan pesanan'], ['ojol', 'ngojek'], 'kerja'],
  ['dagang', 1800, [250, 900], null, [], ['Kamu berjualan gorengan di depan sekolah', 'Kamu jualan es teh di pasar', 'Kamu membuka lapak di car free day'], ['jualan', 'berdagang'], 'kerja'],
  ['harta', 7200, [800, 2500], null, [['harta karun', 0.3]], ['Kamu menemukan peta tua di loteng', 'Kamu menggali di bawah pohon besar'], ['carikarun', 'treasure'], 'tambang'],
  ['menyelam', 1500, [400, 1200], null, [['mutiara', 0.25], ['ikan besar', 0.3], ['harta karun', 0.05]], ['Kamu menyelam di teluk jernih', 'Kamu menyelam di dekat karang', 'Kamu menjelajah bangkai kapal tua'], ['diving', 'selam'], 'mancing'],
  ['madu', 1000, [150, 450], null, [['madu', 0.7]], ['Kamu mengambil madu dari sarang lebah', 'Kamu merawat lebah di hutan'], ['panenmadu', 'lebah'], 'petik'],
  ['kurir', 900, [200, 650], null, [], ['Kamu mengantar paket antarkota', 'Kamu mengantar dokumen penting', 'Kamu mengantar pesanan kilat'], ['antarpaket'], 'kerja'],
  ['penjaga', 2400, [500, 1300], 'pedang', [['kulit', 0.2]], ['Kamu berjaga di gerbang kota semalaman', 'Kamu meronda di pasar malam'], ['ronda', 'jagamalam'], 'berburu']
]
const actCmds = KEGIATAN.map(([name, cd, [lo, hi], tool, drops, texts, aliases, skill]) => ({
  name, aliases, desc: `Kegiatan: ${texts[0].toLowerCase()} (cooldown ${dur(cd)})`,
  async run(ctx) {
    const left = cooldown(ctx, name, cd)
    if (left) return ctx.fail(`♛ Tunggu ${dur(left)} lagi untuk ${name}.`)
    const u = profile(ctx.db, ctx.sender), S = stats(u)
    const mult = tool ? toolMult(u, tool) : 1
    const sk = skillLv(u, skill)
    let gain = Math.round(rand(lo, hi) * mult * S.gold * (1 + sk * 0.03))
    const dapat = []
    for (const [it, p] of drops) if (Math.random() < p * (mult > 1 ? 1.3 : 1) * (1 + sk * 0.02)) { const n = it === 'sepatu butut' ? 1 : rand(1, ['ikan', 'kayu', 'batu', 'madu', 'apel'].includes(it) ? 3 : 2); add(u, it, n); dapat.push(`${it} ×${n}`) }
    ;(u.skill ||= {})[skill] = (u.skill[skill] || 0) + 1
    reward(ctx, gain)
    await ctx.reply(box(ctx, name, [['Cerita', pick(texts)], ['Upah', gem(gain)], dapat.length && ['Dapat', dapat.join(', ')], sk > 0 && ['Keterampilan', `${skill} Lv ${sk}`], tool && mult === 1 && ['Tips', `beli ${tool} di .toko biar hasil lebih banyak`]]))
  }
}))

export default [
  ...actCmds,
  {
    name: 'toko', aliases: ['shop', 'warung'], desc: 'Toko perlengkapan dasar',
    async run(ctx) { await ctx.reply(box(ctx, 'Toko Lucius', [...Object.entries(SHOP).map(([k, v]) => [`${k} · ${gem(v.harga)}`, v.desc]), ['Beli', `${ctx.prefix}beli <barang> [jumlah]`], ['Peralatan lebih bagus', `${ctx.prefix}bengkel`]])) }
  },
  {
    name: 'beli', aliases: ['buy'], desc: 'Beli barang dari toko',
    async run(ctx) {
      const it = (ctx.args[0] || '').toLowerCase(), n = Math.min(Math.max(Math.floor(Number(ctx.args[1]) || 1), 1), 99)
      const s = SHOP[it]
      if (!s) return usage(ctx, 'beli', 'beli pancing  |  beli ramuan 3')
      const u = profile(ctx.db, ctx.sender)
      if (!s.consum && has(u, it)) return ctx.fail('♛ Kamu sudah punya barang itu.')
      const total = s.harga * (s.consum ? n : 1)
      if ((u.money || 0) < total) return ctx.fail(`♛ Saldo kurang. Butuh ${gem(total)}, punya ${gem(u.money || 0)}.`)
      u.money -= total; add(u, it, s.consum ? n : 1); ctx.save()
      await ctx.reply(box(ctx, 'Pembelian', [['Barang', `${it}${s.consum ? ` ×${n}` : ''}`], ['Harga', gem(total)], ['Sisa saldo', gem(u.money)]]))
    }
  },
  {
    name: 'tas', aliases: ['inventory', 'inv', 'inventaris'], desc: 'Isi tas kamu',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender)
      const rows = Object.entries(inv(u)).filter(([, n]) => n > 0).map(([k, n]) => [k, `×${n}${SELL_PRICE[k] ? ` (${gem(SELL_PRICE[k])}/buah)` : ''}`])
      await ctx.reply(rows.length ? box(ctx, 'Tas', [...rows, ['Jual', `${ctx.prefix}jual <barang|semua> [jumlah]`]]) : ctx.f('♛ Tas kosong. Coba .mancing atau .tambang'))
    }
  },
  {
    name: 'jual', aliases: ['sell'], desc: 'Jual barang: jual ikan 3 | jual semua (bahan mentah)',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), what = (ctx.args[0] || '').toLowerCase()
      if (!what) return usage(ctx, 'jual', 'jual ikan 3  |  jual semua')
      let total = 0
      const sold = []
      const last = ctx.args.at(-1), hasQty = ctx.args.length > 1 && /^\d+$/.test(last)
      const keys = what === 'semua' ? Object.keys(ITEMS) : [ctx.args.slice(0, hasQty ? -1 : undefined).join(' ').toLowerCase()]
      const qty = what !== 'semua' && hasQty ? +last : Infinity
      for (const k of keys) { if (!SELL_PRICE[k]) continue; const n = Math.min(inv(u)[k] || 0, qty); if (n > 0) { take(u, k, n); total += n * SELL_PRICE[k]; sold.push(`${k} ×${n}`) } }
      if (!sold.length) return ctx.fail('♛ Tidak ada barang yang bisa dijual.')
      reward(ctx, total)
      await ctx.reply(box(ctx, 'Terjual', [['Barang', sold.join(', ')], ['Dapat', gem(total)], ['Saldo', gem(u.money)]]))
    }
  },
  {
    name: 'bank', aliases: ['tabungan', 'nabung'], desc: 'Tabungan aman: bank <setor|tarik> <jumlah|semua>',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender)
      const [act, v] = ctx.args.map((x) => x.toLowerCase())
      u.bank ||= 0
      if (!act) return ctx.reply(box(ctx, 'Bank Lucius', [['Dompet', gem(u.money || 0)], ['Tabungan', gem(u.bank)], ['Info', 'tabungan aman dari .rampok']]))
      const n = v === 'semua' ? (act === 'setor' ? u.money || 0 : u.bank) : Math.floor(Number(v))
      if (!['setor', 'tarik'].includes(act) || !(n > 0)) return usage(ctx, 'bank', 'bank setor 5000  |  bank tarik semua')
      if (act === 'setor') { if (n > (u.money || 0)) return ctx.fail('♛ Saldo dompet kurang.'); u.money -= n; u.bank += n } else { if (n > u.bank) return ctx.fail('♛ Tabungan kurang.'); u.bank -= n; u.money = (u.money || 0) + n }
      ctx.save()
      await ctx.reply(box(ctx, act === 'setor' ? 'Setor' : 'Tarik', [['Jumlah', gem(n)], ['Dompet', gem(u.money)], ['Tabungan', gem(u.bank)]]))
    }
  },
  {
    name: 'rampok', aliases: ['rob', 'curi'], desc: 'Coba rampok dompet orang (berisiko, cooldown 1 jam)',
    async run(ctx) {
      const t = targetOf(ctx)
      if (!t) return usage(ctx, 'rampok', 'rampok @user')
      const key = Object.keys(ctx.db.users).find((k) => digits(k) === digits(t))
      if (!key || ctx.db.users[key] === ctx.db.users[ctx.sender]) return ctx.fail('♛ Target tidak valid.')
      const left = cooldown(ctx, 'rampok', 3600)
      if (left) return ctx.fail(`♛ Polisi masih mengawasimu. Tunggu ${dur(left)}.`)
      const me = profile(ctx.db, ctx.sender), you = ctx.db.users[key]
      if ((you.money || 0) < 500) return ctx.fail('♛ Target terlalu miskin untuk dirampok.')
      const chance = 0.45 + (me.kelas === 'pencuri' ? 0.15 : 0)
      if (Math.random() < chance) { const n = Math.floor((you.money || 0) * (rand(8, 20) / 100)); you.money -= n; me.money = (me.money || 0) + n; ctx.save(); return ctx.reply(box(ctx, 'Rampok Berhasil', [['Dapat', gem(n)], ['Saldo', gem(me.money)]])) }
      const denda = Math.min(me.money || 0, rand(200, 800)); me.money = (me.money || 0) - denda; ctx.save()
      await ctx.reply(box(ctx, 'Tertangkap!', [['Denda', gem(denda)], ['Saldo', gem(me.money)]]))
    }
  },
  {
    name: 'judi', aliases: ['gamble', 'taruhan'], desc: 'Tebak warna: judi <taruhan> <merah|hitam>',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), bet = Math.floor(Number(ctx.args[0])), pil = (ctx.args[1] || '').toLowerCase()
      if (!(bet > 0) || !['merah', 'hitam'].includes(pil)) return usage(ctx, 'judi', 'judi 1000 merah')
      if (bet > (u.money || 0)) return ctx.fail(`♛ Saldo kurang. Saldo · ${gem(u.money || 0)}`)
      const hasil = Math.random() < 0.48 ? 'merah' : 'hitam'
      const menang = hasil === pil
      u.money += menang ? bet : -bet; ctx.save()
      await ctx.reply(box(ctx, menang ? 'Menang!' : 'Kalah', [['Kartu', hasil === 'merah' ? '🔴 merah' : '⚫ hitam'], [menang ? 'Untung' : 'Rugi', gem(bet)], ['Saldo', gem(u.money)]]))
    }
  },
  {
    name: 'petualang', aliases: ['hp', 'profilrpg'], desc: 'HP, serangan, pertahanan, dan perlengkapan',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), S = stats(u), h = hp(u)
      const bar = '▰'.repeat(Math.round((h / S.maxhp) * 10)) + '▱'.repeat(10 - Math.round((h / S.maxhp) * 10))
      await ctx.reply(box(ctx, 'Status Petualang', [['HP', `${h}/${S.maxhp} ${bar}`], ['Level', S.lv], ['Serangan', S.atk], ['Pertahanan', S.def], ['Kekuatan', S.power], ['Ramuan', inv(u).ramuan || 0]]))
    }
  },
  {
    name: 'heal', aliases: ['sembuh', 'minumramuan'], desc: 'Pakai ramuan (+50 HP) atau ramuanbesar (penuh)',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), S = stats(u), big = (ctx.args[0] || '').toLowerCase() === 'besar'
      const k = big ? 'ramuanbesar' : 'ramuan'
      if (!has(u, k)) return ctx.fail(`♛ Tidak punya ${k}. ${big ? 'Racik dulu: .racik ramuanbesar' : 'Beli di .toko'}`)
      if (hp(u) >= S.maxhp) return ctx.fail('♛ HP sudah penuh.')
      take(u, k); u.hp = big ? S.maxhp : Math.min(S.maxhp, hp(u) + 50); ctx.save()
      await ctx.reply(box(ctx, 'Pulih', [['HP', `${u.hp}/${S.maxhp}`], ['Sisa', inv(u)[k] || 0]]))
    }
  },
  {
    name: 'petualangan', aliases: ['adventure', 'jelajah'], desc: 'Jelajah zona sesuai levelmu (cooldown 20 menit)',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), L = lvl(u)
      const zona = Object.entries(ZONES).filter(([, z]) => z.lv <= L).sort((a, b) => b[1].lv - a[1].lv)[0]
      if (hp(u) < 20) return ctx.fail('♛ HP terlalu rendah. Pulihkan dengan .heal, .makan, atau .meditasi')
      const left = cooldown(ctx, 'petualangan', 1200)
      if (left) return ctx.fail(`♛ Istirahat dulu ${dur(left)}.`)
      const [nama, mon] = [zona[0], pick(zona[1].mon)]
      const r = fight(u, mon)
      u.hp = r.hpLeft
      if (r.win) { const n = Math.round(rand(...mon[3]) * stats(u).gold); if (mon[4] && Math.random() < 0.5) add(u, mon[4]); reward(ctx, n); return ctx.reply(box(ctx, `Mengalahkan ${mon[0]}`, [['Zona', nama], ['Hadiah', gem(n)], mon[4] && ['Kemungkinan drop', mon[4]], ['HP', `${u.hp}/${stats(u).maxhp}`]])) }
      const denda = Math.min(u.money || 0, Math.round(mon[3][0] / 4)); u.money = (u.money || 0) - denda; ctx.save()
      await ctx.reply(box(ctx, `Kalah dari ${mon[0]}`, [['Zona', nama], ['Kehilangan', gem(denda)], ['HP', `${u.hp}/${stats(u).maxhp}`], ['Saran', 'tempa senjata di .bengkel atau naikkan level']]))
    }
  },
  {
    name: 'dungeon', aliases: ['ruangbawah'], desc: 'Dungeon 3 lantai (HP ≥ 50%, cooldown 1 jam)',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), S = stats(u)
      if (hp(u) < S.maxhp * 0.5) return ctx.fail('♛ HP minimal 50% untuk masuk dungeon.')
      const left = cooldown(ctx, 'dungeon', 3600)
      if (left) return ctx.fail(`♛ Pintu dungeon tertutup ${dur(left)} lagi.`)
      let lantai = 0, total = 0
      const log = []
      for (let i = 1; i <= 3; i++) {
        const mon = [`Penjaga Lantai ${i}`, 60 + i * 40 + S.lv * 10, 10 + i * 8 + S.lv * 2]
        const r = fight(u, mon); u.hp = r.hpLeft
        if (!r.win) { log.push(`Lantai ${i}: kalah`); break }
        lantai = i; const n = Math.round(rand(300, 700) * i * S.gold); total += n; log.push(`Lantai ${i}: menang (+${gem(n)})`)
      }
      if (lantai === 3) { const it = pick(['emas', 'berlian', 'tanduk', 'harta karun']); add(u, it); log.push(`Peti akhir: ${it}`) }
      if (total) reward(ctx, total); else ctx.save()
      await ctx.reply(box(ctx, lantai === 3 ? 'Dungeon Tuntas!' : 'Dungeon', [...log.map((l, i) => [`${i + 1}`, l]), ['Total', gem(total)], ['HP', `${u.hp}/${S.maxhp}`]]))
    }
  },
  {
    name: 'kekayaan', aliases: ['networth', 'aset'], desc: 'Total aset: dompet + tabungan + isi tas',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender)
      const tas = Object.entries(inv(u)).reduce((s, [k, n]) => s + (SELL_PRICE[k] || 0) * n, 0)
      await ctx.reply(box(ctx, 'Kekayaan', [['Dompet', gem(u.money || 0)], ['Tabungan', gem(u.bank || 0)], ['Isi tas', gem(tas)], ['Total', gem((u.money || 0) + (u.bank || 0) + tas)]]))
    }
  }
]
