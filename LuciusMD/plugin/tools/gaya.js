// Lucius MD - zammsdev | Menu Tools: gaya huruf, sandi, olah teks lanjutan
import crypto from 'crypto'
import { box, usage, textOrQuoted, pick, rand } from '../../lib/inti/kit.js'
import { smallCaps } from '../../lib/pesan/fancy.js'

const cp = (n) => String.fromCodePoint(n)
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', az = 'abcdefghijklmnopqrstuvwxyz'
// bangun peta huruf dari titik awal Unicode (+ pengecualian)
function alpha({ U, l, d, ex = {} }) {
  const m = {}
  for (let i = 0; i < 26; i++) { if (U != null) m[AZ[i]] = cp(U + i); if (l != null) m[az[i]] = cp(l + i) }
  if (d != null) for (let i = 0; i < 10; i++) m[String(i)] = cp(d + i)
  return Object.assign(m, ex)
}
const MAPS = {
  bold: alpha({ U: 0x1d400, l: 0x1d41a, d: 0x1d7ce }),
  italic: alpha({ U: 0x1d434, l: 0x1d44e, ex: { h: 'ℎ' } }),
  bolditalic: alpha({ U: 0x1d468, l: 0x1d482 }),
  script: alpha({ U: 0x1d49c, l: 0x1d4b6, ex: { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ' } }),
  boldscript: alpha({ U: 0x1d4d0, l: 0x1d4ea }),
  fraktur: alpha({ U: 0x1d504, l: 0x1d51e, ex: { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' } }),
  doublestruck: alpha({ U: 0x1d538, l: 0x1d552, d: 0x1d7d8, ex: { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' } }),
  sans: alpha({ U: 0x1d5a0, l: 0x1d5ba, d: 0x1d7e2 }),
  sansbold: alpha({ U: 0x1d5d4, l: 0x1d5ee, d: 0x1d7ec }),
  sansitalic: alpha({ U: 0x1d608, l: 0x1d622 }),
  mono: alpha({ U: 0x1d670, l: 0x1d68a, d: 0x1d7f6 }),
  circled: { ...alpha({ U: 0x24b6, l: 0x24d0 }), ...Object.fromEntries([...'123456789'].map((c, i) => [c, cp(0x2460 + i)])), 0: '⓪' },
  squared: alpha({ U: 0x1f130, l: 0x1f130 }),
  negsquared: alpha({ U: 0x1f170, l: 0x1f170 }),
  fullwidth: { ...alpha({ U: 0xff21, l: 0xff41, d: 0xff10 }), ' ': '\u3000' }
}
const UPSIDE = { a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z', 1: 'Ɩ', 2: 'ᄅ', 3: 'Ɛ', 4: 'ㄣ', 5: 'ϛ', 6: '9', 7: 'ㄥ', 8: '8', 9: '6', 0: '0', '.': '˙', ',': "'", '?': '¿', '!': '¡', '(': ')', ')': '(', '[': ']', ']': '[' }
const LEET = { a: '4', e: '3', i: '1', o: '0', s: '5', t: '7', b: '8', g: '9', l: '1', z: '2' }
const ZALGO = [...'̖̗̘̙̜̝̞̟̠̤̥̦̩̪̫̬̭̮̯̰̱̲̳̹̺̻̼͇͈͉͍͎̍̎̄̅̿̑̆̐͒͗͑̇̈̊͂̓̈͊͋͌̃̂̌͐̀́̋̏̒̓̔̽̉ͣͤͥͦͧͨͩͪͫͬͭͮͯ̾͛͆̚̕̚͜͟͢ͅ']
const mapText = (t, m) => [...t].map((c) => m[c] ?? c).join('')

export const STYLES = {
  bold: (t) => mapText(t, MAPS.bold), italic: (t) => mapText(t, MAPS.italic), bolditalic: (t) => mapText(t, MAPS.bolditalic),
  script: (t) => mapText(t, MAPS.script), boldscript: (t) => mapText(t, MAPS.boldscript), fraktur: (t) => mapText(t, MAPS.fraktur),
  doublestruck: (t) => mapText(t, MAPS.doublestruck), sans: (t) => mapText(t, MAPS.sans), sansbold: (t) => mapText(t, MAPS.sansbold),
  sansitalic: (t) => mapText(t, MAPS.sansitalic), mono: (t) => mapText(t, MAPS.mono), circled: (t) => mapText(t, MAPS.circled),
  squared: (t) => mapText(t.toUpperCase(), MAPS.squared), negsquared: (t) => mapText(t.toUpperCase(), MAPS.negsquared),
  fullwidth: (t) => mapText(t, MAPS.fullwidth), vaporwave: (t) => [...mapText(t, MAPS.fullwidth)].join(' '),
  smallcap: (t) => smallCaps(t.toLowerCase()), upsidedown: (t) => [...t.toLowerCase()].map((c) => UPSIDE[c] ?? c).reverse().join(''),
  coret: (t) => [...t].map((c) => c + '\u0336').join(''), garisbawah: (t) => [...t].map((c) => c + '\u0332').join(''),
  leet: (t) => [...t.toLowerCase()].map((c) => LEET[c] ?? c).join(''),
  zalgo: (t) => [...t].map((c) => c + Array.from({ length: rand(3, 8) }, () => pick(ZALGO)).join('')).join('')
}
const styleCmd = (name, desc, aliases = []) => ({
  name: `teks${name}`, aliases, desc,
  async run(ctx) {
    const t = textOrQuoted(ctx)
    if (!t) return usage(ctx, `teks${name}`, `teks${name} Lucius MD`)
    await ctx.reply(STYLES[name](t.slice(0, 500)))
  }
})

// ---- konversi kapitalisasi ----
const words = (t) => t.replace(/([a-z])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean)
const CASES = {
  snake: (t) => words(t).map((w) => w.toLowerCase()).join('_'),
  kebab: (t) => words(t).map((w) => w.toLowerCase()).join('-'),
  camel: (t) => words(t).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join(''),
  pascal: (t) => words(t).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(''),
  constant: (t) => words(t).map((w) => w.toUpperCase()).join('_'),
  kalimat: (t) => t.toLowerCase().replace(/(^\s*|[.!?]\s+)([a-z])/g, (_, a, b) => a + b.toUpperCase())
}
const caseCmd = (k, desc) => ({
  name: `huruf${k}`, aliases: [`${k}case`], desc,
  async run(ctx) {
    const t = textOrQuoted(ctx)
    if (!t) return usage(ctx, `huruf${k}`, `huruf${k} halo dunia indah`)
    await ctx.reply(`${ctx.f(`♛ ${k} ♛`)}\n${CASES[k](t)}`)
  }
})

// ---- sandi ----
const shift = (t, n) => t.replace(/[a-z]/gi, (c) => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode(((((c.charCodeAt(0) - b + n) % 26) + 26) % 26) + b) })
const vig = (t, key, dir) => { let i = 0; return t.replace(/[a-z]/gi, (c) => { const b = c <= 'Z' ? 65 : 97; const k = key[i++ % key.length].toLowerCase().charCodeAt(0) - 97; return String.fromCharCode(((((c.charCodeAt(0) - b + dir * k) % 26) + 26) % 26) + b) }) }
const NATO = { a: 'Alfa', b: 'Bravo', c: 'Charlie', d: 'Delta', e: 'Echo', f: 'Foxtrot', g: 'Golf', h: 'Hotel', i: 'India', j: 'Juliett', k: 'Kilo', l: 'Lima', m: 'Mike', n: 'November', o: 'Oscar', p: 'Papa', q: 'Quebec', r: 'Romeo', s: 'Sierra', t: 'Tango', u: 'Uniform', v: 'Victor', w: 'Whiskey', x: 'X-ray', y: 'Yankee', z: 'Zulu', 0: 'Zero', 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine' }

const t1 = (name, desc, fn, aliases = [], example = 'Halo dunia') => ({
  name, aliases, desc,
  async run(ctx) {
    const t = textOrQuoted(ctx)
    if (!t) return usage(ctx, name, `${name} ${example}`)
    let out
    try { out = fn(t, ctx) } catch (e) { return ctx.fail(`♛ Gagal · ${e.message}`) }
    await ctx.reply(`${ctx.f(`♛ ${name} ♛`)}\n${out}`)
  }
})

export default [
  ...Object.entries({ bold: 'tebal', italic: 'miring', bolditalic: 'tebal miring', script: 'tulisan sambung', boldscript: 'sambung tebal', fraktur: 'gotik', doublestruck: 'garis ganda', sans: 'sans-serif', sansbold: 'sans tebal', sansitalic: 'sans miring', mono: 'monospace', circled: 'dalam lingkaran', squared: 'dalam kotak', negsquared: 'kotak hitam', fullwidth: 'lebar penuh', vaporwave: 'vaporwave', smallcap: 'kapital kecil', upsidedown: 'terbalik', coret: 'dicoret', garisbawah: 'bergaris bawah', leet: '1337 5p34k', zalgo: 'zalgo seram' }).map(([k, d]) => styleCmd(k, `Gaya huruf ${d}`)),
  {
    name: 'font', aliases: ['gayahuruf', 'fonts'], desc: 'Semua gaya huruf sekaligus',
    async run(ctx) {
      const t = textOrQuoted(ctx)
      if (!t) return usage(ctx, 'font', 'font Lucius')
      await ctx.reply(`${ctx.f('♛ Gaya Huruf ♛')}\n` + Object.entries(STYLES).filter(([k]) => k !== 'zalgo').map(([k, fn]) => `${ctx.f('⛧ ' + k)} · ${fn(t.slice(0, 40))}`).join('\n'))
    }
  },
  caseCmd('snake', 'huruf_ular'), caseCmd('kebab', 'huruf-kebab'), caseCmd('camel', 'hurufUnta'), caseCmd('pascal', 'HurufPascal'), caseCmd('constant', 'HURUF_KONSTAN'), caseCmd('kalimat', 'Huruf kalimat'),
  t1('caesar', 'Sandi Caesar: caesar <geser> <teks>', (t) => { const [n, ...r] = t.split(' '); if (isNaN(+n) || !r.length) throw new Error('format: caesar 3 Halo'); return shift(r.join(' '), +n) }, ['geser'], '3 Halo dunia'),
  t1('vigenere', 'Sandi Vigenere: vigenere <kunci> <teks>', (t) => { const [k, ...r] = t.split(' '); if (!/^[a-z]+$/i.test(k) || !r.length) throw new Error('format: vigenere kunci Halo'); return vig(r.join(' '), k, 1) }, ['vig'], 'kunci Halo dunia'),
  t1('unvigenere', 'Buka sandi Vigenere', (t) => { const [k, ...r] = t.split(' '); if (!/^[a-z]+$/i.test(k) || !r.length) throw new Error('format: unvigenere kunci teks'); return vig(r.join(' '), k, -1) }, ['devigenere'], 'kunci Teksnya'),
  t1('atbash', 'Sandi Atbash (a↔z)', (t) => t.replace(/[a-z]/gi, (c) => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode(b + 25 - (c.charCodeAt(0) - b)) })),
  t1('nato', 'Alfabet fonetik NATO', (t) => [...t.toLowerCase()].map((c) => NATO[c] || (c === ' ' ? '/' : '')).filter(Boolean).join(' '), ['fonetik']),
  t1('hurufemoji', 'Teks jadi huruf emoji 🅰', (t) => [...t.toLowerCase()].map((c) => (/[a-z]/.test(c) ? cp(0x1f1e6 + c.charCodeAt(0) - 97) : c)).join(' '), ['emojiteks']),
  t1('kodehuruf', 'Kode ASCII/Unicode tiap huruf', (t) => [...t.slice(0, 60)].map((c) => `${c}=${c.codePointAt(0)}`).join(' '), ['ascii', 'unicode']),
  t1('htmlescape', 'Escape karakter HTML', (t) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), ['escapehtml']),
  t1('htmlunescape', 'Balikkan escape HTML', (t) => t.replace(/&(amp|lt|gt|quot|#39);/g, (_, c) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[c]), ['unescapehtml']),
  t1('jsonrapi', 'Rapikan JSON', (t) => JSON.stringify(JSON.parse(t), null, 2), ['jsonformat', 'prettyjson'], '{"a":1,"b":[1,2]}'),
  t1('jsonmin', 'Padatkan JSON', (t) => JSON.stringify(JSON.parse(t)), ['minifyjson'], '{ "a": 1 }'),
  t1('jwt', 'Baca isi JWT (tanpa verifikasi)', (t) => { const p = t.trim().split('.'); if (p.length < 2) throw new Error('bukan JWT'); const dec = (s) => JSON.parse(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf-8')); return `${ctx_json(dec(p[0]))}\n${ctx_json(dec(p[1]))}` }, ['bacajwt'], 'eyJhbGci...'),
  t1('csv2json', 'CSV (baris pertama = judul) jadi JSON', (t) => { const rows = t.trim().split('\n').map((r) => r.split(',').map((x) => x.trim())); const [h, ...b] = rows; return JSON.stringify(b.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i] ?? '']))), null, 2) }, ['csvjson'], 'nama,umur\nBudi,20'),
  t1('md5file', 'Hash cepat teks (SHA-256 hex pendek)', (t) => crypto.createHash('sha256').update(t).digest('hex').slice(0, 16), ['sidikjari']),
  t1('palindrom', 'Cek apakah teks palindrom', (t) => { const s = t.toLowerCase().replace(/[^a-z0-9]/g, ''); return s && s === [...s].reverse().join('') ? 'Ya, palindrom ✓' : 'Bukan palindrom' }, [], 'katak'),
  t1('anagram', 'Cek anagram: anagram kata1 kata2', (t) => { const [a, b] = t.toLowerCase().split(/\s+/); if (!b) throw new Error('format: anagram listen silent'); const n = (s) => [...s].sort().join(''); return n(a) === n(b) ? 'Ya, anagram ✓' : 'Bukan anagram' }, [], 'listen silent'),
  t1('frekuensi', 'Kata yang paling sering muncul', (t) => { const c = {}; for (const w of t.toLowerCase().match(/[a-z0-9']+/g) || []) c[w] = (c[w] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([w, n]) => `${w} · ${n}x`).join('\n') }, ['wordfreq']),
  t1('vokal', 'Hitung huruf vokal & konsonan', (t) => { const v = (t.match(/[aiueo]/gi) || []).length, k = (t.match(/[b-df-hj-np-tv-z]/gi) || []).length; return `Vokal · ${v}\nKonsonan · ${k}` }, ['hitungvokal']),
  t1('akronim', 'Singkatan dari huruf awal tiap kata', (t) => t.split(/\s+/).map((w) => w[0]?.toUpperCase()).join(''), ['singkatan'], 'Tentara Nasional Indonesia'),
  t1('ulang', 'Ulangi teks: ulang <n> <teks>', (t) => { const [n, ...r] = t.split(' '); if (isNaN(+n) || !r.length) throw new Error('format: ulang 5 haha'); return Array(Math.min(Math.max(+n, 1), 30)).fill(r.join(' ')).join(' ') }, ['repeat'], '5 haha'),
  t1('nomorbaris', 'Beri nomor di tiap baris', (t) => t.split('\n').map((l, i) => `${i + 1}. ${l}`).join('\n'), ['numbering']),
  t1('hapusspasi', 'Rapatkan spasi berlebih', (t) => t.replace(/\s+/g, ' ').trim(), ['rapatkan']),
  t1('acakkata', 'Acak urutan kata', (t) => t.split(/\s+/).sort(() => Math.random() - 0.5).join(' '), ['shuffle']),
  t1('acakhuruf', 'Acak huruf di tiap kata (awal-akhir tetap)', (t) => t.replace(/\b(\w)(\w{2,})(\w)\b/g, (_, a, m, z) => a + [...m].sort(() => Math.random() - 0.5).join('') + z), ['typoglycemia']),
  t1('basis', 'Konversi basis: basis <angka> <dari> <ke>', (t) => { const [n, a = '10', b = '2'] = t.split(/\s+/); const v = parseInt(n, +a); if (isNaN(v) || +a < 2 || +a > 36 || +b < 2 || +b > 36) throw new Error('format: basis 255 10 16'); return `${n} (basis ${a}) = ${v.toString(+b).toUpperCase()} (basis ${b})` }, ['base', 'radix'], '255 10 16'),
  t1('regex', 'Uji regex: regex /pola/flag teks', (t) => { const m = /^\/(.+)\/([gimsuy]*)\s+([\s\S]+)$/.exec(t); if (!m) throw new Error('format: regex /\\d+/g abc 123 def 45'); const r = new RegExp(m[1], m[2].includes('g') ? m[2] : m[2] + 'g'); const hit = [...m[3].matchAll(r)].slice(0, 20).map((x) => x[0]); return hit.length ? `Cocok ${hit.length}x\n${hit.join(' | ')}` : 'Tidak ada yang cocok' }, ['regextest']),
  t1('tulisterbalik', 'Balik tiap kata saja', (t) => t.split(' ').map((w) => [...w].reverse().join('')).join(' '), ['balikkata'])
]
function ctx_json(o) { return JSON.stringify(o, null, 2) }
