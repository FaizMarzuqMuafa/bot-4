// Lucius MD - zammsdev | Menu Tools: matematika, keuangan, kesehatan, kalender
import { box, usage, idr } from '../../lib/inti/kit.js'

// "1.000.000" = pemisah ribuan; "0.375" / "3.14" = desimal; "3,14" = desimal
const num = (s) => { const t = String(s ?? ''); return Number(/^-?\d{1,3}(\.\d{3}){2,}$/.test(t) ? t.replace(/\./g, '') : t.replace(',', '.')) }
const nums = (ctx) => ctx.text.split(/[\s,;]+/).filter(Boolean).map(num)
const f = (n, d = 4) => (Number.isInteger(n) ? String(n) : String(+n.toFixed(d)))
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a))
const fact = (n) => { let r = 1n; for (let i = 2n; i <= BigInt(n); i++) r *= i; return r }
const isPrime = (n) => { if (n < 2 || !Number.isInteger(n)) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true }

// helper: command berangka dengan syarat argumen
const calc = (name, desc, contoh, need, fn, aliases = []) => ({
  name, aliases, desc,
  async run(ctx) {
    const a = nums(ctx)
    if (a.length < need || a.some((x) => !Number.isFinite(x))) return usage(ctx, name, `${name} ${contoh}`)
    let rows
    try { rows = fn(a, ctx) } catch (e) { return ctx.fail(`♛ Gagal · ${e.message}`) }
    await ctx.reply(box(ctx, name, rows))
  }
})
const MONTH = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

