// Lucius MD - zammsdev | Menu Primbon (hiburan; zodiak/shio/weton dihitung dari kalender)
import crypto from 'crypto'
import { box, usage, pick } from '../../lib/inti/kit.js'

const seed = (s) => crypto.createHash('sha256').update(String(s).toLowerCase().trim()).digest()
const pct = (s, i = 0) => seed(s)[i] % 101

const ZODIAK = [
  ['Capricorn', '♑', 'Bumi', [12, 22], 'ambisius, disiplin, sabar, kadang terlalu serius'],
  ['Aquarius', '♒', 'Udara', [1, 20], 'mandiri, kreatif, nyentrik, suka kebebasan'],
  ['Pisces', '♓', 'Air', [2, 19], 'perasa, imajinatif, penyayang, mudah terbawa suasana'],
  ['Aries', '♈', 'Api', [3, 21], 'berani, energik, spontan, tidak sabaran'],
  ['Taurus', '♉', 'Bumi', [4, 20], 'setia, tekun, menyukai kenyamanan, keras kepala'],
  ['Gemini', '♊', 'Udara', [5, 21], 'cerdas, luwes, banyak bicara, mudah bosan'],
  ['Cancer', '♋', 'Air', [6, 21], 'peduli, protektif, sensitif, mencintai rumah'],
  ['Leo', '♌', 'Api', [7, 23], 'percaya diri, dermawan, hangat, suka jadi pusat perhatian'],
  ['Virgo', '♍', 'Bumi', [8, 23], 'teliti, analitis, rapi, kritis terhadap diri sendiri'],
  ['Libra', '♎', 'Udara', [9, 23], 'adil, diplomatis, romantis, sulit memutuskan'],
  ['Scorpio', '♏', 'Air', [10, 23], 'intens, loyal, misterius, pendendam bila disakiti'],
  ['Sagittarius', '♐', 'Api', [11, 22], 'optimis, petualang, jujur blak-blakan, tak suka terikat']
]
export function zodiakOf(d, m) {
  let cur = ZODIAK[0]
  for (const z of ZODIAK) { const [zm, zd] = z[3]; if (m > zm || (m === zm && d >= zd)) cur = z }
  return cur
}
const SHIO = [['Tikus', 'cerdik, adaptif, penuh akal'], ['Kerbau', 'pekerja keras, sabar, teguh'], ['Macan', 'berani, kompetitif, karismatik'], ['Kelinci', 'lembut, halus, diplomatis'], ['Naga', 'berwibawa, bersemangat, ambisius'], ['Ular', 'bijak, intuitif, tenang'], ['Kuda', 'bebas, energik, ramah'], ['Kambing', 'kreatif, lembut, penyayang'], ['Monyet', 'jenaka, lincah, cerdas'], ['Ayam', 'teliti, percaya diri, pekerja keras'], ['Anjing', 'setia, jujur, pelindung'], ['Babi', 'dermawan, tulus, murah hati']]
const UNSUR = ['Logam', 'Logam', 'Air', 'Air', 'Kayu', 'Kayu', 'Api', 'Api', 'Tanah', 'Tanah']
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const NHARI = [5, 4, 3, 7, 8, 6, 9]
const PASARAN = ['Legi', 'Pahing', 'Pon', 'Wage', 'Kliwon']
const NPASARAN = [5, 9, 7, 4, 8]

export function parseDMY(t) {
  const m = /^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{4}))?$/.exec(String(t).trim())
  if (!m) return null
  const [d, mo, y] = [+m[1], +m[2], m[3] ? +m[3] : null]
  if (d < 1 || d > 31 || mo < 1 || mo > 12) return null
  return { d, mo, y }
}
export function wetonOf(y, mo, d) {
  const days = Math.floor(Date.UTC(y, mo - 1, d) / 86400000) // 1 Jan 1970 = Kamis Wage
  const h = new Date(Date.UTC(y, mo - 1, d)).getUTCDay()
  const p = (((days + 3) % 5) + 5) % 5
  return { hari: HARI[h], pasaran: PASARAN[p], neptu: NHARI[h] + NPASARAN[p] }
}
const WETON_ARTI = { 7: 'Pekerja keras namun mudah lelah', 8: 'Mudah bergaul, rezeki lancar', 9: 'Berhati lembut, disukai banyak orang', 10: 'Tegas dan berwibawa', 11: 'Tekun dan hemat', 12: 'Kreatif dan mudah beradaptasi', 13: 'Bijaksana, tenang menghadapi masalah', 14: 'Berani mengambil keputusan', 15: 'Pandai membaca situasi', 16: 'Berjiwa pemimpin', 17: 'Dermawan dan murah rezeki', 18: 'Teguh pendirian' }

