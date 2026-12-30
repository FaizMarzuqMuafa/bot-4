// Lucius MD - zammsdev | Menu Tools: hitung-hitungan & konversi
import crypto from 'crypto'
import { box, usage, rand, pick, idr } from '../../lib/inti/kit.js'

// ---- kalkulator aman (tanpa eval): + - * / % ^ ( ) dan fungsi umum ----
const FN = { sqrt: Math.sqrt, abs: Math.abs, sin: Math.sin, cos: Math.cos, tan: Math.tan, log: Math.log10, ln: Math.log, round: Math.round, floor: Math.floor, ceil: Math.ceil, exp: Math.exp }
const CONST = { pi: Math.PI, e: Math.E }
export function calc(src) {
  const s = src.toLowerCase().replace(/×/g, '*').replace(/÷/g, '/').replace(/,/g, '.').replace(/\s+/g, '')
  let i = 0
  const peek = () => s[i]
  const num = () => {
    const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/.exec(s.slice(i))
    if (m) { i += m[0].length; return parseFloat(m[0]) }
    const id = /^[a-z]+/.exec(s.slice(i))?.[0]
    if (!id) throw new Error('ekspresi tidak valid')
    i += id.length
    if (id in CONST) return CONST[id]
    if (id in FN) { if (peek() !== '(') throw new Error(`${id} butuh tanda kurung`); i++; const v = expr(); if (peek() !== ')') throw new Error('kurung tidak ditutup'); i++; return FN[id](v) }
    throw new Error(`"${id}" tidak dikenal`)
  }
  const unary = () => { if (peek() === '-') { i++; return -unary() } if (peek() === '+') { i++; return unary() } if (peek() === '(') { i++; const v = expr(); if (peek() !== ')') throw new Error('kurung tidak ditutup'); i++; return v } return num() }
  const pow = () => { const b = unary(); if (peek() === '^') { i++; return b ** pow() } return b }
  const term = () => { let v = pow(); while (peek() === '*' || peek() === '/' || peek() === '%') { const o = s[i++]; const r = pow(); v = o === '*' ? v * r : o === '/' ? v / r : v % r } return v }
  const expr = () => { let v = term(); while (peek() === '+' || peek() === '-') { const o = s[i++]; const r = term(); v = o === '+' ? v + r : v - r } return v }
  const out = expr()
  if (i < s.length) throw new Error('ekspresi tidak valid')
  if (!Number.isFinite(out)) throw new Error('hasil tidak terhingga')
  return out
}

// ---- satuan ----
const UNIT = {
  panjang: { mm: 0.001, cm: 0.01, m: 1, km: 1000, inch: 0.0254, ft: 0.3048, yard: 0.9144, mil: 1609.344 },
  berat: { mg: 1e-6, g: 0.001, kg: 1, ton: 1000, oz: 0.0283495, lb: 0.453592 },
  data: { b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3, tb: 1024 ** 4 },
  waktu: { detik: 1, menit: 60, jam: 3600, hari: 86400, minggu: 604800 }
}
const TEMP = {
  c: { to: (v) => v, from: (v) => v }, f: { to: (v) => ((v - 32) * 5) / 9, from: (v) => (v * 9) / 5 + 32 },
  k: { to: (v) => v - 273.15, from: (v) => v + 273.15 }
}
export function convert(val, from, to) {
  from = from.toLowerCase(); to = to.toLowerCase()
  if (from in TEMP && to in TEMP) return TEMP[to].from(TEMP[from].to(val))
  for (const g of Object.values(UNIT)) if (from in g && to in g) return (val * g[from]) / g[to]
  throw new Error('satuan tidak dikenal / beda jenis')
}
const fmt = (n) => (Math.abs(n) >= 1e9 || (Math.abs(n) < 1e-4 && n !== 0) ? n.toExponential(4) : String(Math.round(n * 1e6) / 1e6))

const parseDate = (t) => {
  const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(String(t).trim())
  if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]))
  const d = new Date(t)
  return isNaN(d) ? null : d
}
const DAYS = 86400000

