// Lucius MD - zammsdev | Menu Game (tanpa API; soal & jawaban ada di file ini)
import { box, usage, rand, pick, idr, groupInfo, profile } from '../../lib/inti/kit.js'
import { active, TTL, norm, live, reward } from '../../lib/game/gamestate.js'


const KATA = [['komputer', 'alat hitung elektronik'], ['kucing', 'hewan berkumis suka mengeong'], ['sekolah', 'tempat belajar'], ['matahari', 'bintang di pusat tata surya'], ['pelangi', 'muncul setelah hujan'], ['jembatan', 'penghubung dua sisi sungai'], ['televisi', 'layar tontonan di ruang keluarga'], ['bandara', 'tempat pesawat mendarat'], ['perpustakaan', 'tempat banyak buku'], ['kulkas', 'pendingin makanan'], ['gitar', 'alat musik berdawai'], ['keyboard', 'papan ketik'], ['sepeda', 'kendaraan dua roda dikayuh'], ['rumahsakit', 'tempat orang sakit dirawat'], ['telepon', 'alat bicara jarak jauh'], ['gunung', 'tanah menjulang tinggi'], ['samudra', 'lautan luas'], ['payung', 'pelindung hujan'], ['kacamata', 'alat bantu penglihatan'], ['pesawat', 'terbang membawa penumpang'], ['laptop', 'komputer jinjing'], ['cokelat', 'manis dari biji kakao'], ['bulan', 'satelit alami bumi'], ['jendela', 'lubang cahaya di dinding'], ['dokter', 'orang yang mengobati']]
const BENDERA = [['🇮🇩', 'indonesia'], ['🇯🇵', 'jepang'], ['🇰🇷', 'korea selatan'], ['🇲🇾', 'malaysia'], ['🇸🇬', 'singapura'], ['🇹🇭', 'thailand'], ['🇻🇳', 'vietnam'], ['🇵🇭', 'filipina'], ['🇮🇳', 'india'], ['🇨🇳', 'tiongkok'], ['🇸🇦', 'arab saudi'], ['🇹🇷', 'turki'], ['🇪🇬', 'mesir'], ['🇿🇦', 'afrika selatan'], ['🇧🇷', 'brasil'], ['🇦🇷', 'argentina'], ['🇲🇽', 'meksiko'], ['🇺🇸', 'amerika serikat'], ['🇨🇦', 'kanada'], ['🇬🇧', 'inggris'], ['🇫🇷', 'prancis'], ['🇩🇪', 'jerman'], ['🇮🇹', 'italia'], ['🇪🇸', 'spanyol'], ['🇳🇱', 'belanda'], ['🇷🇺', 'rusia'], ['🇦🇺', 'australia'], ['🇳🇿', 'selandia baru'], ['🇨🇭', 'swiss'], ['🇸🇪', 'swedia']]
const TEBAK = [['Hewan apa yang bisa terbang tapi bukan burung?', 'kelelawar'], ['Apa yang makin diisi makin ringan?', 'balon'], ['Punya kaki tapi tidak bisa jalan, apa itu?', 'meja'], ['Apa yang punya banyak gigi tapi tidak menggigit?', 'sisir'], ['Aku selalu datang tapi tidak pernah tiba, siapa aku?', 'besok'], ['Apa yang basah saat mengeringkan?', 'handuk'], ['Bulan apa yang paling pendek?', 'februari'], ['Apa yang punya mata tapi tidak bisa melihat?', 'jarum'], ['Benda apa yang makin panas makin pendek?', 'lilin'], ['Binatang apa yang paling suka naik gunung?', 'kambing gunung'], ['Mobil apa yang bisa naik di atas air?', 'kapal'], ['Apa yang bisa dipecahkan tanpa dijatuhkan?', 'rekor']]
const TRUTH = ['Kapan terakhir kali kamu menangis dan kenapa?', 'Hal paling memalukan yang pernah kamu alami?', 'Siapa orang yang diam-diam kamu kagumi?', 'Kebohongan terbesar yang pernah kamu ucapkan?', 'Kebiasaan aneh apa yang kamu punya?', 'Apa ketakutan terbesarmu?', 'Chat terakhir yang kamu hapus isinya apa?', 'Kalau bisa tukar hidup dengan seseorang, siapa?', 'Hal yang kamu sesali bulan ini?', 'Pernah suka sama teman sendiri?', 'Aplikasi apa yang paling lama kamu pakai per hari?', 'Rahasia kecil yang belum pernah kamu ceritakan?']
const DARE = ['Kirim voice note menyanyikan lagu apa saja.', 'Ganti foto profil jadi foto lucu selama 1 jam.', 'Kirim stiker paling aneh di galerimu.', 'Ketik nama kamu dengan huruf bergantian besar-kecil 5 kali.', 'Kirim pesan "aku kangen" ke kontak ke-5 di daftarmu (boleh bilang ini dare).', 'Ceritakan lelucon paling receh yang kamu tahu.', 'Kirim selfie ekspresi paling jelek.', 'Tulis puisi 4 baris tentang gorengan.', 'Tirukan suara hewan lewat voice note.', 'Pakai bahasa baku formal selama 10 menit.']
const BOLA = ['Pasti iya.', 'Tanpa keraguan.', 'Kelihatannya iya.', 'Tanyakan lagi nanti.', 'Susah ditebak.', 'Jangan terlalu berharap.', 'Jawabanku tidak.', 'Sangat meragukan.', 'Lupakan saja.', 'Bisa jadi.']
const KERANG = ['Iya.', 'Tidak.', 'Mungkin.', 'Coba tanya lagi.', 'Tidak keduanya.', 'Nanti dulu.', 'Tentu saja.']

