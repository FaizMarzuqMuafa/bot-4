// Lucius MD - zammsdev | Menu Game: kuis & permainan kata (jawab dengan .jawab, kecuali dicatat lain)
import { box, usage, rand, pick, idr } from '../../lib/inti/kit.js'
import { active, TTL, norm, live, reward } from '../../lib/game/gamestate.js'

const IBUKOTA_RI = [['Aceh', 'Banda Aceh'], ['Sumatera Utara', 'Medan'], ['Sumatera Barat', 'Padang'], ['Riau', 'Pekanbaru'], ['Kepulauan Riau', 'Tanjungpinang'], ['Jambi', 'Jambi'], ['Sumatera Selatan', 'Palembang'], ['Bangka Belitung', 'Pangkalpinang'], ['Bengkulu', 'Bengkulu'], ['Lampung', 'Bandar Lampung'], ['Banten', 'Serang'], ['Jawa Barat', 'Bandung'], ['Jawa Tengah', 'Semarang'], ['DI Yogyakarta', 'Yogyakarta'], ['Jawa Timur', 'Surabaya'], ['Bali', 'Denpasar'], ['Nusa Tenggara Barat', 'Mataram'], ['Nusa Tenggara Timur', 'Kupang'], ['Kalimantan Barat', 'Pontianak'], ['Kalimantan Tengah', 'Palangka Raya'], ['Kalimantan Selatan', 'Banjarmasin'], ['Kalimantan Timur', 'Samarinda'], ['Kalimantan Utara', 'Tanjung Selor'], ['Sulawesi Utara', 'Manado'], ['Gorontalo', 'Gorontalo'], ['Sulawesi Tengah', 'Palu'], ['Sulawesi Barat', 'Mamuju'], ['Sulawesi Selatan', 'Makassar'], ['Sulawesi Tenggara', 'Kendari'], ['Maluku', 'Ambon'], ['Maluku Utara', 'Sofifi'], ['Papua', 'Jayapura'], ['Papua Barat', 'Manokwari'], ['Papua Selatan', 'Merauke'], ['Papua Tengah', 'Nabire'], ['Papua Pegunungan', 'Wamena'], ['Papua Barat Daya', 'Sorong']]
const IBUKOTA_DUNIA = [['Jepang', 'Tokyo'], ['Korea Selatan', 'Seoul'], ['Tiongkok', 'Beijing'], ['India', 'New Delhi', ['delhi']], ['Thailand', 'Bangkok'], ['Vietnam', 'Hanoi'], ['Filipina', 'Manila'], ['Malaysia', 'Kuala Lumpur'], ['Australia', 'Canberra'], ['Selandia Baru', 'Wellington'], ['Prancis', 'Paris'], ['Jerman', 'Berlin'], ['Italia', 'Roma', ['rome']], ['Spanyol', 'Madrid'], ['Portugal', 'Lisboa', ['lisbon']], ['Belanda', 'Amsterdam'], ['Belgia', 'Brussel', ['brussels']], ['Swiss', 'Bern'], ['Austria', 'Wina', ['vienna']], ['Yunani', 'Athena', ['athens']], ['Turki', 'Ankara'], ['Mesir', 'Kairo', ['cairo']], ['Arab Saudi', 'Riyadh'], ['Iran', 'Teheran', ['tehran']], ['Rusia', 'Moskow', ['moskwa', 'moscow']], ['Ukraina', 'Kyiv', ['kiev']], ['Polandia', 'Warsawa', ['warsaw']], ['Swedia', 'Stockholm'], ['Norwegia', 'Oslo'], ['Finlandia', 'Helsinki'], ['Denmark', 'Kopenhagen', ['copenhagen']], ['Inggris', 'London'], ['Irlandia', 'Dublin'], ['Kanada', 'Ottawa'], ['Amerika Serikat', 'Washington DC', ['washington']], ['Meksiko', 'Mexico City', ['meksiko']], ['Brasil', 'Brasilia'], ['Argentina', 'Buenos Aires'], ['Peru', 'Lima'], ['Kolombia', 'Bogota'], ['Nigeria', 'Abuja'], ['Kenya', 'Nairobi'], ['Maroko', 'Rabat'], ['Pakistan', 'Islamabad'], ['Bangladesh', 'Dhaka'], ['Kuba', 'Havana']]
const HEWAN = [['🐘', 'gajah'], ['🦒', 'jerapah'], ['🐧', 'pinguin'], ['🐢', 'kura-kura', ['kurakura']], ['🦈', 'hiu'], ['🐙', 'gurita'], ['🦉', 'burung hantu'], ['🦘', 'kanguru'], ['🐼', 'panda'], ['🦁', 'singa'], ['🐯', 'harimau', ['macan']], ['🐒', 'monyet'], ['🐊', 'buaya'], ['🦜', 'beo', ['burung beo']], ['🐝', 'lebah'], ['🦋', 'kupu-kupu', ['kupukupu']], ['🐌', 'siput'], ['🦓', 'zebra'], ['🐫', 'unta'], ['🐬', 'lumba-lumba', ['lumbalumba']], ['🦅', 'elang'], ['🦀', 'kepiting'], ['🐇', 'kelinci'], ['🦔', 'landak'], ['🐋', 'paus'], ['🦚', 'merak'], ['🐓', 'ayam jago', ['ayam']], ['🐘', 'gajah']]
const MAKANAN = [['🍕', 'pizza'], ['🍔', 'burger', ['hamburger']], ['🍜', 'mie', ['mi', 'ramen']], ['🍣', 'sushi'], ['🍩', 'donat', ['donut']], ['🍦', 'es krim', ['eskrim']], ['🌽', 'jagung'], ['🍉', 'semangka'], ['🍍', 'nanas'], ['🥑', 'alpukat'], ['🍇', 'anggur'], ['🍌', 'pisang'], ['🥕', 'wortel'], ['🍅', 'tomat'], ['🥥', 'kelapa'], ['🍰', 'kue'], ['🍎', 'apel'], ['🍓', 'stroberi', ['strawberry']], ['🥔', 'kentang'], ['🍞', 'roti']]
const UNSUR = [['H', 'hidrogen'], ['He', 'helium'], ['Li', 'litium'], ['C', 'karbon', ['carbon']], ['N', 'nitrogen'], ['O', 'oksigen'], ['Na', 'natrium'], ['Mg', 'magnesium'], ['Al', 'aluminium'], ['Si', 'silikon', ['silicon']], ['P', 'fosfor', ['fosforus']], ['S', 'belerang', ['sulfur']], ['Cl', 'klorin', ['klor']], ['K', 'kalium'], ['Ca', 'kalsium'], ['Fe', 'besi'], ['Cu', 'tembaga'], ['Zn', 'seng', ['zink']], ['Ag', 'perak'], ['Au', 'emas'], ['Hg', 'raksa', ['merkuri']], ['Pb', 'timbal', ['plumbum']], ['Sn', 'timah'], ['U', 'uranium'], ['Ne', 'neon'], ['Ar', 'argon'], ['Br', 'bromin', ['brom']], ['I', 'yodium', ['iodin']]]
const SINGKATAN = [['KTP', 'Kartu Tanda Penduduk'], ['SIM', 'Surat Izin Mengemudi'], ['NPWP', 'Nomor Pokok Wajib Pajak'], ['BPJS', 'Badan Penyelenggara Jaminan Sosial'], ['DPR', 'Dewan Perwakilan Rakyat'], ['MPR', 'Majelis Permusyawaratan Rakyat'], ['UUD', 'Undang-Undang Dasar'], ['TNI', 'Tentara Nasional Indonesia'], ['PLN', 'Perusahaan Listrik Negara'], ['BUMN', 'Badan Usaha Milik Negara'], ['UMKM', 'Usaha Mikro Kecil dan Menengah'], ['APBN', 'Anggaran Pendapatan dan Belanja Negara'], ['PBB', 'Perserikatan Bangsa-Bangsa'], ['ATM', 'Anjungan Tunai Mandiri'], ['KRL', 'Kereta Rel Listrik'], ['CPU', 'Central Processing Unit'], ['RAM', 'Random Access Memory'], ['URL', 'Uniform Resource Locator'], ['HTML', 'HyperText Markup Language'], ['USB', 'Universal Serial Bus'], ['GPS', 'Global Positioning System'], ['WHO', 'World Health Organization'], ['UNESCO', 'United Nations Educational Scientific and Cultural Organization'], ['SMA', 'Sekolah Menengah Atas'], ['ASEAN', 'Association of Southeast Asian Nations']]
const MATAUANG = [['Jepang', 'yen'], ['Korea Selatan', 'won'], ['Tiongkok', 'yuan', ['renminbi']], ['India', 'rupee'], ['Thailand', 'baht'], ['Malaysia', 'ringgit'], ['Inggris', 'pound sterling', ['pound', 'poundsterling']], ['Swiss', 'franc', ['franc swiss']], ['Rusia', 'rubel', ['ruble']], ['Arab Saudi', 'riyal'], ['Turki', 'lira'], ['Vietnam', 'dong'], ['Brasil', 'real'], ['Afrika Selatan', 'rand'], ['Jerman', 'euro'], ['Prancis', 'euro'], ['Polandia', 'zloty'], ['Swedia', 'krona']]
const PLANET = [['Planet yang paling dekat dengan Matahari?', 'merkurius'], ['Planet terpanas di tata surya?', 'venus'], ['Planet merah?', 'mars'], ['Planet terbesar di tata surya?', 'jupiter'], ['Planet bercincin paling terkenal?', 'saturnus'], ['Planet es raksasa yang berotasi miring (planet ke-7)?', 'uranus'], ['Planet terjauh dari Matahari?', 'neptunus'], ['Satu-satunya planet yang diketahui berpenghuni?', 'bumi']]
const PAHLAWAN = [['Proklamator kemerdekaan bersama Mohammad Hatta?', 'soekarno', ['sukarno', 'bung karno']], ['Wakil presiden pertama RI?', 'mohammad hatta', ['hatta', 'bung hatta']], ['Pelopor emansipasi wanita dari Jepara?', 'kartini', ['ra kartini']], ['Pemimpin Perang Jawa 1825–1830?', 'diponegoro', ['pangeran diponegoro']], ['Sultan Makassar berjuluk Ayam Jantan dari Timur?', 'hasanuddin', ['sultan hasanuddin']], ['Pejuang wanita Aceh yang gigih melawan Belanda?', 'cut nyak dien', ['cut nyak dhien']], ['Pemimpin pertempuran 10 November di Surabaya yang berpidato lewat radio?', 'bung tomo', ['sutomo']], ['Panglima Besar TNI pertama?', 'sudirman', ['jenderal sudirman']], ['Pahlawan Maluku yang bernama asli Thomas Matulessy?', 'pattimura'], ['Bapak Pendidikan Nasional pendiri Taman Siswa?', 'ki hajar dewantara', ['hajar dewantara']]]
const PERIBAHASA = [['Air beriak tanda ...', 'tak dalam'], ['Sedia payung sebelum ...', 'hujan'], ['Berat sama dipikul, ringan sama ...', 'dijinjing'], ['Bagai pinang dibelah ...', 'dua'], ['Tak ada gading yang ...', 'tak retak'], ['Di mana bumi dipijak, di situ langit ...', 'dijunjung'], ['Gajah di pelupuk mata tidak tampak, kuman di seberang lautan ...', 'tampak'], ['Ada gula ada ...', 'semut'], ['Seperti kacang lupa ...', 'kulitnya'], ['Malu bertanya sesat di ...', 'jalan'], ['Rajin pangkal ...', 'pandai'], ['Habis manis sepah ...', 'dibuang'], ['Nasi sudah menjadi ...', 'bubur'], ['Lain ladang lain ...', 'belalang'], ['Tong kosong nyaring ...', 'bunyinya'], ['Anjing menggonggong kafilah ...', 'berlalu'], ['Sambil menyelam minum ...', 'air'], ['Pucuk dicinta ulam ...', 'tiba'], ['Bersatu kita teguh, bercerai kita ...', 'runtuh']]
const INGGRIS = [['apple', 'apel'], ['book', 'buku'], ['house', 'rumah'], ['water', 'air'], ['friend', 'teman', ['sahabat', 'kawan']], ['beautiful', 'cantik', ['indah']], ['knowledge', 'pengetahuan'], ['happy', 'bahagia', ['senang']], ['library', 'perpustakaan'], ['window', 'jendela'], ['tomorrow', 'besok'], ['yesterday', 'kemarin'], ['hungry', 'lapar'], ['angry', 'marah'], ['strong', 'kuat'], ['weak', 'lemah'], ['borrow', 'meminjam', ['pinjam']], ['forget', 'lupa', ['melupakan']], ['remember', 'ingat', ['mengingat']], ['dangerous', 'berbahaya', ['bahaya']], ['cheap', 'murah'], ['expensive', 'mahal'], ['neighbor', 'tetangga'], ['kitchen', 'dapur'], ['mountain', 'gunung'], ['river', 'sungai'], ['island', 'pulau'], ['brave', 'berani'], ['honest', 'jujur'], ['lazy', 'malas']]
const MCQ = [
  ['Ibu kota Australia?', ['Sydney', 'Canberra', 'Melbourne', 'Perth'], 'b'], ['Planet terbesar di tata surya?', ['Saturnus', 'Jupiter', 'Neptunus', 'Bumi'], 'b'], ['Hasil 7 × 8?', ['54', '56', '64', '48'], 'b'], ['Lambang kimia emas?', ['Ag', 'Au', 'Gd', 'Go'], 'b'], ['Pencipta lagu Indonesia Raya?', ['Ismail Marzuki', 'W.R. Supratman', 'C. Simanjuntak', 'Gesang'], 'b'], ['Samudra terluas di dunia?', ['Atlantik', 'Hindia', 'Pasifik', 'Arktik'], 'c'], ['Proklamasi kemerdekaan Indonesia dibacakan pada tahun?', ['1942', '1945', '1949', '1950'], 'b'], ['Mamalia terbesar di dunia?', ['Gajah afrika', 'Hiu paus', 'Paus biru', 'Jerapah'], 'c'], ['Gunung tertinggi di dunia dari permukaan laut?', ['K2', 'Everest', 'Kilimanjaro', 'Fuji'], 'b'], ['Mata uang Jepang?', ['Won', 'Yuan', 'Yen', 'Baht'], 'c'], ['Benua terkecil?', ['Eropa', 'Antartika', 'Australia', 'Amerika Selatan'], 'c'], ['Rumus kimia air?', ['CO2', 'H2O', 'O2', 'NaCl'], 'b'], ['Alat musik bambu dari Jawa Barat?', ['Gamelan', 'Angklung', 'Sasando', 'Tifa'], 'b'], ['Candi Buddha terbesar di dunia ada di?', ['Prambanan', 'Borobudur', 'Mendut', 'Sewu'], 'b'], ['Sungai terpanjang di Indonesia?', ['Mahakam', 'Kapuas', 'Musi', 'Bengawan Solo'], 'b'], ['Akar kuadrat dari 144?', ['10', '11', '12', '14'], 'c'], ['Organ pemompa darah?', ['Paru-paru', 'Hati', 'Jantung', 'Ginjal'], 'c'], ['Presiden pertama Republik Indonesia?', ['Soeharto', 'Soekarno', 'Habibie', 'Gus Dur'], 'b'], ['Gas yang kita hirup untuk bernapas?', ['Nitrogen', 'Karbon dioksida', 'Oksigen', 'Helium'], 'c'], ['Lukisan Mona Lisa dibuat oleh?', ['Picasso', 'Van Gogh', 'Leonardo da Vinci', 'Michelangelo'], 'c'], ['Satuan arus listrik?', ['Volt', 'Watt', 'Ohm', 'Ampere'], 'd'], ['Lambang kimia natrium?', ['N', 'Na', 'Ne', 'Ni'], 'b'], ['Kota yang dijuluki Kota Pelajar?', ['Bandung', 'Malang', 'Yogyakarta', 'Semarang'], 'c'], ['Penulis novel Laskar Pelangi?', ['Tere Liye', 'Andrea Hirata', 'Habiburrahman', 'Dee Lestari'], 'b'], ['Penulis novel Bumi Manusia?', ['Pramoedya Ananta Toer', 'Chairil Anwar', 'Buya Hamka', 'Ahmad Tohari'], 'a'], ['Kepanjangan HTML?', ['HyperText Markup Language', 'High Tech Modern Language', 'Home Tool Markup Level', 'HyperText Machine Language'], 'a'], ['Jumlah sisi segi enam?', ['5', '6', '7', '8'], 'b'], ['1 jam sama dengan berapa menit?', ['30', '45', '60', '100'], 'c'], ['Hewan tercepat di darat?', ['Singa', 'Cheetah', 'Kuda', 'Rusa'], 'b'], ['Benua tempat Mesir berada?', ['Asia', 'Eropa', 'Afrika', 'Amerika'], 'c'], ['Pulau yang dijuluki Pulau Dewata?', ['Lombok', 'Bali', 'Sumba', 'Flores'], 'b']
]
const BS = [['Matahari adalah sebuah planet.', false], ['Air mendidih pada 100°C di tekanan normal.', true], ['Paus termasuk golongan ikan.', false], ['Laba-laba termasuk serangga.', false], ['Bumi mengelilingi Matahari.', true], ['Jantung manusia memiliki empat ruang.', true], ['Kelelawar adalah mamalia.', true], ['Es lebih berat daripada air cair.', false], ['Cahaya merambat lebih cepat daripada suara.', true], ['Lumba-lumba adalah mamalia.', true], ['Emas bisa berkarat.', false], ['Komodo hanya ditemukan di Afrika.', false], ['Pelangi terjadi karena pembiasan cahaya.', true], ['7 × 6 = 42.', true], ['1 kilometer sama dengan 100 meter.', false], ['Python adalah bahasa pemrograman.', true], ['Indonesia adalah negara kepulauan.', true], ['Bulan memancarkan cahayanya sendiri.', false], ['Jerapah punya leher terpanjang di antara hewan darat.', true], ['Tomat secara botani tergolong buah.', true], ['Sahara adalah gurun panas terbesar di dunia.', true], ['Tembaga adalah penghantar listrik yang baik.', true], ['Ular termasuk hewan berdarah panas.', false], ['Garis khatulistiwa melewati Indonesia.', true], ['Manusia hanya memakai 10% otaknya.', false]]
const KETIK = ['Kemarin sore hujan turun dengan deras di kota ini', 'Belajar sedikit setiap hari lebih baik daripada belajar banyak sekali', 'Bot Lucius siap membantu kamu kapan saja dibutuhkan', 'Kopi hitam tanpa gula menemani malam yang panjang', 'Tidak ada jalan pintas menuju keberhasilan yang sejati', 'Burung hantu terbang diam diam di antara pepohonan malam', 'Keberanian bukan berarti tidak takut tetapi tetap melangkah', 'Waktu terus berjalan dan tidak pernah menunggu siapa pun']
const WORDLE = ['bunga', 'tanah', 'hutan', 'sawah', 'kebun', 'malam', 'siang', 'senja', 'hujan', 'angin', 'ombak', 'pasir', 'kapal', 'motor', 'mobil', 'kerja', 'tidur', 'makan', 'minum', 'bukit', 'mulut', 'tulis', 'buaya', 'bebek', 'paham', 'cinta', 'benci', 'marah', 'tawar', 'manis', 'pedas', 'gurih', 'dapur', 'kamar', 'jalan', 'tangan']
const HANG = ['komputer', 'perpustakaan', 'matahari', 'pelangi', 'jembatan', 'televisi', 'bandara', 'gunung', 'sepeda', 'telepon', 'kacamata', 'pesawat', 'sekolah', 'dokter', 'jendela', 'samudra', 'kulkas', 'gitar', 'cokelat', 'kemerdekaan']

