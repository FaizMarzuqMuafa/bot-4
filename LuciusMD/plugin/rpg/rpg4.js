// Lucius MD - zammsdev | Menu RPG: misi, pasar pemain, guild, lahir kembali, peti harian
import { box, usage, rand, pick, idr, profile, targetOf, clip } from '../../lib/inti/kit.js'
import { cooldown, dur, reward } from '../../lib/game/gamestate.js'
import { digits } from '../../lib/inti/utils.js'
import { SELL_PRICE, ITEMS, inv, add, has, take, lvl, stats, rebirth } from '../../lib/game/rpgdata.js'

const gem = (n) => `Rp${idr(n)}`
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
const QUEST_POOL = ['ikan', 'kayu', 'batu', 'besi', 'daging', 'kulit', 'apel', 'jamur', 'telur', 'jagung', 'tomat', 'wortel', 'madu', 'padi']
const G = (db) => (db.guilds ||= {})
const keyOf = (n) => String(n).toLowerCase().trim()
const NONTRADE = /^(pedang|zirah|pancing|kapak|beliung)/

export default [
  {
    name: 'misi', aliases: ['quest', 'misiharian', 'quests'], desc: 'Misi harian: antar barang dapat hadiah ekstra',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender)
      if (u.misi?.tgl !== today()) u.misi = { tgl: today(), list: Array.from({ length: 3 }, () => { const item = pick(QUEST_POOL), qty = rand(2, 6); return { item, qty, hadiah: Math.round(qty * SELL_PRICE[item] * 1.6) + 100, done: false } }) }
      ctx.save()
      await ctx.reply(box(ctx, 'Misi Hari Ini', [...u.misi.list.map((m, i) => [`${i + 1}. ${m.done ? '✅' : '⬜'} ${m.item} ×${m.qty}`, m.done ? 'selesai' : `hadiah ${gem(m.hadiah)} (punya ${inv(u)[m.item] || 0})`]), ['Serahkan', `${ctx.prefix}kerjakanmisi <no>`]]))
    }
  },
  {
    name: 'kerjakanmisi', aliases: ['selesaikanmisi', 'serahkan'], desc: 'Serahkan barang untuk misi: kerjakanmisi 1',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), i = Number(ctx.args[0]) - 1
      if (u.misi?.tgl !== today()) return ctx.fail(`♛ Lihat misi dulu: ${ctx.prefix}misi`)
      const m = u.misi.list[i]
      if (!m) return usage(ctx, 'kerjakanmisi', 'kerjakanmisi 1')
      if (m.done) return ctx.fail('♛ Misi itu sudah selesai.')
      if (!has(u, m.item, m.qty)) return ctx.fail(`♛ Butuh ${m.item} ×${m.qty}, kamu punya ${inv(u)[m.item] || 0}.`)
      take(u, m.item, m.qty); m.done = true; reward(ctx, m.hadiah)
      const semua = u.misi.list.every((x) => x.done)
      if (semua) { reward(ctx, 1000); add(u, 'harta karun') }
      await ctx.reply(box(ctx, 'Misi Selesai', [['Hadiah', gem(m.hadiah)], semua && ['Bonus semua misi', `${gem(1000)} + harta karun`]]))
    }
  },
  {
    name: 'hadiahrpg', aliases: ['petiharian', 'chest'], desc: 'Peti hadiah RPG harian',
    async run(ctx) {
      const left = cooldown(ctx, 'petiharian', 86400); if (left) return ctx.fail(`♛ Peti baru terbuka ${dur(left)} lagi.`)
      const u = profile(ctx.db, ctx.sender), n = rand(500, 1500) * (1 + 0.1 * rebirth(u)), drops = []
      for (let i = 0; i < 3; i++) { const it = pick(Object.keys(ITEMS).filter((k) => ITEMS[k] <= 700)); add(u, it); drops.push(it) }
      reward(ctx, Math.round(n))
      await ctx.reply(box(ctx, 'Peti Harian', [['Uang', gem(Math.round(n))], ['Isi', drops.join(', ')]]))
    }
  },
  {
    name: 'lahirkembali', aliases: ['rebirth', 'prestise'], desc: 'Mulai ulang dari awal dengan bonus permanen (Lv 10+): lahirkembali ya',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender)
      if (lvl(u) < 10) return ctx.fail(`♛ Butuh level 10. Levelmu ${lvl(u)}.`)
      if ((ctx.args[0] || '').toLowerCase() !== 'ya') return ctx.reply(box(ctx, 'Lahir Kembali', [['Syarat', 'level 10+'], ['Reset', 'level, uang dompet, isi tas non-perlengkapan'], ['Tetap', 'tabungan, perlengkapan, pendamping, kelas'], ['Bonus', '+10% upah, +5% serangan & pertahanan per kali'], ['Konfirmasi', `${ctx.prefix}lahirkembali ya`]]))
      const keep = Object.fromEntries(Object.entries(inv(u)).filter(([k]) => NONTRADE.test(k)))
      u.rebirth = rebirth(u) + 1; u.xp = 0; u.money = 0; u.tas = keep; u.hp = undefined; u.ladang = []; u.skill = {}; ctx.save()
      await ctx.reply(box(ctx, 'Terlahir Kembali', [['Kali', u.rebirth], ['Bonus upah', `+${u.rebirth * 10}%`], ['Bonus stat', `+${u.rebirth * 5}%`]]))
    }
  },
  {
    name: 'pasar', aliases: ['market', 'marketplace'], desc: 'Lihat barang yang dijual pemain',
    async run(ctx) {
      const m = (ctx.db.market || []).slice(-15).reverse()
      await ctx.reply(m.length ? box(ctx, 'Pasar Pemain', [...m.map((x) => [`#${x.id} ${x.item} ×${x.qty}`, `${gem(x.price)}/buah · ${digits(x.seller)}`]), ['Beli', `${ctx.prefix}belipasar <id> [jumlah]`], ['Jual', `${ctx.prefix}jualpasar <barang> <jumlah> <harga>`]]) : ctx.f('♛ Pasar sepi. Jual duluan: .jualpasar ikan 5 120'))
    }
  },
  {
    name: 'jualpasar', aliases: ['listing', 'pasarjual'], desc: 'Pasang barang di pasar: jualpasar ikan 5 120 (harga per buah)',
    async run(ctx) {
      const a = ctx.args, price = Math.floor(Number(a.at(-1))), qty = Math.floor(Number(a.at(-2))), item = a.slice(0, -2).join(' ').toLowerCase()
      if (!item || !(qty > 0) || !(price > 0)) return usage(ctx, 'jualpasar', 'jualpasar ikan 5 120')
      if (NONTRADE.test(item)) return ctx.fail('♛ Perlengkapan tidak bisa dijual di pasar.')
      const u = profile(ctx.db, ctx.sender)
      if (!has(u, item, qty)) return ctx.fail(`♛ Kamu hanya punya ${inv(u)[item] || 0} ${item}.`)
      const mine = (ctx.db.market ||= []).filter((x) => x.seller === ctx.sender).length
      if (mine >= 8) return ctx.fail('♛ Maksimal 8 listing aktif.')
      take(u, item, qty); ctx.db.marketSeq = (ctx.db.marketSeq || 0) + 1
      ctx.db.market.push({ id: ctx.db.marketSeq, seller: ctx.sender, item, qty, price }); ctx.save()
      await ctx.reply(box(ctx, 'Terpasang', [['ID', `#${ctx.db.marketSeq}`], ['Barang', `${item} ×${qty}`], ['Harga', `${gem(price)}/buah`], ['Biaya admin', '5% saat terjual']]))
    }
  },
  {
    name: 'belipasar', aliases: ['bidpasar', 'beliplayer'], desc: 'Beli dari pasar: belipasar 3 [jumlah]',
    async run(ctx) {
      const id = Number(ctx.args[0]), m = (ctx.db.market || []).find((x) => x.id === id)
      if (!m) return usage(ctx, 'belipasar', 'belipasar 3 2')
      if (m.seller === ctx.sender) return ctx.fail('♛ Itu barangmu sendiri (.tarikpasar).')
      const n = Math.min(Math.max(Math.floor(Number(ctx.args[1]) || m.qty), 1), m.qty), total = n * m.price
      const u = profile(ctx.db, ctx.sender)
      if ((u.money || 0) < total) return ctx.fail(`♛ Saldo kurang. Butuh ${gem(total)}.`)
      u.money -= total; add(u, m.item, n); m.qty -= n
      const s = profile(ctx.db, m.seller); s.money = (s.money || 0) + Math.round(total * 0.95)
      if (m.qty <= 0) ctx.db.market = ctx.db.market.filter((x) => x.id !== id)
      ctx.save()
      await ctx.reply(box(ctx, 'Pembelian Pasar', [['Barang', `${m.item} ×${n}`], ['Bayar', gem(total)], ['Saldo', gem(u.money)]]))
    }
  },
  {
    name: 'tarikpasar', aliases: ['batalpasar', 'cabutlisting'], desc: 'Tarik kembali barang dari pasar: tarikpasar 3',
    async run(ctx) {
      const id = Number(ctx.args[0]), m = (ctx.db.market || []).find((x) => x.id === id && x.seller === ctx.sender)
      if (!m) return usage(ctx, 'tarikpasar', 'tarikpasar 3  (hanya listing milikmu)')
      add(profile(ctx.db, ctx.sender), m.item, m.qty); ctx.db.market = ctx.db.market.filter((x) => x.id !== id); ctx.save()
      await ctx.reply(box(ctx, 'Listing Ditarik', [['Kembali', `${m.item} ×${m.qty}`]]))
    }
  },
  {
    name: 'kirimitem', aliases: ['berikan', 'gift', 'kasihbarang'], desc: 'Kirim barang ke pemain: kirimitem @user ikan 3',
    async run(ctx) {
      const t = targetOf(ctx), rest = ctx.args.filter((a) => !a.startsWith('@') && !/^\d{8,}$/.test(a))
      const qty = /^\d+$/.test(rest.at(-1) || '') ? +rest.pop() : 1, item = rest.join(' ').toLowerCase()
      if (!t || !item) return usage(ctx, 'kirimitem', 'kirimitem @user ikan 3')
      if (NONTRADE.test(item)) return ctx.fail('♛ Perlengkapan tidak bisa dikirim.')
      const key = Object.keys(ctx.db.users).find((k) => digits(k) === digits(t))
      if (!key || ctx.db.users[key] === ctx.db.users[ctx.sender]) return ctx.fail('♛ Penerima tidak valid.')
      const u = profile(ctx.db, ctx.sender)
      if (!has(u, item, qty)) return ctx.fail(`♛ Kamu hanya punya ${inv(u)[item] || 0} ${item}.`)
      take(u, item, qty); add(ctx.db.users[key], item, qty); ctx.save()
      await ctx.reply(box(ctx, 'Terkirim', [['Barang', `${item} ×${qty}`], ['Ke', digits(key)]]))
    }
  },
  {
    name: 'lotre', aliases: ['lottery', 'undian'], desc: 'Beli tiket lotre Rp100 (cooldown 1 menit)',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender)
      if ((u.money || 0) < 100) return ctx.fail('♛ Tiket Rp100.')
      const left = cooldown(ctx, 'lotre', 60); if (left) return ctx.fail(`♛ Tunggu ${dur(left)}.`)
      u.money -= 100
      const r = Math.random(), win = r < 0.01 ? 50000 : r < 0.06 ? 2000 : r < 0.26 ? 300 : 0
      if (win) u.money += win; ctx.save()
      await ctx.reply(box(ctx, win >= 50000 ? 'JACKPOT!!' : win ? 'Menang' : 'Zonk', [['Tiket', `#${rand(100000, 999999)}`], ['Hadiah', win ? gem(win) : 'tidak ada'], ['Saldo', gem(u.money)]]))
    }
  },
  {
    name: 'guild', aliases: ['klan', 'serikat'], desc: 'Guild: buat <nama> | gabung <nama> | keluar | info | setor <jumlah> | anggota | bubar',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender), [a, ...r] = ctx.args, rest = r.join(' ').trim(), gs = G(ctx.db), mine = u.guild && gs[u.guild]
      if (a === 'buat') {
        if (u.guild) return ctx.fail('♛ Kamu sudah di guild.')
        if (rest.length < 3 || rest.length > 20) return usage(ctx, 'guild', 'guild buat Elang Hitam')
        if (gs[keyOf(rest)]) return ctx.fail('♛ Nama guild sudah dipakai.')
        if ((u.money || 0) < 5000) return ctx.fail('♛ Biaya mendirikan guild Rp5.000.')
        u.money -= 5000; gs[keyOf(rest)] = { name: rest, leader: ctx.sender, members: [ctx.sender], bank: 0, at: Date.now() }; u.guild = keyOf(rest); ctx.save()
        return ctx.reply(box(ctx, 'Guild Berdiri', [['Nama', rest], ['Ketua', 'kamu'], ['Undang', `${ctx.prefix}guild gabung ${rest}`]]))
      }
      if (a === 'gabung') {
        if (u.guild) return ctx.fail('♛ Kamu sudah di guild.')
        const g = gs[keyOf(rest)]; if (!g) return ctx.fail('♛ Guild tidak ditemukan.')
        if (g.members.length >= 20) return ctx.fail('♛ Guild penuh (20).')
        g.members.push(ctx.sender); u.guild = keyOf(rest); ctx.save()
        return ctx.reply(box(ctx, 'Bergabung', [['Guild', g.name], ['Anggota', g.members.length]]))
      }
      if (!mine && !['info', 'top'].includes(a)) return ctx.fail(`♛ Kamu belum punya guild. ${ctx.prefix}guild buat <nama> / gabung <nama>`)
      if (a === 'keluar') {
        if (mine.leader === ctx.sender && mine.members.length > 1) return ctx.fail('♛ Ketua tidak bisa keluar. Serahkan dulu / bubarkan.')
        mine.members = mine.members.filter((m) => m !== ctx.sender); if (!mine.members.length) delete gs[u.guild]; delete u.guild; ctx.save()
        return ctx.reply(box(ctx, 'Keluar Guild', []))
      }
      if (a === 'bubar') {
        if (mine.leader !== ctx.sender) return ctx.fail('♛ Hanya ketua.')
        for (const m of mine.members) if (ctx.db.users[m]) delete ctx.db.users[m].guild
        const bagi = Math.floor(mine.bank / mine.members.length); for (const m of mine.members) if (ctx.db.users[m]) ctx.db.users[m].money = (ctx.db.users[m].money || 0) + bagi
        delete gs[keyOf(mine.name)]; ctx.save(); return ctx.reply(box(ctx, 'Guild Dibubarkan', [['Kas dibagi', `${gem(bagi)}/orang`]]))
      }
      if (a === 'setor') {
        const n = Math.floor(Number(rest)); if (!(n > 0) || n > (u.money || 0)) return usage(ctx, 'guild', 'guild setor 1000')
        u.money -= n; mine.bank += n; ctx.save(); return ctx.reply(box(ctx, 'Setor ke Kas', [['Jumlah', gem(n)], ['Kas guild', gem(mine.bank)]]))
      }
      if (a === 'anggota') return ctx.reply(box(ctx, `Anggota ${mine.name}`, mine.members.map((m, i) => [`${i + 1}. ${clip(ctx.db.users[m]?.name || digits(m), 18)}${m === mine.leader ? ' 👑' : ''}`, `Lv ${lvl(ctx.db.users[m] || {})}`])))
      const g = a === 'info' && rest ? gs[keyOf(rest)] : mine
      if (!g) return ctx.fail('♛ Guild tidak ditemukan.')
      await ctx.reply(box(ctx, g.name, [['Ketua', clip(ctx.db.users[g.leader]?.name || digits(g.leader), 20)], ['Anggota', `${g.members.length}/20`], ['Kas', gem(g.bank)], ['Kekuatan total', g.members.reduce((s, m) => s + stats(ctx.db.users[m] || {}).power, 0)], ['Berdiri', new Date(g.at).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' })]]))
    }
  },
  {
    name: 'topguild', aliases: ['peringkatguild', 'guilds'], desc: 'Peringkat guild berdasarkan kekuatan',
    async run(ctx) {
      const rows = Object.values(G(ctx.db)).map((g) => [g, g.members.reduce((s, m) => s + stats(ctx.db.users[m] || {}).power, 0)]).sort((a, b) => b[1] - a[1]).slice(0, 10)
      await ctx.reply(rows.length ? box(ctx, 'Peringkat Guild', rows.map(([g, p], i) => [`${i + 1}. ${g.name}`, `${p} (${g.members.length} anggota)`])) : ctx.f('♛ Belum ada guild.'))
    }
  }
]