const scramble = (w) => { let s; do { s = [...w].sort(() => Math.random() - 0.5).join('') } while (s === w && w.length > 2); return s }

export default [
  {
    name: 'jawab', aliases: ['j', 'answer'], desc: 'Jawab soal game yang aktif',
    async run(ctx) {
      const g = live(ctx.from)
      if (!g) return ctx.fail('♛ Tidak ada soal aktif. Mulai dengan .tebakkata, .tebakbendera, dll.')
      if (!ctx.text) return usage(ctx, 'jawab', 'jawab jawabanmu')
      if (g.type === 'mathquiz' || g.type === 'tebakangka') {
        const n = Number(ctx.text.replace(',', '.'))
        if (!Number.isFinite(n)) return ctx.fail('♛ Jawab dengan angka.')
        if (g.type === 'tebakangka') {
          g.tries++
          if (n === g.answer) { active.delete(ctx.from); reward(ctx, g.reward); return ctx.reply(box(ctx, 'Benar!', [['Angka', g.answer], ['Tebakan', g.tries], ['Hadiah', `Rp${idr(g.reward)}`]])) }
          if (g.tries >= g.max) { active.delete(ctx.from); return ctx.reply(box(ctx, 'Habis!', [['Angkanya', g.answer]])) }
          return ctx.reply(box(ctx, n < g.answer ? 'Terlalu kecil' : 'Terlalu besar', [['Sisa', g.max - g.tries]]))
        }
        if (n === g.answer) { active.delete(ctx.from); reward(ctx, g.reward); return ctx.reply(box(ctx, 'Benar!', [['Hadiah', `Rp${idr(g.reward)}`]])) }
        return ctx.fail('♛ Salah, coba lagi.')
      }
      if ([g.answer, ...(g.alt || [])].some((a) => norm(a) === norm(ctx.text))) {
        active.delete(ctx.from)
        if (g.t0) g.reward += Math.max(0, 30 - Math.round((Date.now() - g.t0) / 1000)) * 20 // bonus cepat ketik
        reward(ctx, g.reward)
        return ctx.reply(box(ctx, 'Benar!', [['Jawaban', g.answer], ['Hadiah', `Rp${idr(g.reward)}`]]))
      }
      await ctx.fail('♛ Salah, coba lagi.')
    }
  },
  {
    name: 'nyerah', aliases: ['menyerah', 'skip'], desc: 'Menyerah dari soal aktif',
    async run(ctx) {
      const g = live(ctx.from)
      if (!g) return ctx.fail('♛ Tidak ada soal aktif.')
      active.delete(ctx.from)
      await ctx.reply(box(ctx, 'Menyerah', [['Jawabannya', g.answer]]))
    }
  },
  {
    name: 'mathquiz', aliases: ['kuismatematika', 'math'], desc: 'Soal hitungan cepat (mudah/sedang/sulit)',
    async run(ctx) {
      if (live(ctx.from)) return ctx.fail('♛ Masih ada soal aktif. .jawab atau .nyerah')
      const lvl = ['mudah', 'sedang', 'sulit'].includes((ctx.args[0] || '').toLowerCase()) ? ctx.args[0].toLowerCase() : 'mudah'
      const R = { mudah: [1, 20], sedang: [10, 99], sulit: [50, 400] }[lvl]
      const a = rand(...R), b = rand(...R), c = rand(2, 12)
      const ops = lvl === 'mudah' ? ['+', '-'] : ['+', '-', '*']
      const op = pick(ops)
      const soal = lvl === 'sulit' ? `${a} ${op} ${b} * ${c}` : `${a} ${op} ${b}`
      const ans = lvl === 'sulit' ? (op === '+' ? a + b * c : op === '-' ? a - b * c : a * b * c) : op === '+' ? a + b : op === '-' ? a - b : a * b
      active.set(ctx.from, { type: 'mathquiz', answer: ans, reward: { mudah: 200, sedang: 400, sulit: 800 }[lvl], until: Date.now() + 40_000 })
      await ctx.reply(box(ctx, `Matematika (${lvl})`, [['Soal', `${soal} = ?`], ['Waktu', '40 detik'], ['Jawab', `${ctx.prefix}jawab <angka>`]]))
    }
  },
  {
    name: 'tebakangka', aliases: ['guess'], desc: 'Tebak angka 1–100 (7 kesempatan)',
    async run(ctx) {
      if (live(ctx.from)) return ctx.fail('♛ Masih ada soal aktif. .jawab atau .nyerah')
      active.set(ctx.from, { type: 'tebakangka', answer: rand(1, 100), tries: 0, max: 7, reward: 500, until: Date.now() + TTL })
      await ctx.reply(box(ctx, 'Tebak Angka', [['Rentang', '1 – 100'], ['Kesempatan', 7], ['Jawab', `${ctx.prefix}jawab <angka>`]]))
    }
  },
  {
    name: 'suit', aliases: ['gbk', 'batugunting'], desc: 'Batu gunting kertas lawan bot',
    async run(ctx) {
      const alias = { batu: 'batu', b: 'batu', gunting: 'gunting', g: 'gunting', kertas: 'kertas', k: 'kertas' }
      const me = alias[(ctx.args[0] || '').toLowerCase()]
      if (!me) return usage(ctx, 'suit', 'suit batu | gunting | kertas')
      const bot = pick(['batu', 'gunting', 'kertas'])
      const menang = { batu: 'gunting', gunting: 'kertas', kertas: 'batu' }
      const hasil = me === bot ? 'Seri' : menang[me] === bot ? 'Kamu menang' : 'Kamu kalah'
      if (hasil === 'Kamu menang') reward(ctx, 150)
      await ctx.reply(box(ctx, hasil, [['Kamu', me], ['Bot', bot], hasil === 'Kamu menang' && ['Hadiah', 'Rp150']]))
    }
  },
  {
    name: 'slot', desc: 'Mesin slot (taruhan opsional)',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender)
      const bet = Math.floor(Number(ctx.args[0]) || 0)
      if (bet < 0 || bet > (u.money || 0)) return ctx.fail(`♛ Saldo tidak cukup. Saldo · Rp${idr(u.money || 0)}`)
      const S = ['🍒', '🍋', '🍉', '⭐', '🔔', '💎']
      const r = [pick(S), pick(S), pick(S)]
      const tiga = r[0] === r[1] && r[1] === r[2], dua = !tiga && (r[0] === r[1] || r[1] === r[2] || r[0] === r[2])
      const mult = tiga ? (r[0] === '💎' ? 10 : 5) : dua ? 1 : 0
      if (bet) { u.money += bet * mult - bet; ctx.save() }
      await ctx.reply(box(ctx, tiga ? 'JACKPOT' : dua ? 'Lumayan' : 'Kurang beruntung', [['Hasil', r.join(' ')], bet ? ['Taruhan', `Rp${idr(bet)} → ${mult ? `+Rp${idr(bet * mult)}` : 'hilang'}` ] : ['Info', 'Tambahkan taruhan: .slot 100']]))
    }
  },
  {
    name: 'dadu', aliases: ['dice'], desc: 'Lempar dadu (jumlah 1–5)',
    async run(ctx) {
      const n = Math.min(Math.max(Number(ctx.args[0]) || 1, 1), 5)
      const d = Array.from({ length: n }, () => rand(1, 6))
      await ctx.reply(box(ctx, 'Dadu', [['Hasil', d.map((x) => '⚀⚁⚂⚃⚄⚅'[x - 1] + ` ${x}`).join('  ')], n > 1 && ['Jumlah', d.reduce((a, b) => a + b, 0)]]))
    }
  },
  {
    name: 'koin', aliases: ['coin', 'flip'], desc: 'Lempar koin',
    async run(ctx) { await ctx.reply(box(ctx, 'Lempar Koin', [['Hasil', pick(['Angka', 'Gambar'])]])) }
  },
  {
    name: '8ball', aliases: ['ramal'], desc: 'Bola ajaib, tanyakan sesuatu',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, '8ball', '8ball apakah aku akan kaya?')
      await ctx.reply(box(ctx, 'Bola Ajaib', [['Tanya', ctx.text], ['Jawab', pick(BOLA)]]))
    }
  },
  {
    name: 'kerang', aliases: ['kerangajaib'], desc: 'Kerang ajaib (ya / tidak)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'kerang', 'kerang apakah besok hujan?')
      await ctx.reply(box(ctx, 'Kerang Ajaib', [['Jawab', pick(KERANG)]]))
    }
  },
  {
    name: 'rate', aliases: ['nilai', 'seberapa'], desc: 'Nilai sesuatu 0–100% (hiburan)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'rate', 'rate kegantengan saya')
      await ctx.reply(box(ctx, 'Rating', [[ctx.text, `${rand(0, 100)}%`]]))
    }
  },
  {
    name: 'siapa', aliases: ['siapakah', 'who'], desc: 'Pilih anggota grup acak',
    async run(ctx) {
      if (!ctx.isGroup) return ctx.fail('♛ Hanya di grup.')
      const g = await groupInfo(ctx)
      const p = pick(g.meta.participants)
      const jid = p.phoneNumber || p.id
      await ctx.sock.sendMessage(ctx.from, { text: `${ctx.f('♛ Siapa ♛')}\n${ctx.f('⛧ ' + (ctx.text || 'Pilihanku') + ' ·')} @${jid.split('@')[0]}`, mentions: [jid] }, { quoted: ctx.quoted })
    }
  },
  {
    name: 'jodoh', aliases: ['pasangancouple', 'couple'], desc: 'Pasangkan 2 anggota grup acak',
    async run(ctx) {
      if (!ctx.isGroup) return ctx.fail('♛ Hanya di grup.')
      const g = await groupInfo(ctx)
      const pool = g.meta.participants.map((p) => p.phoneNumber || p.id).filter((j) => j.endsWith('@s.whatsapp.net'))
      if (pool.length < 2) return ctx.fail('♛ Anggota kurang.')
      const [a, b] = [...pool].sort(() => Math.random() - 0.5)
      await ctx.sock.sendMessage(ctx.from, { text: `${ctx.f('♛ Jodoh Hari Ini ♛')}\n@${a.split('@')[0]} ♡ @${b.split('@')[0]}\n${ctx.f('⛧ Kecocokan ·')} ${rand(40, 100)}%`, mentions: [a, b] }, { quoted: ctx.quoted })
    }
  },
  {
    name: 'gacha', desc: 'Gacha karakter acak (biaya Rp100)',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender)
      if ((u.money || 0) < 100) return ctx.fail('♛ Saldo kurang (butuh Rp100). Ambil .daily dulu.')
      u.money -= 100
      const r = Math.random()
      const [rar, list] = r < 0.02 ? ['SSR ✨', ['Naga Emas', 'Phoenix Abadi', 'Raja Kegelapan']] : r < 0.15 ? ['SR 🔮', ['Ksatria Bayangan', 'Penyihir Bulan', 'Elang Petir']] : ['R ⚪', ['Prajurit Desa', 'Kucing Liar', 'Slime Biru', 'Penjaga Gerbang']]
      const nama = pick(list)
      u.koleksi = u.koleksi || []
      u.koleksi.push(nama)
      ctx.save()
      await ctx.reply(box(ctx, 'Gacha', [['Rarity', rar], ['Dapat', nama], ['Koleksi', u.koleksi.length]]))
    }
  },
  {
    name: 'koleksi', desc: 'Lihat hasil gacha',
    async run(ctx) {
      const u = profile(ctx.db, ctx.sender)
      const c = {}
      for (const n of u.koleksi || []) c[n] = (c[n] || 0) + 1
      const rows = Object.entries(c).map(([k, v]) => [k, `x${v}`])
      await ctx.reply(rows.length ? box(ctx, 'Koleksi Gacha', rows) : ctx.f('♛ Belum punya apa-apa. Coba .gacha'))
    }
  }
]