const TAROT = [['The Fool', 'awal baru, berani melangkah tanpa takut'], ['The Magician', 'kemampuan dan sumber daya sudah ada di tanganmu'], ['The High Priestess', 'dengarkan intuisi, jangan buru-buru'], ['The Empress', 'kelimpahan, kasih sayang, kreativitas'], ['The Emperor', 'struktur, kendali, tanggung jawab'], ['The Hierophant', 'tradisi, nasihat dari orang berpengalaman'], ['The Lovers', 'pilihan penting dalam hubungan atau nilai hidup'], ['The Chariot', 'tekad dan arah yang jelas membawa kemenangan'], ['Strength', 'keberanian yang lembut dan sabar'], ['The Hermit', 'butuh waktu menyendiri untuk menemukan jawaban'], ['Wheel of Fortune', 'nasib berputar, perubahan sedang datang'], ['Justice', 'keadilan dan akibat dari pilihan sendiri'], ['The Hanged Man', 'lihat dari sudut pandang lain, tunda dulu'], ['Death', 'satu fase berakhir, yang baru akan tumbuh'], ['Temperance', 'keseimbangan dan kesabaran'], ['The Devil', 'waspada kebiasaan yang mengikat'], ['The Tower', 'guncangan yang membuka jalan baru'], ['The Star', 'harapan dan pemulihan'], ['The Moon', 'banyak yang belum jelas, jangan tertipu bayangan'], ['The Sun', 'kegembiraan, kejelasan, keberhasilan'], ['Judgement', 'saatnya evaluasi dan bangkit'], ['The World', 'penyelesaian dan pencapaian']]
const KHODAM = ['Macan Putih Penjaga Warung', 'Naga Kembar Rebahan', 'Kucing Oren Pembawa Rezeki', 'Harimau Wifi Gratis', 'Ayam Jago Subuh', 'Kuntilanak Tapi Baik Hati', 'Genderuwo Hobi Healing', 'Elang Pemburu Diskon', 'Siluman Kodok Pengantar Paket', 'Naga Emas Cicilan Lunas', 'Kerbau Sakti Anti Lembur', 'Pocong Pecinta Kopi', 'Burung Hantu Begadang', 'Singa Laut Kuota Unlimited', 'Kuda Lumping Sinyal Penuh']

