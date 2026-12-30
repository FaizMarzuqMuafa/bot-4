// Lucius MD - zammsdev | Menu Primbon: lanjutan (hiburan; perhitungan weton/shio mengikuti tradisi)
import crypto from 'crypto'
import { box, usage } from '../../lib/inti/kit.js'
import { wetonOf, zodiakOf } from './primbon.js'

const seed = (s) => crypto.createHash('sha256').update(String(s).toLowerCase().trim()).digest()
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
const dmy = (t) => { const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(String(t).trim()); return m ? { d: +m[1], mo: +m[2], y: +m[3] } : null }
const JODOH = { 1: ['Pegat', 'rawan berpisah; perlu banyak saling mengalah'], 2: ['Ratu', 'dihormati dan disegani lingkungan'], 3: ['Jodoh', 'saling melengkapi, cenderung harmonis'], 4: ['Topo', 'diuji dulu di awal, manis di belakang'], 5: ['Tinari', 'rezeki dan kebahagiaan mengalir'], 6: ['Padu', 'sering beda pendapat tapi bisa menyatu'], 7: ['Sujanan', 'rawan godaan pihak ketiga; jaga komunikasi'], 0: ['Pesthi', 'rukun, damai, langgeng'] }
const TRIAD = [['Tikus', 'Naga', 'Monyet'], ['Kerbau', 'Ular', 'Ayam'], ['Macan', 'Kuda', 'Anjing'], ['Kelinci', 'Kambing', 'Babi']]
const SHIO = ['Tikus', 'Kerbau', 'Macan', 'Kelinci', 'Naga', 'Ular', 'Kuda', 'Kambing', 'Monyet', 'Ayam', 'Anjing', 'Babi']
const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces']
const DARAH = { a: 'Teliti, rapi, perasa; kadang terlalu perfeksionis.', b: 'Kreatif, spontan, mandiri; kadang keras kepala.', ab: 'Unik, rasional, dua sisi kepribadian; sulit ditebak.', o: 'Percaya diri, pemimpin, hangat; kadang terlalu kompetitif.' }
const TIPS = ['Dengarkan intuisi sebelum memutuskan.', 'Hari baik untuk menyelesaikan yang tertunda.', 'Jaga ucapan di depan orang yang kamu hormati.', 'Rezeki kecil datang dari arah tak terduga.', 'Luangkan waktu istirahat, tubuhmu butuh jeda.', 'Kabar baik dari orang lama.', 'Tahan belanja yang tidak perlu.']