const must = (ctx) => (live(ctx.from) ? (ctx.fail('♛ Masih ada soal aktif. .jawab atau .nyerah'), true) : false)
const start = (ctx, title, rows, g) => { active.set(ctx.from, { reward: rand(300, 700), until: Date.now() + TTL, ...g }); return ctx.reply(box(ctx, title, [...rows, ['Jawab', `${ctx.prefix}jawab <jawaban>`]])) }
const quiz = (name, desc, bank, build, aliases = []) => ({
  name, aliases, desc,
  async run(ctx) { if (must(ctx)) return; const item = pick(bank); const { title, rows, answer, alt } = build(item); await start(ctx, title, rows, { type: name, answer, alt }) }
})

// ---- Tic Tac Toe ----
const ttt = new Map()
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
const show = (b) => b.map((c, i) => c || ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'][i]).reduce((s, c, i) => s + c + (i % 3 === 2 ? '\n' : ''), '').trimEnd()
const winner = (b) => { for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a]; return b.every(Boolean) ? 'seri' : null }

export default [
  quiz('tebakibukota', 'Tebak ibu kota provinsi di Indonesia', IBUKOTA_RI, ([p, c]) => ({ title: 'Ibu Kota Provinsi', rows: [['Provinsi', p]], answer: c })),
  quiz('tebakibukotadunia', 'Tebak ibu kota negara', IBUKOTA_DUNIA, ([n, c, alt]) => ({ title: 'Ibu Kota Negara', rows: [['Negara', n]], answer: c, alt }), ['ibukotadunia']),
  quiz('tebakhewan', 'Tebak hewan dari emoji', HEWAN, ([e, n, alt]) => ({ title: 'Tebak Hewan', rows: [['Hewan', e]], answer: n, alt })),
  quiz('tebakunsur', 'Tebak nama unsur dari lambang kimia', UNSUR, ([s, n, alt]) => ({ title: 'Tebak Unsur', rows: [['Lambang', s]], answer: n, alt })),
  quiz('tebaksingkatan', 'Tebak kepanjangan singkatan', SINGKATAN, ([s, n]) => ({ title: 'Tebak Singkatan', rows: [['Singkatan', s]], answer: n })),
  quiz('tebakmatauang', 'Tebak mata uang negara', MATAUANG, ([n, m, alt]) => ({ title: 'Tebak Mata Uang', rows: [['Negara', n]], answer: m, alt })),
  quiz('tebakplanet', 'Tebak planet dari petunjuk', PLANET, ([q, a]) => ({ title: 'Tebak Planet', rows: [['Soal', q]], answer: a })),
  quiz('tebakpahlawan', 'Tebak tokoh pahlawan', PAHLAWAN, ([q, a, alt]) => ({ title: 'Tebak Pahlawan', rows: [['Soal', q]], answer: a, alt })),
  quiz('lengkapiperibahasa', 'Lengkapi peribahasa', PERIBAHASA, ([q, a]) => ({ title: 'Lengkapi Peribahasa', rows: [['Soal', q]], answer: a }), ['peribahasa']),
  quiz('tebakinggris', 'Tebak arti kata bahasa Inggris', INGGRIS, ([e, a, alt]) => ({ title: 'Arti Kata', rows: [['Kata', e]], answer: a, alt }), ['artikata']),
  {
    name: 'cerdascermat', aliases: ['kuis', 'quiz'], desc: 'Pilihan ganda: jawab a / b / c / d',
    async run(ctx) {
      if (must(ctx)) return
      const [q, opts, ans] = pick(MCQ)
      active.set(ctx.from, { type: 'mcq', answer: ans, alt: [opts['abcd'.indexOf(ans)]], reward: rand(400, 800), until: Date.now() + TTL })
      await ctx.reply(box(ctx, 'Cerdas Cermat', [['Soal', q], ...opts.map((o, i) => [`${'abcd'[i].toUpperCase()}`, o]), ['Jawab', `${ctx.prefix}jawab a`]]))
    }
  },
  {
    name: 'benarsalah', aliases: ['truefalse', 'bs'], desc: 'Benar atau salah? jawab benar / salah',
    async run(ctx) {
      if (must(ctx)) return
      const [q, v] = pick(BS)
      active.set(ctx.from, { type: 'bs', answer: v ? 'benar' : 'salah', alt: v ? ['b', 'betul', 'true', 'ya'] : ['s', 'false', 'tidak'], reward: rand(200, 400), until: Date.now() + 45_000 })
      await ctx.reply(box(ctx, 'Benar atau Salah', [['Pernyataan', q], ['Jawab', `${ctx.prefix}jawab benar | salah`]]))
    }
  },
  {
    name: 'cepatketik', aliases: ['ketikcepat', 'typingtest'], desc: 'Ketik kalimat secepat mungkin',
    async run(ctx) {
      if (must(ctx)) return
      const s = pick(KETIK)
      active.set(ctx.from, { type: 'ketik', answer: s, reward: 400, until: Date.now() + 60_000, t0: Date.now() })
      await ctx.reply(box(ctx, 'Cepat Ketik', [['Ketik persis', s], ['Jawab', `${ctx.prefix}jawab <kalimat>`], ['Bonus', 'makin cepat makin besar']]))
    }
  },
  {
    name: 'tebakpola', aliases: ['deretangka', 'polaangka'], desc: 'Lanjutkan deret angka',
    async run(ctx) {
      if (must(ctx)) return
      const t = rand(0, 3), a = rand(1, 9), d = rand(2, 7)
      const seq = Array.from({ length: 5 }, (_, i) => (t === 0 ? a + d * i : t === 1 ? a * (2 + (d % 2)) ** i : t === 2 ? (i + a) ** 2 : a + (i * (i + 1)) / 2 * d))
      const nextI = 5, next = t === 0 ? a + d * nextI : t === 1 ? a * (2 + (d % 2)) ** nextI : t === 2 ? (nextI + a) ** 2 : a + (nextI * (nextI + 1)) / 2 * d
      active.set(ctx.from, { type: 'mathquiz', answer: next, reward: 500, until: Date.now() + 60_000 })
      await ctx.reply(box(ctx, 'Tebak Pola', [['Deret', `${seq.join(', ')}, ?`], ['Jawab', `${ctx.prefix}jawab <angka>`]]))
    }
  },
  {
    name: 'acakkalimat', aliases: ['susunkalimat'], desc: 'Susun kata acak jadi kalimat',
    async run(ctx) {
      if (must(ctx)) return
      const s = pick(KETIK.slice(0, 5)).toLowerCase().split(' ').slice(0, 6).join(' ')
      active.set(ctx.from, { type: 'kalimat', answer: s, reward: 500, until: Date.now() + 90_000 })
      await ctx.reply(box(ctx, 'Susun Kalimat', [['Kata', s.split(' ').sort(() => Math.random() - 0.5).join(' / ')], ['Jawab', `${ctx.prefix}jawab <kalimat>`]]))
    }
  },
  {
    name: 'tebakhuruf', aliases: ['hangman', 'gantung'], desc: 'Hangman: tebak kata huruf demi huruf (.huruf a)',
    async run(ctx) {
      if (must(ctx)) return
      const w = pick(HANG)
      active.set(ctx.from, { type: 'hangman', answer: w, got: new Set(), miss: [], lives: 6, reward: 600, until: Date.now() + 5 * 60_000 })
      await ctx.reply(box(ctx, 'Hangman', [['Kata', w.split('').map(() => '_').join(' ')], ['Nyawa', '❤️'.repeat(6)], ['Tebak', `${ctx.prefix}huruf a`]]))
    }
  },
  {
    name: 'huruf', aliases: ['h'], desc: 'Tebak satu huruf untuk Hangman',
    async run(ctx) {
      const g = live(ctx.from)
      if (!g || g.type !== 'hangman') return ctx.fail('♛ Tidak ada Hangman. Mulai dengan .tebakhuruf')
      const c = (ctx.args[0] || '').toLowerCase()
      if (!/^[a-z]$/.test(c)) return usage(ctx, 'huruf', 'huruf a')
      if (g.got.has(c) || g.miss.includes(c)) return ctx.fail('♛ Huruf itu sudah ditebak.')
      if (g.answer.includes(c)) g.got.add(c); else { g.miss.push(c); g.lives-- }
      const shown = g.answer.split('').map((x) => (g.got.has(x) ? x : '_')).join(' ')
      if (!shown.includes('_')) { active.delete(ctx.from); reward(ctx, g.reward); return ctx.reply(box(ctx, 'Menang!', [['Kata', g.answer], ['Hadiah', `Rp${idr(g.reward)}`]])) }
      if (g.lives <= 0) { active.delete(ctx.from); return ctx.reply(box(ctx, 'Kalah', [['Katanya', g.answer]])) }
      await ctx.reply(box(ctx, 'Hangman', [['Kata', shown], ['Nyawa', '❤️'.repeat(g.lives) + '🖤'.repeat(6 - g.lives)], g.miss.length && ['Salah', g.miss.join(' ')]]))
    }
  },
  {
    name: 'wordle', desc: 'Tebak kata 5 huruf (6 kesempatan): .wordle <kata>',
    async run(ctx) {
      let g = live(ctx.from)
      const w = (ctx.args[0] || '').toLowerCase()
      if (!g || g.type !== 'wordle') {
        if (g) return ctx.fail('♛ Masih ada soal aktif. .jawab atau .nyerah')
        g = { type: 'wordle', answer: pick(WORDLE), rows: [], reward: 800, until: Date.now() + 10 * 60_000 }
        active.set(ctx.from, g)
        if (!w) return ctx.reply(box(ctx, 'Wordle', [['Aturan', 'tebak kata 5 huruf dalam 6 kali'], ['🟩', 'huruf & posisi benar'], ['🟨', 'huruf ada, posisi salah'], ['⬛', 'tidak ada'], ['Tebak', `${ctx.prefix}wordle bunga`]]))
      }
      if (!/^[a-z]{5}$/.test(w)) return usage(ctx, 'wordle', 'wordle bunga  (kata 5 huruf)')
      const res = Array(5).fill('⬛'), left = g.answer.split('')
      for (let i = 0; i < 5; i++) if (w[i] === g.answer[i]) { res[i] = '🟩'; left[i] = null }
      for (let i = 0; i < 5; i++) if (res[i] === '⬛' && left.includes(w[i])) { res[i] = '🟨'; left[left.indexOf(w[i])] = null }
      g.rows.push(`${res.join('')} ${w.toUpperCase()}`)
      if (w === g.answer) { active.delete(ctx.from); reward(ctx, g.reward + (6 - g.rows.length) * 100); return ctx.reply(`${g.rows.join('\n')}\n${box(ctx, 'Menang!', [['Percobaan', `${g.rows.length}/6`], ['Hadiah', `Rp${idr(g.reward + (6 - g.rows.length) * 100)}`]])}`) }
      if (g.rows.length >= 6) { active.delete(ctx.from); return ctx.reply(`${g.rows.join('\n')}\n${box(ctx, 'Kalah', [['Katanya', g.answer]])}`) }
      await ctx.reply(`${g.rows.join('\n')}\n${ctx.f(`⛧ Sisa ${6 - g.rows.length} kesempatan`)}`)
    }
  },
  {
    name: 'ttt', aliases: ['tictactoe', 'xo'], groupOnly: true, desc: 'Tic Tac Toe 2 pemain: .ttt @lawan → .ttt 5 (langkah)',
    async run(ctx) {
      const { targetOf } = await import('../../lib/inti/kit.js')
      const { digits } = await import('../../lib/inti/utils.js')
      const me = digits(ctx.senderPn || ctx.sender)
      const g = ttt.get(ctx.from)
      const a = (ctx.args[0] || '').toLowerCase()
      if (a === 'stop') { ttt.delete(ctx.from); return ctx.reply(box(ctx, 'Tic Tac Toe', [['Status', 'permainan dihentikan']])) }
      if (g && /^[1-9]$/.test(a)) {
        const turn = g.turn === 'X' ? g.x : g.o
        if (me !== turn) return ctx.fail(`♛ Bukan giliranmu. Giliran @${turn}`)
        const i = +a - 1
        if (g.b[i]) return ctx.fail('♛ Kotak itu sudah terisi.')
        g.b[i] = g.turn === 'X' ? '❌' : '⭕'
        const w = winner(g.b)
        if (w) {
          ttt.delete(ctx.from)
          if (w !== 'seri') reward(ctx, 500)
          return ctx.sock.sendMessage(ctx.from, { text: `${show(g.b)}\n${ctx.f(w === 'seri' ? '♛ Hasilnya seri' : `♛ Pemenang · @${me} (+Rp500)`)}`, mentions: [`${me}@s.whatsapp.net`] }, { quoted: ctx.m })
        }
        g.turn = g.turn === 'X' ? 'O' : 'X'
        const next = g.turn === 'X' ? g.x : g.o
        return ctx.sock.sendMessage(ctx.from, { text: `${show(g.b)}\n${ctx.f('⛧ Giliran ·')} @${next} ${g.turn === 'X' ? '❌' : '⭕'}`, mentions: [`${next}@s.whatsapp.net`] }, { quoted: ctx.m })
      }
      if (g) return ctx.fail('♛ Sudah ada permainan. Langkah: .ttt 1–9 · berhenti: .ttt stop')
      const t = targetOf(ctx)
      const foe = digits(t)
      if (!foe || foe === me) return usage(ctx, 'ttt', 'ttt @lawan  (atau reply pesan lawan)')
      ttt.set(ctx.from, { x: me, o: foe, turn: 'X', b: Array(9).fill(''), at: Date.now() })
      setTimeout(() => { const cur = ttt.get(ctx.from); if (cur && Date.now() - cur.at > 10 * 60_000) ttt.delete(ctx.from) }, 10 * 60_000 + 1000).unref()
      await ctx.sock.sendMessage(ctx.from, { text: `${ctx.f('♛ Tic Tac Toe ♛')}\n${show(Array(9).fill(''))}\n@${me} ❌ vs @${foe} ⭕\n${ctx.f('⛧ Giliran pertama ·')} @${me}\n${ctx.f('⛧ Langkah ·')} ${ctx.prefix}ttt 5`, mentions: [`${me}@s.whatsapp.net`, `${foe}@s.whatsapp.net`] }, { quoted: ctx.m })
    }
  }
]
