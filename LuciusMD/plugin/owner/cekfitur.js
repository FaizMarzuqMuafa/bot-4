// Lucius MD - zammsdev | Diagnosa fitur: cek tiap layanan luar bisa dihubungi dari SERVER INI atau tidak.
// "fetch failed" biasanya berarti server bot tidak bisa menjangkau layanan itu (DNS / timeout / diblokir hosting), bukan salah kodenya.
import { describeNet, UA, box } from '../../lib/inti/kit.js'

// layanan luar -> perintah yang memakainya
const HOSTS = {
  'air-quality-api.open-meteo.com': ['kualitasudara'],
  'api.adviceslip.com': ['saran'],
  'api.aladhan.com': ['jadwalsholat'],
  'api.alquran.cloud': ['quran', 'surah'],
  'api.cdnjs.com': ['cdnjs'],
  'api.chucknorris.io': ['chucknorris'],
  'api.coingecko.com': ['crypto'],
  'api.deezer.com': ['artis', 'cariablum', 'carilagu', 'deezer', 'genrelagu', 'tanggalagu', 'topartis'],
  'api.dictionaryapi.dev': ['define'],
  'api.fxtwitter.com': ['twitter'],
  'api.github.com': ['ghrepos', 'ghsearch', 'ghstalk'],
  'api.mymemory.translated.net': ['translate'],
  'api.npmjs.org': ['npmstalk'],
  'api.open-meteo.com': ['cuaca', 'matahari'],
  'api.qrserver.com': ['qr'],
  'api.stackexchange.com': ['stacksearch'],
  'api.wheretheiss.at': ['iss'],
  'api.wikimedia.org': ['harini'],
  'barcode.tec-it.com': ['barcode'],
  'bit.ly': ['unshorten'],
  'cataas.com': ['kucing'],
  'catbox.moe': ['tourl'],
  'cdn.jsdelivr.net': ['emoji'],
  'crates.io': ['cratestalk'],
  'data.bmkg.go.id': ['gempa'],
  'date.nager.at': ['harilibur'],
  'dog.ceo': ['anjing'],
  'en.wikipedia.org': ['wikien'],
  'formulae.brew.sh': ['brewstalk'],
  'geocoding-api.open-meteo.com': ['cuaca', 'koordinat', 'kualitasudara', 'matahari'],
  'hacker-news.firebaseio.com': ['hackernews'],
  'hub.docker.com': ['dockerstalk'],
  'id.wikipedia.org': ['wiki'],
  'image.thum.io': ['ssweb'],
  'ipwho.is': ['ipstalk'],
  'is.gd': ['shorturl'],
  'itunes.apple.com': ['aplikasi', 'itunes', 'podcast'],
  'lrclib.net': ['lirik'],
  'nominatim.openstreetmap.org': ['carialamat', 'kodepos'],
  'open.er-api.com': ['kurs'],
  'openlibrary.org': ['buku'],
  'pokeapi.co': ['pokemon'],
  'pypi.org': ['pypistalk'],
  'rdap.org': ['whois'],
  'registry.npmjs.org': ['npmdl', 'npmsearch', 'npmstalk'],
  'rubygems.org': ['gemstalk'],
  'tinyurl.com': ['tinyurl'],
  'uselessfacts.jsph.pl': ['fakta'],
  'v2.jokeapi.dev': ['jokeinggris'],
  'vt.tiktok.com': ['tiktok', 'ttaudio'],
  'www.antaranews.com': ['berita'],
  'www.tikwm.com': ['tiktok', 'ttaudio']
}

async function probe(host) {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 8000)
  try {
    const res = await fetch(`https://${host}/`, { headers: { 'user-agent': UA }, signal: ctl.signal, redirect: 'manual' })
    return { host, ok: true, status: res.status }
  } catch (e) {
    return { host, ok: false, why: describeNet(e) }
  } finally { clearTimeout(t) }
}

export default {
  name: 'cekfitur', aliases: ['tesfitur', 'cekhost'], ownerOnly: true, desc: 'Cek layanan luar mana yang tidak bisa dihubungi server ini (+ matikan fiturnya)',
  async run(ctx) {
    const mode = (ctx.args[0] || '').toLowerCase()
    const off = (ctx.db.settings.disabled ||= [])
    if (mode === 'nyalakan' || mode === 'on') {
      const all = new Set(Object.values(HOSTS).flat())
      const before = off.length
      ctx.db.settings.disabled = off.filter((n) => !all.has(n))
      ctx.save()
      return ctx.reply(box(ctx, 'Cek Fitur', [['Dinyalakan lagi', `${before - ctx.db.settings.disabled.length} fitur`]]))
    }
    await ctx.reply(ctx.f('♛ Memeriksa koneksi server ke layanan luar… (±10 detik)'))
    const hosts = Object.keys(HOSTS)
    const results = []
    for (let i = 0; i < hosts.length; i += 10) results.push(...await Promise.all(hosts.slice(i, i + 10).map(probe)))
    const bad = results.filter((r) => !r.ok)
    const affected = [...new Set(bad.flatMap((r) => HOSTS[r.host]))].sort()
    if (mode === 'matikan' || mode === 'off') {
      for (const n of affected) if (!off.includes(n)) off.push(n)
      ctx.save()
      return ctx.reply(box(ctx, 'Cek Fitur', [['Dimatikan', affected.length ? affected.map((n) => ctx.prefix + n).join(' ') : 'tidak ada, semua layanan terjangkau'], ['Nyalakan lagi', `${ctx.prefix}cekfitur nyalakan`]]))
    }
    const rows = [['Terjangkau', `${results.length - bad.length} dari ${results.length} layanan`]]
    for (const r of bad) rows.push([r.host, `${r.why}\n   ↳ ${HOSTS[r.host].map((n) => ctx.prefix + n).join(' ')}`])
    if (!bad.length) rows.push('Semua layanan terjangkau. Kalau ada fitur gagal, penyebabnya ada di layanannya (limit / berubah), lihat log konsol.')
    else rows.push(`Matikan semua fitur yang tidak terjangkau: ${ctx.prefix}cekfitur matikan`)
    await ctx.reply(box(ctx, 'Cek Fitur', rows))
  }
}
