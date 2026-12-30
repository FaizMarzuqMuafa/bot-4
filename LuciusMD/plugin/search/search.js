// Lucius MD - zammsdev | Menu Search (layanan publik tanpa kunci API)
import { _web, CATATAN, pesanGalat, dokumen, adalahPdf, ambil, kirimHasil } from '../../lib/media/pdfweb.js'
import { cariWiki } from '../../lib/fitur/wiki.js'
import { box, usage, getJson, getText, guard, clip, idr, pick, textOrQuoted } from '../../lib/inti/kit.js'

const WMO = { 0: 'Cerah', 1: 'Cerah berawan', 2: 'Berawan sebagian', 3: 'Mendung', 45: 'Berkabut', 48: 'Kabut beku', 51: 'Gerimis ringan', 53: 'Gerimis', 55: 'Gerimis lebat', 61: 'Hujan ringan', 63: 'Hujan', 65: 'Hujan lebat', 71: 'Salju ringan', 73: 'Salju', 75: 'Salju lebat', 80: 'Hujan lokal ringan', 81: 'Hujan lokal', 82: 'Hujan lokal deras', 95: 'Badai petir', 96: 'Badai petir + es', 99: 'Badai petir + es lebat' }
const tgl = (d) => new Date(d).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Jakarta' })
const strip = (h) => String(h || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim()

export default [
  {
    name: 'wiki', aliases: ['wikipedia', 'wikipedia_id'], desc: 'Ringkasan Wikipedia bahasa Indonesia',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'wiki', 'wiki Candi Borobudur')
      const d = await cariWiki('id', ctx.text)
      const text = box(ctx, d.title, [['Ringkasan', clip(d.extract || '-', 900)], ['Sumber', d.fullurl]])
      if (d.thumbnail?.source) await ctx.sock.sendMessage(ctx.from, { image: { url: d.thumbnail.source }, caption: text }, { quoted: ctx.m })
      else await ctx.reply(text)
    }
  },
  {
    name: 'cuaca', aliases: ['weather', 'prakiraan'], desc: 'Cuaca kota (Open-Meteo)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'cuaca', 'cuaca Bandung')
      const g = (await getJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(ctx.text)}&count=1&language=id`)).results?.[0]
      if (!g) throw new Error('kota tidak ditemukan')
      const w = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=3`)
      const c = w.current, d = w.daily
      await ctx.reply(box(ctx, `Cuaca ${g.name}`, [['Wilayah', [g.admin1, g.country].filter(Boolean).join(', ')], ['Kondisi', WMO[c.weather_code] || '-'], ['Suhu', `${c.temperature_2m}°C (terasa ${c.apparent_temperature}°C)`], ['Lembap', `${c.relative_humidity_2m}%`], ['Angin', `${c.wind_speed_10m} km/jam`], ...d.time.map((t, i) => [tgl(t).split(',')[0] + (i === 0 ? ' (hari ini)' : ''), `${WMO[d.weather_code[i]] || '-'} · ${d.temperature_2m_min[i]}–${d.temperature_2m_max[i]}°C · hujan ${d.precipitation_probability_max[i] ?? 0}%`])]))
    }
  },
  {
    name: 'jadwalsholat', aliases: ['sholat', 'jadwalsalat', 'salat'], desc: 'Jadwal sholat hari ini (Kemenag)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'jadwalsholat', 'jadwalsholat Jakarta')
      const d = (await getJson(`https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(ctx.text)}&country=Indonesia&method=20`)).data
      const t = d.timings
      await ctx.reply(box(ctx, `Jadwal Sholat ${ctx.text}`, [['Tanggal', `${d.date.readable} (${d.date.hijri.day} ${d.date.hijri.month.en} ${d.date.hijri.year} H)`], ['Imsak', t.Imsak], ['Subuh', t.Fajr], ['Terbit', t.Sunrise], ['Dzuhur', t.Dhuhr], ['Ashar', t.Asr], ['Maghrib', t.Maghrib], ['Isya', t.Isha]]))
    }
  },
  {
    name: 'quran', aliases: ['alquran', 'ayat'], desc: 'Ayat Al-Qur\'an: surah:ayat',
    async run(ctx) {
      const m = /^(\d{1,3})\s*[:.\s]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?$/.exec(ctx.text.trim())
      if (!m) return usage(ctx, 'quran', 'quran 2:255  |  quran 112:1-4')
      const s = +m[1], a = +m[2], b = Math.min(+(m[3] || m[2]), a + 9)
      const out = []
      let nama = ''
      for (let i = a; i <= b; i++) {
        const r = (await getJson(`https://api.alquran.cloud/v1/ayah/${s}:${i}/editions/quran-uthmani,id.indonesian`)).data
        nama = r[0].surah.englishName
        out.push(`${r[0].text}\n${ctx.f('⛧')} ${i}. ${r[1].text}`)
      }
      await ctx.reply(`${ctx.f(`♛ QS ${nama} ${s}:${a}${b > a ? '-' + b : ''} ♛`)}\n\n${out.join('\n\n')}`)
    }
  },
  {
    name: 'surah', aliases: ['daftarsurah'], desc: 'Info surah (nama, jumlah ayat, tempat turun)',
    async run(ctx) {
      const n = Number(ctx.args[0])
      if (!(n >= 1 && n <= 114)) return usage(ctx, 'surah', 'surah 36')
      const d = (await getJson(`https://api.alquran.cloud/v1/surah/${n}`)).data
      await ctx.reply(box(ctx, `Surah ${d.englishName}`, [['Arab', d.name], ['Arti', d.englishNameTranslation], ['Jumlah ayat', d.numberOfAyahs], ['Turun di', d.revelationType === 'Meccan' ? 'Makkah' : 'Madinah']]))
    }
  },
  {
    name: 'kurs', aliases: ['currency', 'matauang'], desc: 'Kurs mata uang: kurs 10 usd idr',
    async run(ctx) {
      const [v, a, b] = ctx.args
      const val = Number(v)
      if (!(val > 0) || !a) return usage(ctx, 'kurs', 'kurs 10 usd idr')
      const from = a.toUpperCase(), to = (b || 'IDR').toUpperCase()
      const d = await getJson(`https://open.er-api.com/v6/latest/${from}`)
      if (d.result !== 'success' || !d.rates?.[to]) throw new Error('kode mata uang tidak dikenal')
      await ctx.reply(box(ctx, 'Kurs', [[`${val} ${from}`, `${(val * d.rates[to]).toLocaleString('id-ID', { maximumFractionDigits: 4 })} ${to}`], ['Kurs 1', `${d.rates[to].toLocaleString('id-ID', { maximumFractionDigits: 4 })} ${to}`], ['Diperbarui', d.time_last_update_utc?.slice(0, 16)]]))
    }
  },
  {
    name: 'crypto', aliases: ['kripto', 'harga'], desc: 'Harga kripto (bitcoin, ethereum, ...)',
    async run(ctx) {
      const id = (ctx.args[0] || '').toLowerCase()
      if (!id) return usage(ctx, 'crypto', 'crypto bitcoin')
      const d = (await getJson(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(id)}&vs_currencies=idr,usd&include_24hr_change=true`))[id]
      if (!d) throw new Error('koin tidak ditemukan (pakai nama lengkap: bitcoin, ethereum, dogecoin)')
      await ctx.reply(box(ctx, id, [['USD', `$${idr(d.usd)}`], ['IDR', `Rp${idr(d.idr)}`], ['24 jam', `${d.idr_24h_change?.toFixed(2)}%`]]))
    }
  },
  {
    name: 'gempa', aliases: ['infogempa', 'bmkg'], desc: 'Gempa terkini (BMKG)',
    async run(ctx) {
      const g = (await getJson('https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json')).Infogempa.gempa
      const text = box(ctx, 'Gempa Terkini', [['Waktu', `${g.Tanggal} ${g.Jam}`], ['Magnitudo', g.Magnitude], ['Kedalaman', g.Kedalaman], ['Lokasi', g.Wilayah], ['Koordinat', g.Lintang + ' ' + g.Bujur], ['Dirasakan', g.Dirasakan || '-'], ['Potensi', g.Potensi]])
      await ctx.sock.sendMessage(ctx.from, { image: { url: `https://data.bmkg.go.id/DataMKG/TEWS/${g.Shakemap}` }, caption: text }, { quoted: ctx.m }).catch(() => ctx.reply(text))
    }
  },
  {
    name: 'translate', aliases: ['tr', 'terjemah'], desc: 'Terjemahan teks / file PDF: tr en Halo dunia',
    async run(ctx) {
      const [lang, ...rest] = ctx.args
      const file = dokumen(ctx)
      if (file && adalahPdf(file)) {
        if (!lang) return usage(ctx, 'translate <kode> (reply PDF)', 'translate spa')
        const KODE = { id: 'ind', en: 'eng', es: 'spa', fr: 'fra', de: 'deu', ja: 'jpn', ko: 'kor', ar: 'ara', zh: 'zho', pt: 'por', ru: 'rus', it: 'ita' }
        const ke = KODE[lang.toLowerCase()] || lang.toLowerCase()
        try { return await kirimHasil(ctx, await _web.il.translatePdf(await ambil(ctx, file), { from: ke === 'eng' ? 'ind' : 'eng', to: ke }), `Translate PDF (${ke})\n${CATATAN}`) }
        catch (e) { return ctx.fail(`♛ Gagal · ${pesanGalat(e)}`) }
      }
      const text = rest.join(' ') || textOrQuoted({ ...ctx, text: '' })
      if (!lang || !text) return usage(ctx, 'translate', 'translate en Selamat pagi  (kode: en id ja ko ar es fr de ...)')
      const d = await getJson(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 450))}&langpair=${/^[a-z]{2}$/.test(lang) && lang !== 'id' ? 'id' : 'en'}|${lang}`)
      const out = d.responseData?.translatedText
      if (!out || d.responseStatus !== 200) throw new Error('terjemahan gagal')
      await ctx.reply(box(ctx, `Terjemahan (${lang})`, [['Asal', clip(text, 200)], ['Hasil', out]]))
    }
  },
  {
    name: 'define', aliases: ['kamus', 'arti'], desc: 'Arti kata bahasa Inggris',
    async run(ctx) {
      const w = ctx.args[0]
      if (!w) return usage(ctx, 'define', 'define serendipity')
      const d = (await getJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(w)}`))[0]
      const m = d.meanings.slice(0, 3).map((x) => [x.partOfSpeech, clip(x.definitions[0].definition, 160)])
      await ctx.reply(box(ctx, d.word, [d.phonetic && ['Lafal', d.phonetic], ...m]))
    }
  },
  {
    name: 'ghsearch', aliases: ['carirepo'], desc: 'Cari repositori GitHub',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'ghsearch', 'ghsearch whatsapp bot')
      const d = await getJson(`https://api.github.com/search/repositories?q=${encodeURIComponent(ctx.text)}&per_page=6`)
      if (!d.items?.length) throw new Error('tidak ada hasil')
      await ctx.reply(box(ctx, 'Hasil GitHub', d.items.map((r) => [`${r.full_name} ★${idr(r.stargazers_count)}`, clip(r.description || '-', 90)])))
    }
  },
  {
    name: 'npmsearch', aliases: ['caripaket'], desc: 'Cari paket npm',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'npmsearch', 'npmsearch baileys')
      const d = await getJson(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(ctx.text)}&size=6`)
      if (!d.objects?.length) throw new Error('tidak ada hasil')
      await ctx.reply(box(ctx, 'Hasil npm', d.objects.map((o) => [`${o.package.name}@${o.package.version}`, clip(o.package.description || '-', 90)])))
    }
  },
  {
    name: 'berita', aliases: ['news', 'beritaterkini'], desc: 'Berita terkini (RSS Antara)',
    async run(ctx) {
      const xml = await getText('https://www.antaranews.com/rss/terkini.xml')
      const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 6).map((m) => [strip(/<title>([\s\S]*?)<\/title>/.exec(m[1])?.[1]), strip(/<link>([\s\S]*?)<\/link>/.exec(m[1])?.[1])])
      if (!items.length) throw new Error('berita kosong')
      await ctx.reply(box(ctx, 'Berita Terkini', items.map(([t, l]) => [clip(t, 110), l])))
    }
  },
  {
    name: 'fakta', aliases: ['fact'], desc: 'Fakta acak (Inggris)',
    async run(ctx) {
      const d = await getJson('https://uselessfacts.jsph.pl/api/v2/facts/random?language=en')
      await ctx.reply(box(ctx, 'Fakta Acak', [['Fakta', d.text]]))
    }
  },
  {
    name: 'anjing', aliases: ['dog', 'doggo'], desc: 'Foto anjing acak',
    async run(ctx) {
      const d = await getJson('https://dog.ceo/api/breeds/image/random')
      await ctx.sock.sendMessage(ctx.from, { image: { url: d.message }, caption: ctx.f('♛ Anjing acak') }, { quoted: ctx.m })
    }
  },
  {
    name: 'kucing', aliases: ['cat', 'meow'], desc: 'Foto kucing acak',
    async run(ctx) {
      await ctx.sock.sendMessage(ctx.from, { image: { url: `https://cataas.com/cat?${Date.now()}` }, caption: ctx.f('♛ Kucing acak') }, { quoted: ctx.m })
    }
  }
].map(guard)
