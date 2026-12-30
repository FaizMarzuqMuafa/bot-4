// Lucius MD - zammsdev | Menu Search: lanjutan (layanan publik tanpa kunci API)
import { cariWiki } from '../../lib/fitur/wiki.js'
import { box, usage, getJson, getBuffer, describeNet, guard, clip, idr } from '../../lib/inti/kit.js'

const AQI = (v) => (v <= 50 ? 'Baik' : v <= 100 ? 'Sedang' : v <= 150 ? 'Tidak sehat bagi kelompok sensitif' : v <= 200 ? 'Tidak sehat' : v <= 300 ? 'Sangat tidak sehat' : 'Berbahaya')
const geo = async (q) => { const g = (await getJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=id`)).results?.[0]; if (!g) throw new Error('kota tidak ditemukan'); return g }
const hm = (iso) => String(iso).slice(11, 16)
const img = async (ctx, url, caption) => ctx.sock.sendMessage(ctx.from, { image: { url }, caption }, { quoted: ctx.m })

export default [
  {
    name: 'harilibur', aliases: ['libur', 'liburnasional'], desc: 'Hari libur nasional Indonesia: harilibur 2026',
    async run(ctx) {
      const y = Number(ctx.args[0]) || new Date().getFullYear()
      const d = await getJson(`https://date.nager.at/api/v3/PublicHolidays/${y}/ID`)
      if (!Array.isArray(d) || !d.length) throw new Error('data tahun itu tidak tersedia')
      await ctx.reply(box(ctx, `Libur Nasional ${y}`, d.map((h) => [new Date(h.date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', timeZone: 'UTC' }), h.localName])))
    }
  },
  {
    name: 'koordinat', aliases: ['geocode', 'lokasikota'], desc: 'Koordinat, ketinggian & zona waktu sebuah kota',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'koordinat', 'koordinat Yogyakarta')
      const g = await geo(ctx.text)
      await ctx.reply(box(ctx, g.name, [['Wilayah', [g.admin2, g.admin1, g.country].filter(Boolean).join(', ')], ['Lintang', g.latitude], ['Bujur', g.longitude], ['Ketinggian', g.elevation != null ? `${g.elevation} m` : '-'], ['Zona waktu', g.timezone], ['Penduduk', g.population ? idr(g.population) : '-'], ['Peta', `https://www.openstreetmap.org/?mlat=${g.latitude}&mlon=${g.longitude}#map=12/${g.latitude}/${g.longitude}`]]))
    }
  },
  {
    name: 'matahari', aliases: ['sunrise', 'terbitterbenam'], desc: 'Waktu matahari terbit & terbenam kota',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'matahari', 'matahari Surabaya')
      const g = await geo(ctx.text)
      const w = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&daily=sunrise,sunset,daylight_duration,uv_index_max&timezone=auto&forecast_days=1`)
      const d = w.daily
      await ctx.reply(box(ctx, `Matahari ${g.name}`, [['Terbit', hm(d.sunrise[0])], ['Terbenam', hm(d.sunset[0])], ['Lama siang', `${Math.floor(d.daylight_duration[0] / 3600)} jam ${Math.round((d.daylight_duration[0] % 3600) / 60)} menit`], ['UV maks', d.uv_index_max[0]], ['Zona waktu', w.timezone_abbreviation]]))
    }
  },
  {
    name: 'kualitasudara', aliases: ['aqi', 'polusi'], desc: 'Kualitas udara kota (AQI)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'kualitasudara', 'kualitasudara Jakarta')
      const g = await geo(ctx.text)
      const a = (await getJson(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${g.latitude}&longitude=${g.longitude}&current=us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,ozone`)).current
      await ctx.reply(box(ctx, `Udara ${g.name}`, [['AQI (US)', `${a.us_aqi} · ${AQI(a.us_aqi)}`], ['PM2.5', `${a.pm2_5} µg/m³`], ['PM10', `${a.pm10} µg/m³`], ['CO', `${a.carbon_monoxide} µg/m³`], ['NO₂', `${a.nitrogen_dioxide} µg/m³`], ['Ozon', `${a.ozone} µg/m³`]]))
    }
  },
  {
    name: 'pokemon', aliases: ['pokedex'], desc: 'Info Pokémon (PokéAPI)',
    async run(ctx) {
      const n = (ctx.args[0] || '').toLowerCase()
      if (!n) return usage(ctx, 'pokemon', 'pokemon pikachu')
      const d = await getJson(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(n)}`)
      const st = Object.fromEntries(d.stats.map((s) => [s.stat.name, s.base_stat]))
      await ctx.sock.sendMessage(ctx.from, { image: { url: d.sprites.other?.['official-artwork']?.front_default || d.sprites.front_default }, caption: box(ctx, `#${d.id} ${d.name}`, [['Tipe', d.types.map((t) => t.type.name).join(', ')], ['Tinggi / berat', `${d.height / 10} m / ${d.weight / 10} kg`], ['Kemampuan', d.abilities.map((a) => a.ability.name).join(', ')], ['HP / Atk / Def', `${st.hp} / ${st.attack} / ${st.defense}`], ['SpA / SpD / Spd', `${st['special-attack']} / ${st['special-defense']} / ${st.speed}`]]) }, { quoted: ctx.m })
    }
  },
  {
    name: 'iss', aliases: ['stasiunluarangkasa'], desc: 'Posisi Stasiun Luar Angkasa Internasional sekarang',
    async run(ctx) {
      const d = await getJson('https://api.wheretheiss.at/v1/satellites/25544')
      await ctx.reply(box(ctx, 'ISS Sekarang', [['Lintang / bujur', `${d.latitude.toFixed(3)} / ${d.longitude.toFixed(3)}`], ['Ketinggian', `${d.altitude.toFixed(0)} km`], ['Kecepatan', `${d.velocity.toFixed(0)} km/jam`], ['Terkena matahari', d.visibility], ['Peta', `https://www.openstreetmap.org/?mlat=${d.latitude}&mlon=${d.longitude}#map=3/${d.latitude}/${d.longitude}`]]))
    }
  },
  {
    name: 'hackernews', aliases: ['hn', 'berita.tech'.replace('.', '')], desc: 'Berita teknologi teratas (Hacker News)',
    async run(ctx) {
      const ids = (await getJson('https://hacker-news.firebaseio.com/v0/topstories.json')).slice(0, 7)
      const items = await Promise.all(ids.map((i) => getJson(`https://hacker-news.firebaseio.com/v0/item/${i}.json`)))
      await ctx.reply(box(ctx, 'Hacker News', items.map((x) => [clip(x.title, 90), `${x.score} poin · ${x.url || `https://news.ycombinator.com/item?id=${x.id}`}`])))
    }
  },
  {
    name: 'stacksearch', aliases: ['stackoverflow', 'so'], desc: 'Cari pertanyaan di Stack Overflow',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'stacksearch', 'stacksearch javascript async await')
      const d = await getJson(`https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q=${encodeURIComponent(ctx.text)}&site=stackoverflow&pagesize=5`)
      if (!d.items?.length) throw new Error('tidak ada hasil')
      await ctx.reply(box(ctx, 'Stack Overflow', d.items.map((x) => [clip(x.title.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&'), 90), `${x.score} suara · ${x.answer_count} jawaban · ${x.link}`])))
    }
  },
  {
    name: 'buku', aliases: ['book', 'caribuku'], desc: 'Cari buku (Open Library)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'buku', 'buku laskar pelangi')
      const d = (await getJson(`https://openlibrary.org/search.json?q=${encodeURIComponent(ctx.text)}&limit=5&fields=title,author_name,first_publish_year,number_of_pages_median,subject,key`)).docs
      if (!d?.length) throw new Error('buku tidak ditemukan')
      await ctx.reply(box(ctx, 'Hasil Buku', d.map((b) => [clip(b.title, 60), `${(b.author_name || ['?']).slice(0, 2).join(', ')} · ${b.first_publish_year || '?'}${b.number_of_pages_median ? ` · ${b.number_of_pages_median} hlm` : ''}`])))
    }
  },
  {
    name: 'aplikasi', aliases: ['appstore', 'cariapp'], desc: 'Cari aplikasi di App Store (iTunes)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'aplikasi', 'aplikasi whatsapp')
      const d = (await getJson(`https://itunes.apple.com/search?term=${encodeURIComponent(ctx.text)}&entity=software&limit=1&country=ID`)).results?.[0]
      if (!d) throw new Error('aplikasi tidak ditemukan')
      await ctx.sock.sendMessage(ctx.from, { image: { url: d.artworkUrl512 || d.artworkUrl100 }, caption: box(ctx, d.trackName, [['Pengembang', d.artistName], ['Versi', d.version], ['Rating', d.averageUserRating ? `${d.averageUserRating.toFixed(1)} (${idr(d.userRatingCount)})` : '-'], ['Harga', d.formattedPrice || '-'], ['Ukuran', `${(d.fileSizeBytes / 1048576).toFixed(0)} MB`], ['Kategori', d.primaryGenreName], ['Deskripsi', clip(d.description, 300)], ['Link', d.trackViewUrl]]) }, { quoted: ctx.m })
    }
  },
  {
    name: 'podcast', aliases: ['caripodcast'], desc: 'Cari podcast (iTunes)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'podcast', 'podcast teknologi')
      const d = (await getJson(`https://itunes.apple.com/search?term=${encodeURIComponent(ctx.text)}&media=podcast&limit=6&country=ID`)).results
      if (!d?.length) throw new Error('podcast tidak ditemukan')
      await ctx.reply(box(ctx, 'Hasil Podcast', d.map((p) => [clip(p.collectionName, 50), `${p.artistName} · ${p.trackCount} episode`])))
    }
  },
  {
    name: 'wikien', aliases: ['wikiinggris', 'wikipedia_en'], desc: 'Ringkasan Wikipedia bahasa Inggris',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'wikien', 'wikien Alan Turing')
      const d = await cariWiki('en', ctx.text)
      await ctx.reply(box(ctx, d.title, [['Ringkasan', clip(d.extract || '-', 900)], ['Sumber', d.fullurl]]))
    }
  },
  {
    name: 'harini', aliases: ['onthisday', 'sejarahhariini'], desc: 'Peristiwa sejarah pada tanggal hari ini',
    async run(ctx) {
      const n = new Date(), d = await getJson(`https://api.wikimedia.org/feed/v1/wikipedia/en/onthisday/events/${String(n.getMonth() + 1).padStart(2, '0')}/${String(n.getDate()).padStart(2, '0')}`)
      const ev = (d.events || []).sort(() => Math.random() - 0.5).slice(0, 5).sort((a, b) => a.year - b.year)
      await ctx.reply(box(ctx, 'Pada Hari Ini', ev.map((e) => [String(e.year), clip(e.text, 160)])) + `\n${ctx.f('⛧ Sumber · Wikipedia (Inggris)')}`)
    }
  },
  {
    name: 'saran', aliases: ['advice', 'nasihat'], desc: 'Nasihat acak (Inggris)',
    async run(ctx) { const d = await getJson('https://api.adviceslip.com/advice'); await ctx.reply(box(ctx, 'Saran', [['Advice', d.slip.advice]])) }
  },
  {
    name: 'chucknorris', aliases: ['chuck'], desc: 'Fakta Chuck Norris (Inggris)',
    async run(ctx) { const d = await getJson('https://api.chucknorris.io/jokes/random'); await ctx.reply(box(ctx, 'Chuck Norris', [['Fakta', d.value]])) }
  },
  {
    name: 'jokeinggris', aliases: ['joke', 'dadjoke'], desc: 'Lelucon Inggris (aman)',
    async run(ctx) {
      const d = await getJson('https://v2.jokeapi.dev/joke/Any?safe-mode&blacklistFlags=nsfw,religious,political,racist,sexist,explicit')
      await ctx.reply(box(ctx, 'Joke', d.type === 'twopart' ? [['Setup', d.setup], ['Punchline', d.delivery]] : [['Joke', d.joke]]))
    }
  },
  {
    name: 'kodepos', aliases: ['postalcode'], desc: 'Cari kode pos Indonesia berdasar nama daerah (OpenStreetMap)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'kodepos', 'kodepos Coblong Bandung')
      const d = await getJson(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(ctx.text + ', Indonesia')}&format=json&addressdetails=1&limit=4&countrycodes=id`, { headers: { 'accept-language': 'id' } })
      const rows = d.filter((x) => x.address?.postcode).map((x) => [x.address.postcode, clip(x.display_name, 100)])
      if (!rows.length) throw new Error('kode pos tidak ditemukan')
      await ctx.reply(box(ctx, 'Kode Pos', rows))
    }
  },
  {
    name: 'carialamat', aliases: ['alamat', 'peta'], desc: 'Cari alamat/tempat & tautan peta (OpenStreetMap)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'carialamat', 'carialamat Monas Jakarta')
      const d = (await getJson(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(ctx.text)}&format=json&limit=1`, { headers: { 'accept-language': 'id' } }))[0]
      if (!d) throw new Error('tempat tidak ditemukan')
      await ctx.sock.sendMessage(ctx.from, { location: { degreesLatitude: +d.lat, degreesLongitude: +d.lon, name: clip(d.display_name.split(',')[0], 60), address: clip(d.display_name, 150) } }, { quoted: ctx.m })
    }
  }
].map(guard)
