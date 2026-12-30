// Lucius MD - zammsdev | Menu Tools: olah teks
import crypto from 'crypto'
import { box, usage, textOrQuoted } from '../../lib/inti/kit.js'

const MORSE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', '/': '-..-.', '@': '.--.-.' }
const UNMORSE = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]))
const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
const SATUAN = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas']

export function terbilang(n) {
  n = Math.floor(n)
  if (n < 0) return 'minus ' + terbilang(-n)
  if (n < 12) return SATUAN[n] || 'nol'
  if (n < 20) return terbilang(n - 10) + ' belas'
  if (n < 100) return terbilang(Math.floor(n / 10)) + ' puluh' + (n % 10 ? ' ' + terbilang(n % 10) : '')
  if (n < 200) return 'seratus' + (n - 100 ? ' ' + terbilang(n - 100) : '')
  if (n < 1000) return terbilang(Math.floor(n / 100)) + ' ratus' + (n % 100 ? ' ' + terbilang(n % 100) : '')
  if (n < 2000) return 'seribu' + (n - 1000 ? ' ' + terbilang(n - 1000) : '')
  const unit = [[1e12, 'triliun'], [1e9, 'miliar'], [1e6, 'juta'], [1e3, 'ribu']]
  for (const [v, name] of unit) if (n >= v) return terbilang(Math.floor(n / v)) + ' ' + name + (n % v ? ' ' + terbilang(n % v) : '')
  return String(n)
}
export const toRoman = (n) => ROMAN.reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v } return s }, '')
export const fromRoman = (s) => { let n = 0; const m = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }; s = s.toUpperCase(); for (let i = 0; i < s.length; i++) { const a = m[s[i]], b = m[s[i + 1]]; if (!a) return NaN; n += b > a ? -a : a } return n }

// helper: command yang cuma "teks masuk -> teks keluar"
const text1 = (name, desc, fn, aliases = []) => ({
  name, aliases, desc,
  async run(ctx) {
    const t = textOrQuoted(ctx)
    if (!t) return usage(ctx, name, `${name} Lucius MD`)
    let out
    try { out = fn(t) } catch (e) { return ctx.fail(`♛ Gagal · ${e.message}`) }
    await ctx.reply(`${ctx.f(`♛ ${name} ♛`)}\n${out}`)
  }
})

export default [
  text1('base64', 'Teks ke Base64', (t) => Buffer.from(t).toString('base64'), ['b64', 'enbase64']),
  text1('unbase64', 'Base64 ke teks', (t) => { if (!/^[A-Za-z0-9+/=\s_-]+$/.test(t)) throw new Error('bukan base64'); return Buffer.from(t, 'base64').toString('utf-8') }, ['debase64', 'ub64']),
  text1('biner', 'Teks ke biner', (t) => [...Buffer.from(t)].map((b) => b.toString(2).padStart(8, '0')).join(' '), ['binary', 'ebinary']),
  text1('unbiner', 'Biner ke teks', (t) => { const parts = t.replace(/[^01\s]/g, '').split(/\s+/).filter(Boolean); if (!parts.length) throw new Error('bukan biner'); return Buffer.from(parts.map((b) => parseInt(b, 2))).toString('utf-8') }, ['unbinary', 'dbinary']),
  text1('hex', 'Teks ke heksadesimal', (t) => Buffer.from(t).toString('hex')),
  text1('unhex', 'Heksadesimal ke teks', (t) => { const h = t.replace(/\s|0x/g, ''); if (!/^([0-9a-f]{2})+$/i.test(h)) throw new Error('bukan hex'); return Buffer.from(h, 'hex').toString('utf-8') }),
  text1('urlencode', 'Encode teks untuk URL', (t) => encodeURIComponent(t)),
  text1('urldecode', 'Decode teks URL', (t) => decodeURIComponent(t)),
  text1('rot13', 'Sandi ROT13', (t) => t.replace(/[a-z]/gi, (c) => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode(((c.charCodeAt(0) - b + 13) % 26) + b) })),
  text1('balik', 'Balik urutan teks', (t) => [...t].reverse().join(''), ['reverse', 'fliptext']),
  text1('besar', 'HURUF BESAR', (t) => t.toUpperCase(), ['upper', 'kapital']),
  text1('kecil', 'huruf kecil', (t) => t.toLowerCase(), ['lower']),
  text1('judul', 'Huruf Awal Besar', (t) => t.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()), ['titlecase']),
  text1('alay', 'tEkS sPoNgEbOb', (t) => [...t].map((c, i) => (i % 2 ? c.toLowerCase() : c.toUpperCase())).join(''), ['mocking', 'spongebob']),
  text1('slug', 'Teks jadi-slug-url', (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')),
  text1('morse', 'Teks ke kode Morse', (t) => [...t.toLowerCase()].map((c) => (c === ' ' ? '/' : MORSE[c] || '')).filter(Boolean).join(' ')),
  text1('unmorse', 'Kode Morse ke teks', (t) => t.trim().split(/\s+/).map((c) => (c === '/' ? ' ' : UNMORSE[c] || '?')).join('')),
  text1('romawi', 'Angka ke romawi (atau sebaliknya)', (t) => {
    const s = t.trim()
    if (/^\d+$/.test(s)) { const n = Number(s); if (n < 1 || n > 3999) throw new Error('rentang 1–3999'); return toRoman(n) }
    const n = fromRoman(s); if (!n) throw new Error('angka romawi tidak valid'); return String(n)
  }, ['roman']),
  text1('terbilang', 'Angka jadi kata', (t) => { const n = Number(t.replace(/[.,\s]/g, '')); if (!Number.isFinite(n) || Math.abs(n) > 999e12) throw new Error('angka tidak valid / terlalu besar'); return terbilang(n) }),
  text1('hash', 'MD5 / SHA1 / SHA256 / SHA512 sekaligus', (t) => ['md5', 'sha1', 'sha256', 'sha512'].map((a) => `⛧ ${a} · ${crypto.createHash(a).update(t).digest('hex')}`).join('\n'), ['sha256', 'md5']),
  {
    name: 'hitungkata', aliases: ['count', 'wc'], desc: 'Hitung huruf, kata, baris',
    async run(ctx) {
      const t = textOrQuoted(ctx)
      if (!t) return usage(ctx, 'hitungkata', 'hitungkata teks yang mau dihitung')
      await ctx.reply(box(ctx, 'Hitung Teks', [['Huruf', t.length], ['Tanpa spasi', t.replace(/\s/g, '').length], ['Kata', t.trim().split(/\s+/).length], ['Baris', t.split('\n').length]]))
    }
  },
  {
    name: 'rapikan', aliases: ['unik', 'urut'], desc: 'Urutkan baris & hapus duplikat',
    async run(ctx) {
      const t = textOrQuoted(ctx)
      if (!t) return usage(ctx, 'rapikan', 'rapikan (reply daftar baris)')
      const out = [...new Set(t.split('\n').map((l) => l.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id'))
      await ctx.reply(`${ctx.f('♛ Daftar Rapi ♛')}\n${out.join('\n')}`)
    }
  },
  {
    name: 'lorem', desc: 'Teks contoh (lorem ipsum)',
    async run(ctx) {
      const w = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua'.split(' ')
      const n = Math.min(Math.max(Number(ctx.args[0]) || 30, 5), 200)
      await ctx.reply(Array.from({ length: n }, (_, i) => w[(i * 7 + 3) % w.length]).join(' ') + '.')
    }
  }
]