export default [
  {
    name: 'zodiak', aliases: ['zodiac', 'bintang'], desc: 'Zodiak dari tanggal lahir',
    async run(ctx) {
      const p = parseDMY(ctx.text)
      if (!p) return usage(ctx, 'zodiak', 'zodiak 17-08  (tanggal-bulan)')
      const [nama, ikon, unsur, , sifat] = zodiakOf(p.d, p.mo)
      await ctx.reply(box(ctx, 'Zodiak', [['Bintang', `${ikon} ${nama}`], ['Unsur', unsur], ['Sifat', sifat]]))
    }
  },
  {
    name: 'zodiakcocok', aliases: ['cocokzodiak'], desc: 'Kecocokan dua zodiak',
    async run(ctx) {
      const [a, b] = ctx.text.split(/\s*(?:&|dan|\||x)\s*|\s+/).filter(Boolean)
      const A = ZODIAK.find((z) => z[0].toLowerCase() === (a || '').toLowerCase()), B = ZODIAK.find((z) => z[0].toLowerCase() === (b || '').toLowerCase())
      if (!A || !B) return usage(ctx, 'zodiakcocok', 'zodiakcocok leo libra')
      const same = A[2] === B[2], ok = { Api: 'Udara', Udara: 'Api', Bumi: 'Air', Air: 'Bumi' }[A[2]] === B[2]
      const base = same ? 80 : ok ? 90 : 55
      const skor = Math.min(99, base + (pct(A[0] + B[0]) % 10))
      await ctx.reply(box(ctx, 'Kecocokan Zodiak', [[`${A[1]} ${A[0]} + ${B[1]} ${B[0]}`, `${skor}%`], ['Unsur', `${A[2]} & ${B[2]}`], ['Catatan', same ? 'Satu unsur: saling paham.' : ok ? 'Unsur saling menguatkan.' : 'Beda karakter, perlu saling mengalah.']]))
    }
  },
  {
    name: 'shio', desc: 'Shio dari tahun lahir',
    async run(ctx) {
      const y = Number(ctx.args[0])
      if (!(y >= 1900 && y <= 2100)) return usage(ctx, 'shio', 'shio 2000')
      const [nama, sifat] = SHIO[(((y - 4) % 12) + 12) % 12]
      await ctx.reply(box(ctx, 'Shio', [['Tahun', y], ['Shio', nama], ['Unsur', UNSUR[y % 10]], ['Sifat', sifat]]))
    }
  },
  {
    name: 'weton', desc: 'Weton Jawa & neptu',
    async run(ctx) {
      const p = parseDMY(ctx.text)
      if (!p?.y) return usage(ctx, 'weton', 'weton 17-08-2000')
      const w = wetonOf(p.y, p.mo, p.d)
      await ctx.reply(box(ctx, 'Weton', [['Weton', `${w.hari} ${w.pasaran}`], ['Neptu', w.neptu], ['Watak', WETON_ARTI[w.neptu] || '-']]))
    }
  },
  {
    name: 'harilahir', aliases: ['haribaru', 'hari'], desc: 'Hari & pasaran dari tanggal',
    async run(ctx) {
      const p = parseDMY(ctx.text)
      if (!p?.y) return usage(ctx, 'harilahir', 'harilahir 17-08-1945')
      const w = wetonOf(p.y, p.mo, p.d)
      await ctx.reply(box(ctx, 'Hari Lahir', [['Hari', w.hari], ['Pasaran', w.pasaran]]))
    }
  },
  {
    name: 'cocok', aliases: ['kecocokan', 'jodohnama'], desc: 'Kecocokan dua nama (hiburan)',
    async run(ctx) {
      const [a, b] = ctx.text.split(/\s*(?:&|\||dan)\s*/i)
      if (!a || !b) return usage(ctx, 'cocok', 'cocok Budi & Ani')
      const key = [a, b].map((x) => x.toLowerCase().trim()).sort().join('+')
      const s = pct(key)
      await ctx.reply(box(ctx, 'Kecocokan Nama', [[`${a.trim()} ♡ ${b.trim()}`, `${s}%`], ['Kata Lucius', s > 80 ? 'Jodoh banget!' : s > 55 ? 'Lumayan, tinggal usaha.' : s > 30 ? 'Perlu banyak sabar.' : 'Coba cari yang lain dulu.']]))
    }
  },
  {
    name: 'ramalan', aliases: ['ramalanharian', 'nasib'], desc: 'Ramalan harian (hiburan)',
    async run(ctx) {
      const nama = ctx.text || ctx.user?.name || 'kamu'
      const tgl = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
      const k = `${nama}|${tgl}`
      const adv = ['Hari baik untuk menyelesaikan urusan yang tertunda.', 'Tahan dulu belanja impulsif.', 'Ada kabar baik dari orang lama.', 'Dengarkan saran orang terdekat.', 'Jaga kesehatan, jangan begadang.', 'Jangan ragu memulai hal baru.', 'Sabar, rezeki sedang diatur.']
      await ctx.reply(box(ctx, `Ramalan ${nama}`.slice(0, 40), [['Tanggal', tgl], ['Cinta', `${pct(k, 1)}%`], ['Karier', `${pct(k, 2)}%`], ['Keuangan', `${pct(k, 3)}%`], ['Kesehatan', `${pct(k, 4)}%`], ['Saran', adv[seed(k)[5] % adv.length]]]))
    }
  },
  {
    name: 'tarot', desc: 'Tarik 3 kartu tarot (masa lalu, kini, depan)',
    async run(ctx) {
      const deck = [...TAROT].sort(() => Math.random() - 0.5).slice(0, 3)
      const label = ['Masa lalu', 'Sekarang', 'Ke depan']
      await ctx.reply(box(ctx, 'Tarot', deck.map(([n, m], i) => [label[i], `${n} — ${m}${Math.random() < 0.3 ? ' (terbalik: butuh kehati-hatian)' : ''}`])))
    }
  },
  {
    name: 'khodam', aliases: ['cekkhodam'], desc: 'Cek khodam kamu (hiburan)',
    async run(ctx) {
      const nama = ctx.text || ctx.user?.name || 'kamu'
      await ctx.reply(box(ctx, 'Cek Khodam', [['Nama', nama], ['Khodam', KHODAM[seed(nama)[0] % KHODAM.length]], ['Kekuatan', `${pct(nama, 7)}%`]]))
    }
  },
  {
    name: 'nomorhoki', aliases: ['angkahoki'], desc: 'Angka hoki dari nomor / tanggal (hiburan)',
    async run(ctx) {
      const d = ctx.text.replace(/\D/g, '')
      if (d.length < 3) return usage(ctx, 'nomorhoki', 'nomorhoki 081234567890')
      let s = [...d].reduce((a, b) => a + +b, 0)
      while (s > 9) s = [...String(s)].reduce((a, b) => a + +b, 0)
      const arti = ['', 'Pemimpin, mandiri', 'Penengah, kerja sama', 'Kreatif, ceria', 'Stabil, pekerja keras', 'Bebas, suka perubahan', 'Penyayang, bertanggung jawab', 'Pemikir, spiritual', 'Ambisius, kuat di bidang uang', 'Dermawan, idealis']
      await ctx.reply(box(ctx, 'Angka Hoki', [['Nomor', d], ['Angka akhir', s], ['Makna', arti[s]]]))
    }
  },
  {
    name: 'pasangan', aliases: ['jodoh2'], desc: 'Tebak ciri jodoh (hiburan)',
    async run(ctx) {
      const nama = ctx.text || ctx.user?.name || 'kamu'
      const s = seed(nama + 'jodoh')
      const sifat = ['penyabar', 'humoris', 'pekerja keras', 'penyayang', 'tenang', 'romantis', 'mandiri', 'setia']
      const kota = ['kota yang sama', 'kota tetangga', 'seberang pulau', 'dekat banget, mungkin satu kantor/kampus']
      await ctx.reply(box(ctx, 'Ciri Jodoh', [['Untuk', nama], ['Sifat', `${sifat[s[0] % 8]} dan ${sifat[(s[1] % 7 + 1 + s[0] % 8) % 8]}`], ['Asal', kota[s[2] % 4]], ['Bertemu sekitar', `${new Date().getFullYear() + (s[3] % 4)}`]]))
    }
  }
]