export default [
  {
    name: 'jodohweton', aliases: ['cocokweton', 'weton2'], desc: 'Kecocokan dua weton (tradisi Jawa): jodohweton 17-08-2000 05-03-2001',
    async run(ctx) {
      const a = dmy(ctx.args[0]), b = dmy(ctx.args[1])
      if (!a || !b) return usage(ctx, 'jodohweton', 'jodohweton 17-08-2000 05-03-2001')
      const wa = wetonOf(a.y, a.mo, a.d), wb = wetonOf(b.y, b.mo, b.d), sum = wa.neptu + wb.neptu, [nama, arti] = JODOH[sum % 8]
      await ctx.reply(box(ctx, 'Jodoh Weton', [['Pihak 1', `${wa.hari} ${wa.pasaran} (neptu ${wa.neptu})`], ['Pihak 2', `${wb.hari} ${wb.pasaran} (neptu ${wb.neptu})`], ['Jumlah neptu', sum], ['Hasil', nama], ['Arti', arti]]))
    }
  },
  {
    name: 'neptuhari', aliases: ['wetonhariini', 'pasaranhariini'], desc: 'Weton & neptu hari ini',
    async run(ctx) { const n = new Date(); const w = wetonOf(...n.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }).split('-').map(Number)); await ctx.reply(box(ctx, 'Weton Hari Ini', [['Hari', `${w.hari} ${w.pasaran}`], ['Neptu', w.neptu]])) }
  },
  {
    name: 'ramalanzodiak', aliases: ['horoskop', 'zodiakhariini'], desc: 'Ramalan harian per zodiak (hiburan): ramalanzodiak leo',
    async run(ctx) {
      const s = (ctx.args[0] || '').toLowerCase()
      if (!SIGNS.includes(s)) return usage(ctx, 'ramalanzodiak', `ramalanzodiak leo  (${SIGNS.join(', ')})`)
      const h = seed(`${s}|${today()}`)
      await ctx.reply(box(ctx, `Horoskop ${s}`, [['Tanggal', today()], ['Cinta', `${h[0] % 101}%`], ['Karier', `${h[1] % 101}%`], ['Keuangan', `${h[2] % 101}%`], ['Warna hoki', ['merah', 'biru', 'hijau', 'kuning', 'ungu', 'putih', 'oranye'][h[3] % 7]], ['Angka hoki', h[4] % 90 + 1], ['Saran', TIPS[h[5] % TIPS.length]]]))
    }
  },
  {
    name: 'shiococok', aliases: ['cocokshio', 'jodohshio'], desc: 'Kecocokan dua shio: shiococok 2000 1998',
    async run(ctx) {
      const [a, b] = ctx.args.map(Number)
      if (!(a >= 1900 && b >= 1900)) return usage(ctx, 'shiococok', 'shiococok 2000 1998')
      const sa = SHIO[(((a - 4) % 12) + 12) % 12], sb = SHIO[(((b - 4) % 12) + 12) % 12]
      const same = TRIAD.some((t) => t.includes(sa) && t.includes(sb)), clash = Math.abs(SHIO.indexOf(sa) - SHIO.indexOf(sb)) === 6
      await ctx.reply(box(ctx, 'Kecocokan Shio', [['Shio', `${sa} & ${sb}`], ['Hasil', same ? 'Sangat cocok (satu segitiga shio)' : clash ? 'Kurang cocok (saling berhadapan)' : 'Biasa saja, tergantung usaha'], ['Info', 'berdasarkan tradisi 4 segitiga shio']]))
    }
  },
  {
    name: 'golongandarah', aliases: ['goldar', 'bloodtype'], desc: 'Karakter golongan darah (hiburan): golongandarah AB',
    async run(ctx) {
      const g = (ctx.args[0] || '').toLowerCase().replace(/[+-]/g, '')
      if (!DARAH[g]) return usage(ctx, 'golongandarah', 'golongandarah O')
      await ctx.reply(box(ctx, `Golongan Darah ${g.toUpperCase()}`, [['Karakter', DARAH[g]], ['Catatan', 'hanya hiburan, tidak ada dasar ilmiah']]))
    }
  },
  {
    name: 'artinama', aliases: ['maknanama'], desc: 'Tebak karakter dari nama (hiburan)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'artinama', 'artinama Budi Santoso')
      const h = seed(ctx.text), sifat = ['pekerja keras', 'penyayang', 'humoris', 'cerdas', 'sabar', 'berani', 'kreatif', 'setia', 'mandiri', 'ramah', 'tenang', 'jujur']
      const awal = ['mudah dipercaya', 'agak pemalu di awal', 'cepat akrab', 'suka mengamati', 'sulit ditebak']
      await ctx.reply(box(ctx, `Arti Nama ${ctx.text.split(' ')[0]}`, [['Sifat utama', `${sifat[h[0] % 12]}, ${sifat[h[1] % 12]}`], ['Kesan pertama', awal[h[2] % 5]], ['Angka nama', ([...ctx.text.toLowerCase().replace(/[^a-z]/g, '')].reduce((a, c) => a + c.charCodeAt(0) - 96, 0) % 9) + 1], ['Catatan', 'hanya hiburan']]))
    }
  },
  {
    name: 'sifatzodiak', aliases: ['daftarzodiak'], desc: 'Daftar 12 zodiak dengan tanggalnya',
    async run(ctx) {
      const rows = [[21, 3, 'Aries ♈'], [20, 4, 'Taurus ♉'], [21, 5, 'Gemini ♊'], [21, 6, 'Cancer ♋'], [23, 7, 'Leo ♌'], [23, 8, 'Virgo ♍'], [23, 9, 'Libra ♎'], [23, 10, 'Scorpio ♏'], [22, 11, 'Sagitarius ♐'], [22, 12, 'Capricorn ♑'], [20, 1, 'Aquarius ♒'], [19, 2, 'Pisces ♓']].map(([d, m, n]) => [n, `mulai ${d}/${m}`])
      await ctx.reply(box(ctx, 'Daftar Zodiak', rows))
    }
  },
  {
    name: 'zodiakku', aliases: ['myzodiac'], desc: 'Zodiak & shio dari tanggal lahir lengkap: zodiakku 17-08-2000',
    async run(ctx) {
      const p = dmy(ctx.text)
      if (!p) return usage(ctx, 'zodiakku', 'zodiakku 17-08-2000')
      const z = zodiakOf(p.d, p.mo), w = wetonOf(p.y, p.mo, p.d)
      await ctx.reply(box(ctx, 'Profil Kelahiran', [['Zodiak', `${z[1]} ${z[0]} (${z[2]})`], ['Shio', SHIO[(((p.y - 4) % 12) + 12) % 12]], ['Weton', `${w.hari} ${w.pasaran} (neptu ${w.neptu})`], ['Sifat zodiak', z[4]]]))
    }
  }
]