export default [
  {
    name: 'hitung', aliases: ['calc', 'kalkulator', 'kal'], desc: 'Kalkulator (+ - * / % ^ sqrt sin cos log pi)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'hitung', 'hitung (12+8)*3/2 + sqrt(81)')
      try { await ctx.reply(box(ctx, 'Kalkulator', [['Soal', ctx.text], ['Hasil', fmt(calc(ctx.text))]])) } catch (e) { await ctx.fail(`♛ Gagal · ${e.message}`) }
    }
  },
  {
    name: 'konversi', aliases: ['convert', 'ubah'], desc: 'Konversi satuan (panjang, berat, suhu, data, waktu)',
    async run(ctx) {
      const [v, a, b] = ctx.args
      if (!b || isNaN(Number(v))) return usage(ctx, 'konversi', 'konversi 10 km mil  |  konversi 100 c f  |  konversi 2 gb mb')
      try { await ctx.reply(box(ctx, 'Konversi', [[`${v} ${a}`, `${fmt(convert(Number(v), a, b))} ${b}`]])) } catch (e) { await ctx.fail(`♛ Gagal · ${e.message}\n⛧ Satuan · ${Object.values(UNIT).flatMap(Object.keys).join(' ')} c f k`) }
    }
  },
  {
    name: 'bmi', desc: 'Indeks massa tubuh',
    async run(ctx) {
      const kg = Number(ctx.args[0]), cm = Number(ctx.args[1])
      if (!(kg > 0 && cm > 0)) return usage(ctx, 'bmi', 'bmi 60 170  (berat kg, tinggi cm)')
      const v = kg / (cm / 100) ** 2
      const k = v < 18.5 ? 'Kurus' : v < 25 ? 'Normal' : v < 30 ? 'Gemuk' : 'Obesitas'
      await ctx.reply(box(ctx, 'BMI', [['Nilai', v.toFixed(1)], ['Kategori', k], ['Berat ideal', `${(18.5 * (cm / 100) ** 2).toFixed(1)} – ${(24.9 * (cm / 100) ** 2).toFixed(1)} kg`]]))
    }
  },
  {
    name: 'kalori', aliases: ['bmr', 'tdee'], desc: 'Kebutuhan kalori harian',
    async run(ctx) {
      const [jk, kg, cm, umur, aktif = '2'] = ctx.args
      if (!['p', 'l', 'pria', 'wanita'].includes((jk || '').toLowerCase()) || !(+kg > 0 && +cm > 0 && +umur > 0)) return usage(ctx, 'kalori', 'kalori l 65 170 25 2  (l/p, kg, cm, umur, aktivitas 1–5)')
      const pria = ['l', 'pria'].includes(jk.toLowerCase())
      const bmr = 10 * +kg + 6.25 * +cm - 5 * +umur + (pria ? 5 : -161)
      const f = [1.2, 1.375, 1.55, 1.725, 1.9][Math.min(Math.max(+aktif, 1), 5) - 1]
      await ctx.reply(box(ctx, 'Kalori', [['BMR', `${Math.round(bmr)} kkal`], ['Kebutuhan harian', `${Math.round(bmr * f)} kkal`], ['Turun berat', `${Math.round(bmr * f - 500)} kkal`], ['Naik berat', `${Math.round(bmr * f + 500)} kkal`]]))
    }
  },
  {
    name: 'umur', aliases: ['usia'], desc: 'Hitung umur dari tanggal lahir',
    async run(ctx) {
      const d = parseDate(ctx.text)
      if (!d) return usage(ctx, 'umur', 'umur 17-08-2000')
      const now = new Date()
      let y = now.getUTCFullYear() - d.getUTCFullYear(), mo = now.getUTCMonth() - d.getUTCMonth(), da = now.getUTCDate() - d.getUTCDate()
      if (da < 0) { mo--; da += new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0)).getUTCDate() }
      if (mo < 0) { y--; mo += 12 }
      const next = new Date(Date.UTC(now.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
      if (next < now) next.setUTCFullYear(next.getUTCFullYear() + 1)
      await ctx.reply(box(ctx, 'Umur', [['Umur', `${y} tahun ${mo} bulan ${da} hari`], ['Total hari', idr(Math.floor((now - d) / DAYS))], ['Ulang tahun lagi', `${Math.ceil((next - now) / DAYS)} hari`]]))
    }
  },
  {
    name: 'selisih', aliases: ['selisihhari'], desc: 'Selisih dua tanggal',
    async run(ctx) {
      const a = parseDate(ctx.args[0]), b = parseDate(ctx.args[1] || new Date().toISOString().slice(0, 10))
      if (!a || !b) return usage(ctx, 'selisih', 'selisih 01-01-2026 31-12-2026')
      const dd = Math.round(Math.abs(b - a) / DAYS)
      await ctx.reply(box(ctx, 'Selisih Tanggal', [['Hari', idr(dd)], ['Minggu', (dd / 7).toFixed(1)], ['Bulan', (dd / 30.44).toFixed(1)], ['Tahun', (dd / 365.25).toFixed(2)]]))
    }
  },
  {
    name: 'hitungmundur', aliases: ['countdown'], desc: 'Hari menuju sebuah tanggal',
    async run(ctx) {
      const d = parseDate(ctx.args[0])
      if (!d) return usage(ctx, 'hitungmundur', 'hitungmundur 25-12-2026')
      const diff = d - Date.now()
      await ctx.reply(box(ctx, 'Hitung Mundur', [[diff >= 0 ? 'Tinggal' : 'Sudah lewat', `${Math.abs(Math.ceil(diff / DAYS))} hari`]]))
    }
  },
  {
    name: 'persen', desc: 'Hitung persentase',
    async run(ctx) {
      const [a, b] = ctx.args.map(Number)
      if (!Number.isFinite(a) || !Number.isFinite(b)) return usage(ctx, 'persen', 'persen 20 150  (20% dari 150)')
      await ctx.reply(box(ctx, 'Persen', [[`${a}% dari ${b}`, fmt((a / 100) * b)], [`${a} dari ${b} adalah`, b ? fmt((a / b) * 100) + '%' : '-']]))
    }
  },
  {
    name: 'diskon', desc: 'Harga setelah diskon',
    async run(ctx) {
      const h = Number(ctx.args[0]?.replace(/\./g, '')), d = Number(ctx.args[1])
      if (!(h > 0) || !(d >= 0)) return usage(ctx, 'diskon', 'diskon 250000 30')
      await ctx.reply(box(ctx, 'Diskon', [['Harga', `Rp${idr(h)}`], ['Potongan', `Rp${idr(Math.round((h * d) / 100))}`], ['Bayar', `Rp${idr(Math.round(h * (1 - d / 100)))}`]]))
    }
  },
  {
    name: 'bagirata', aliases: ['patungan'], desc: 'Bagi tagihan ke beberapa orang',
    async run(ctx) {
      const t = Number(ctx.args[0]?.replace(/\./g, '')), n = Number(ctx.args[1])
      if (!(t > 0) || !(n >= 1)) return usage(ctx, 'bagirata', 'bagirata 300000 4')
      await ctx.reply(box(ctx, 'Bagi Rata', [['Total', `Rp${idr(t)}`], ['Orang', n], ['Per orang', `Rp${idr(Math.ceil(t / n))}`]]))
    }
  },
  {
    name: 'warna', aliases: ['color'], desc: 'HEX ⇄ RGB ⇄ HSL',
    async run(ctx) {
      const t = ctx.text.replace('#', '')
      let r, g, b
      if (/^[0-9a-f]{6}$/i.test(t)) [r, g, b] = [0, 2, 4].map((i) => parseInt(t.slice(i, i + 2), 16))
      else if (/^[0-9a-f]{3}$/i.test(t)) [r, g, b] = [...t].map((c) => parseInt(c + c, 16))
      else { const m = ctx.text.match(/\d+/g); if (m?.length === 3 && m.every((x) => +x <= 255)) [r, g, b] = m.map(Number) }
      if (r == null) return usage(ctx, 'warna', 'warna #ff8800  |  warna 255 136 0')
      const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, l = (mx + mn) / 2, d = mx - mn
      const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
      const h = d === 0 ? 0 : mx === r / 255 ? (((g - b) / 255 / d) % 6) * 60 : mx === g / 255 ? ((b - r) / 255 / d + 2) * 60 : ((r - g) / 255 / d + 4) * 60
      await ctx.reply(box(ctx, 'Warna', [['HEX', '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')], ['RGB', `${r}, ${g}, ${b}`], ['HSL', `${Math.round((h + 360) % 360)}°, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%`]]))
    }
  },
  {
    name: 'acak', aliases: ['random', 'angka'], desc: 'Angka acak (min maks)',
    async run(ctx) {
      let [a, b] = ctx.args.map(Number)
      if (!Number.isFinite(a)) { a = 1; b = 100 } else if (!Number.isFinite(b)) { b = a; a = 1 }
      if (a > b) [a, b] = [b, a]
      await ctx.reply(box(ctx, 'Angka Acak', [[`${a} – ${b}`, rand(a, b)]]))
    }
  },
  {
    name: 'pilih', aliases: ['pilihan', 'choose'], desc: 'Pilih salah satu (pisah dengan | atau koma)',
    async run(ctx) {
      const opts = ctx.text.split(/\||,|\batau\b/i).map((x) => x.trim()).filter(Boolean)
      if (opts.length < 2) return usage(ctx, 'pilih', 'pilih makan nasi | makan mie | puasa')
      await ctx.reply(box(ctx, 'Pilihan Lucius', [['Pilihanku', pick(opts)]]))
    }
  },
  {
    name: 'uuid', desc: 'Buat UUID acak',
    async run(ctx) { await ctx.reply(box(ctx, 'UUID', [['v4', crypto.randomUUID()]])) }
  },
  {
    name: 'password', aliases: ['pass', 'sandi'], desc: 'Buat kata sandi kuat (panjang 8–64)',
    async run(ctx) {
      const n = Math.min(Math.max(Number(ctx.args[0]) || 16, 8), 64)
      const set = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*-_'
      let p = ''
      while (p.length < n) p += set[crypto.randomInt(set.length)]
      await ctx.reply(box(ctx, 'Kata Sandi', [['Hasil', p], ['Panjang', n]]))
    }
  },
  {
    name: 'timestamp', aliases: ['unix', 'epoch'], desc: 'Waktu ⇄ Unix timestamp',
    async run(ctx) {
      const t = ctx.text.trim()
      if (/^\d{9,13}$/.test(t)) {
        const d = new Date(t.length <= 10 ? +t * 1000 : +t)
        return ctx.reply(box(ctx, 'Timestamp', [['WIB', d.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })], ['UTC', d.toISOString()]]))
      }
      const d = t ? new Date(t) : new Date()
      if (isNaN(d)) return usage(ctx, 'timestamp', 'timestamp 1766000000  |  timestamp 2026-12-25 10:00')
      await ctx.reply(box(ctx, 'Timestamp', [['Detik', Math.floor(d / 1000)], ['Milidetik', +d]]))
    }
  },
  {
    name: 'jamdunia', aliases: ['jam', 'worldtime'], desc: 'Jam di kota-kota dunia',
    async run(ctx) {
      const Z = { Jakarta: 'Asia/Jakarta', Makassar: 'Asia/Makassar', Jayapura: 'Asia/Jayapura', Singapura: 'Asia/Singapore', Tokyo: 'Asia/Tokyo', Seoul: 'Asia/Seoul', Dubai: 'Asia/Dubai', Mekkah: 'Asia/Riyadh', Istanbul: 'Europe/Istanbul', London: 'Europe/London', Paris: 'Europe/Paris', 'New York': 'America/New_York', 'Los Angeles': 'America/Los_Angeles', Sydney: 'Australia/Sydney' }
      const want = ctx.text.toLowerCase()
      const rows = Object.entries(Z).filter(([k]) => !want || k.toLowerCase().includes(want)).map(([k, z]) => [k, new Date().toLocaleString('id-ID', { timeZone: z, hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short', hour12: false })])
      if (!rows.length) return usage(ctx, 'jamdunia', 'jamdunia tokyo')
      await ctx.reply(box(ctx, 'Jam Dunia', rows))
    }
  }
]