export default [
  calc('faktorial', 'n!', '10', 1, ([n]) => { if (n < 0 || n > 500 || !Number.isInteger(n)) throw new Error('n bulat 0–500'); const r = fact(n).toString(); return [['n', n], ['n!', r.length > 60 ? `${r.slice(0, 40)}… (${r.length} digit)` : r]] }, ['fakt']),
  calc('fibonacci', 'Suku ke-n deret Fibonacci', '20', 1, ([n]) => { if (n < 0 || n > 1000 || !Number.isInteger(n)) throw new Error('n bulat 0–1000'); let a = 0n, b = 1n; for (let i = 0; i < n; i++) [a, b] = [b, a + b]; const s = a.toString(); const seq = [0, 1]; for (let i = 2; i < 12; i++) seq.push(seq[i - 1] + seq[i - 2]); return [['F(n)', s.length > 60 ? s.slice(0, 40) + '…' : s], ['Awal deret', seq.join(', ')]] }, ['fib']),
  calc('prima', 'Cek bilangan prima / daftar prima s.d. n', '97', 1, ([n]) => { if (n > 1e12) throw new Error('maksimal 1.000.000.000.000'); const p = isPrime(n); const list = []; for (let i = 2; i <= Math.min(n, 200) && list.length < 30; i++) if (isPrime(i)) list.push(i); return [['Angka', idr(n)], ['Prima?', p ? 'ya' : 'bukan'], n <= 200 && ['Prima ≤ n', list.join(', ')]] }, ['isprime']),
  calc('faktorprima', 'Faktorisasi prima', '360', 1, ([n]) => { if (n < 2 || n > 1e12 || !Number.isInteger(n)) throw new Error('bulat 2–1e12'); const out = {}; let x = n; for (let d = 2; d * d <= x; d++) while (x % d === 0) { out[d] = (out[d] || 0) + 1; x /= d } if (x > 1) out[x] = (out[x] || 0) + 1; return [['Angka', idr(n)], ['Faktor', Object.entries(out).map(([p, e]) => (e > 1 ? `${p}^${e}` : p)).join(' × ')]] }, ['faktorisasi']),
  calc('fpb', 'Faktor persekutuan terbesar', '48 36 60', 2, (a) => [['Angka', a.join(', ')], ['FPB', a.reduce(gcd)]], ['gcd']),
  calc('kpk', 'Kelipatan persekutuan terkecil', '4 6 10', 2, (a) => [['Angka', a.join(', ')], ['KPK', a.reduce((x, y) => (x * y) / gcd(x, y))]], ['lcm']),
  calc('akar', 'Akar pangkat n: akar <angka> [n=2]', '144 2', 1, ([x, n = 2]) => [['Akar', `${n === 2 ? '√' : n + '√'}${x}`], ['Hasil', f(x ** (1 / n))]], ['sqrt']),
  calc('pangkat', 'Pangkat: pangkat <basis> <eksponen>', '2 10', 2, ([a, b]) => [[`${a}^${b}`, f(a ** b)]], ['power']),
  calc('logaritma', 'Logaritma: logaritma <angka> [basis=10]', '1000 10', 1, ([x, b = 10]) => [[`log${b}(${x})`, f(Math.log(x) / Math.log(b))], ['ln', f(Math.log(x))]], ['log']),
  calc('kuadrat', 'Selesaikan ax²+bx+c=0', '1 -3 2', 3, ([a, b, c]) => { if (!a) throw new Error('a tidak boleh 0'); const d = b * b - 4 * a * c; const r = d >= 0 ? [(-b + Math.sqrt(d)) / (2 * a), (-b - Math.sqrt(d)) / (2 * a)].map((x) => f(x)) : [`${f(-b / (2 * a))} ± ${f(Math.sqrt(-d) / (2 * a))}i`]; return [['Persamaan', `${a}x² + ${b}x + ${c} = 0`], ['Diskriminan', d], ['Akar', r.join(' dan ')]] }, ['persamaankuadrat', 'abc']),
  calc('datastat', 'Rata-rata, median, modus, simpangan baku', '4 8 15 16 23 42', 1, (a) => { const s = [...a].sort((x, y) => x - y), n = s.length, mean = s.reduce((x, y) => x + y, 0) / n, med = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; const c = {}; s.forEach((x) => (c[x] = (c[x] || 0) + 1)); const mx = Math.max(...Object.values(c)); const sd = Math.sqrt(s.reduce((x, y) => x + (y - mean) ** 2, 0) / n); return [['Data', n], ['Jumlah', f(s.reduce((x, y) => x + y, 0))], ['Rata-rata', f(mean)], ['Median', f(med)], ['Modus', mx > 1 ? Object.keys(c).filter((k) => c[k] === mx).join(', ') : 'tidak ada'], ['Min / Maks', `${s[0]} / ${s[n - 1]}`], ['Simpangan baku', f(sd)]] }, ['stat', 'rata', 'median']),
  calc('permutasi', 'nPr: permutasi', '10 3', 2, ([n, r]) => { if (r > n || n > 170) throw new Error('syarat: r ≤ n ≤ 170'); return [[`${n}P${r}`, (fact(n) / fact(n - r)).toString()]] }, ['npr']),
  calc('kombinasi', 'nCr: kombinasi', '10 3', 2, ([n, r]) => { if (r > n || n > 170) throw new Error('syarat: r ≤ n ≤ 170'); return [[`${n}C${r}`, (fact(n) / (fact(r) * fact(n - r))).toString()]] }, ['ncr']),
  calc('pecahan', 'Desimal jadi pecahan', '0.375', 1, ([x]) => { let h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = x; for (let i = 0; i < 20; i++) { const a = Math.floor(b); [h1, h0] = [a * h1 + h0, h1]; [k1, k0] = [a * k1 + k0, k1]; if (Math.abs(x - h1 / k1) < 1e-9) break; b = 1 / (b - a) } return [['Desimal', x], ['Pecahan', `${h1}/${k1}`], ['Persen', `${f(x * 100)}%`]] }, ['desimalkepecahan']),
  calc('deretaritmetika', 'Deret aritmetika: a beda n', '2 3 10', 3, ([a, b, n]) => [['Suku ke-n', f(a + (n - 1) * b)], ['Jumlah n suku', f((n / 2) * (2 * a + (n - 1) * b))]], ['aritmetika']),
  calc('deretgeometri', 'Deret geometri: a rasio n', '2 3 6', 3, ([a, r, n]) => [['Suku ke-n', f(a * r ** (n - 1))], ['Jumlah n suku', f(r === 1 ? a * n : (a * (r ** n - 1)) / (r - 1))]], ['geometri']),
  calc('lingkaran', 'Luas & keliling lingkaran (jari-jari)', '7', 1, ([r]) => [['Luas', f(Math.PI * r * r)], ['Keliling', f(2 * Math.PI * r)], ['Diameter', f(2 * r)]]),
  calc('persegi', 'Luas & keliling persegi (sisi)', '5', 1, ([s]) => [['Luas', f(s * s)], ['Keliling', f(4 * s)], ['Diagonal', f(s * Math.SQRT2)]]),
  calc('persegipanjang', 'Luas & keliling persegi panjang', '8 5', 2, ([p, l]) => [['Luas', f(p * l)], ['Keliling', f(2 * (p + l))], ['Diagonal', f(Math.hypot(p, l))]], ['pp']),
  calc('segitiga', 'Luas segitiga dari 3 sisi (Heron) atau alas+tinggi', '3 4 5', 2, (a) => { if (a.length === 2) return [['Luas', f((a[0] * a[1]) / 2)]]; const [x, y, z] = a, s = (x + y + z) / 2, L = Math.sqrt(s * (s - x) * (s - y) * (s - z)); if (!(L > 0)) throw new Error('sisi tidak membentuk segitiga'); return [['Luas', f(L)], ['Keliling', f(x + y + z)]] }),
  calc('trapesium', 'Luas trapesium: sisi sejajar a b, tinggi t', '6 10 4', 3, ([a, b, t]) => [['Luas', f(((a + b) * t) / 2)]]),
  calc('tabung', 'Volume & luas tabung (r t)', '7 10', 2, ([r, t]) => [['Volume', f(Math.PI * r * r * t)], ['Luas permukaan', f(2 * Math.PI * r * (r + t))]]),
  calc('bolageo', 'Volume & luas bola (r)', '7', 1, ([r]) => [['Volume', f((4 / 3) * Math.PI * r ** 3)], ['Luas permukaan', f(4 * Math.PI * r * r)]], ['sphere']),
  calc('kerucut', 'Volume & luas kerucut (r t)', '3 4', 2, ([r, t]) => { const s = Math.hypot(r, t); return [['Garis pelukis', f(s)], ['Volume', f((Math.PI * r * r * t) / 3)], ['Luas permukaan', f(Math.PI * r * (r + s))]] }),
  calc('kubus', 'Volume & luas kubus (sisi)', '4', 1, ([s]) => [['Volume', f(s ** 3)], ['Luas permukaan', f(6 * s * s)], ['Diagonal ruang', f(s * Math.sqrt(3))]]),
  calc('balok', 'Volume & luas balok (p l t)', '5 4 3', 3, ([p, l, t]) => [['Volume', f(p * l * t)], ['Luas permukaan', f(2 * (p * l + p * t + l * t))], ['Diagonal ruang', f(Math.sqrt(p * p + l * l + t * t))]]),
  calc('pythagoras', 'Sisi miring dari dua sisi siku-siku', '3 4', 2, ([a, b]) => [['Sisi miring', f(Math.hypot(a, b))]], ['pytha']),
  calc('kecepatan', 'Kecepatan = jarak / waktu (km, jam)', '120 2', 2, ([s, t]) => [['Kecepatan', `${f(s / t)} km/jam`], ['Dalam m/s', f((s / t) / 3.6)]]),
  calc('persenkenaikan', 'Persentase naik/turun: lama baru', '80000 100000', 2, ([a, b]) => [['Selisih', f(b - a)], [b >= a ? 'Naik' : 'Turun', `${f(Math.abs(((b - a) / a) * 100), 2)}%`]]),
  calc('bunga', 'Bunga tunggal & majemuk: pokok %/tahun tahun', '10000000 5 3', 3, ([p, r, t]) => [['Bunga tunggal', `Rp${idr(Math.round(p * (r / 100) * t))}`], ['Majemuk (tahunan)', `Rp${idr(Math.round(p * (1 + r / 100) ** t))}`], ['Selisih', `Rp${idr(Math.round(p * (1 + r / 100) ** t - p * (1 + (r / 100) * t)))}`]]),
  calc('cicilan', 'Cicilan per bulan (anuitas): pinjaman %/tahun bulan', '100000000 10 24', 3, ([p, r, n]) => { const i = r / 1200, m = i ? (p * i) / (1 - (1 + i) ** -n) : p / n; return [['Cicilan/bulan', `Rp${idr(Math.round(m))}`], ['Total bayar', `Rp${idr(Math.round(m * n))}`], ['Total bunga', `Rp${idr(Math.round(m * n - p))}`]] }, ['kpr', 'kredit']),
  calc('ppn', 'PPN 11%: harga (netto)', '1000000', 1, ([h]) => [['Harga', `Rp${idr(h)}`], ['PPN 11%', `Rp${idr(Math.round(h * 0.11))}`], ['Total', `Rp${idr(Math.round(h * 1.11))}`], ['Jika harga sudah termasuk PPN, dasar', `Rp${idr(Math.round(h / 1.11))}`]]),
  calc('laba', 'Untung/rugi: modal jual', '50000 65000', 2, ([m, j]) => [[j >= m ? 'Untung' : 'Rugi', `Rp${idr(Math.abs(j - m))}`], ['Persentase', `${f(Math.abs(((j - m) / m) * 100), 2)}%`]], ['untungrugi']),
  calc('zakatmal', 'Zakat maal 2,5%: total harta (nisab ±85 gr emas)', '150000000 1200000', 1, ([h, emas = 1200000]) => { const nisab = 85 * emas; return [['Nisab', `Rp${idr(nisab)}`], ['Wajib?', h >= nisab ? 'ya' : 'belum'], ['Zakat 2,5%', `Rp${idr(h >= nisab ? Math.round(h * 0.025) : 0)}`], ['Catatan', 'argumen ke-2 = harga emas/gram']] }, ['zakat']),
  calc('airminum', 'Kebutuhan air harian (kg)', '60', 1, ([kg]) => [['Per hari', `${f(kg * 0.033, 1)} liter`], ['Gelas 250 ml', Math.round((kg * 33) / 250)]], ['minum']),
  calc('beratideal', 'Berat ideal (tinggi cm) rumus Broca', '170', 1, ([cm]) => [['Pria', `${f((cm - 100) * 0.9, 1)} kg`], ['Wanita', `${f((cm - 100) * 0.85, 1)} kg`]], ['ideal']),
  calc('detakjantung', 'Zona detak jantung: umur', '25', 1, ([u]) => { const m = 220 - u; return [['Maks', `${m} bpm`], ['Pembakaran lemak (60–70%)', `${Math.round(m * 0.6)}–${Math.round(m * 0.7)}`], ['Aerobik (70–80%)', `${Math.round(m * 0.7)}–${Math.round(m * 0.8)}`], ['Intens (80–90%)', `${Math.round(m * 0.8)}–${Math.round(m * 0.9)}`]] }, ['hr', 'zonajantung']),
  calc('pacelari', 'Pace lari: jarak(km) waktu(menit)', '5 28', 2, ([km, mnt]) => { const p = mnt / km; return [['Pace', `${Math.floor(p)}:${String(Math.round((p % 1) * 60)).padStart(2, '0')} /km`], ['Kecepatan', `${f((km / mnt) * 60, 2)} km/jam`]] }, ['pace']),
  {
    name: 'tidur', aliases: ['siklustidur', 'sleep'], desc: 'Jam bangun/tidur ideal (siklus 90 menit): tidur 22:30',
    async run(ctx) {
      const m = /^(?:(tidur|bangun)\s+)?(\d{1,2})[:.](\d{2})$/i.exec(ctx.text.trim())
      if (!m) return usage(ctx, 'tidur', 'tidur 22:30  |  tidur bangun 05:30')
      const base = +m[2] * 60 + +m[3]
      const bangun = (m[1] || 'tidur').toLowerCase() === 'bangun'
      const out = [3, 4, 5, 6].map((c) => { const t = (((bangun ? base - c * 90 - 15 : base + c * 90 + 15) % 1440) + 1440) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')} (${c} siklus · ${c * 1.5} jam)` })
      await ctx.reply(box(ctx, bangun ? 'Tidur Paling Lambat' : 'Bangun Ideal', out.map((o, i) => [`Opsi ${i + 1}`, o]).concat([['Catatan', 'sudah termasuk 15 menit untuk terlelap']])))
    }
  },
  {
    name: 'kalender', aliases: ['calendar', 'cal'], desc: 'Kalender sebuah bulan: kalender 12 2026',
    async run(ctx) {
      const now = new Date()
      const mo = (Number(ctx.args[0]) || now.getMonth() + 1) - 1, y = Number(ctx.args[1]) || now.getFullYear()
      if (mo < 0 || mo > 11) return usage(ctx, 'kalender', 'kalender 12 2026')
      const first = new Date(Date.UTC(y, mo, 1)).getUTCDay(), days = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate()
      let g = 'Mg Sn Sl Rb Km Jm Sb\n' + '   '.repeat(first)
      for (let d = 1; d <= days; d++) { g += String(d).padStart(2) + ((first + d) % 7 === 0 ? '\n' : ' ') }
      await ctx.reply(`${ctx.f(`♛ ${MONTH[mo]} ${y} ♛`)}\n\`\`\`${g.trimEnd()}\`\`\``)
    }
  },
  {
    name: 'hijriah', aliases: ['hijri', 'tanggalhijriah'], desc: 'Tanggal Hijriah hari ini atau tanggal tertentu: hijriah 25-12-2026',
    async run(ctx) {
      const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(ctx.text.trim())
      const d = m ? new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], 12)) : new Date()
      const h = new Intl.DateTimeFormat('id-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d)
      await ctx.reply(box(ctx, 'Tanggal Hijriah', [['Masehi', d.toLocaleDateString('id-ID', { dateStyle: 'full', timeZone: 'UTC' })], ['Hijriah', h], ['Catatan', 'perhitungan Umm al-Qura; penetapan Kemenag bisa beda ±1 hari']]))
    }
  },
  {
    name: 'hariini', aliases: ['today', 'tanggal'], desc: 'Tanggal & minggu ke berapa',
    async run(ctx) {
      const d = new Date(), wib = new Date(d.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }))
      const start = new Date(wib.getFullYear(), 0, 1), doy = Math.floor((wib - start) / 864e5) + 1
      const wk = Math.ceil((doy + ((start.getDay() + 6) % 7)) / 7)
      const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
      await ctx.reply(box(ctx, 'Hari Ini', [['Tanggal', d.toLocaleDateString('id-ID', { dateStyle: 'full', timeZone: 'Asia/Jakarta' })], ['Hari ke', `${doy} dari ${leap(wib.getFullYear()) ? 366 : 365}`], ['Minggu ke', wk], ['Sisa hari tahun ini', (leap(wib.getFullYear()) ? 366 : 365) - doy], ['Kabisat', leap(wib.getFullYear()) ? 'ya' : 'bukan']]))
    }
  },
  {
    name: 'harikerja', aliases: ['workdays'], desc: 'Hitung hari kerja (Sen–Jum) antar tanggal: harikerja 01-12-2026 31-12-2026',
    async run(ctx) {
      const p = (s) => { const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s || ''); return m ? new Date(Date.UTC(+m[3], +m[2] - 1, +m[1])) : null }
      const a = p(ctx.args[0]), b = p(ctx.args[1])
      if (!a || !b) return usage(ctx, 'harikerja', 'harikerja 01-12-2026 31-12-2026')
      let w = 0, t = 0
      for (let d = new Date(Math.min(a, b)); d <= Math.max(a, b); d = new Date(+d + 864e5)) { t++; if (![0, 6].includes(d.getUTCDay())) w++ }
      await ctx.reply(box(ctx, 'Hari Kerja', [['Total hari', t], ['Hari kerja', w], ['Akhir pekan', t - w], ['Catatan', 'belum mengurangi libur nasional']]))
    }
  }
]
