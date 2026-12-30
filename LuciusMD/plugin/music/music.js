// Lucius MD - zammsdev | Menu Music (API publik resmi tanpa kunci; cuplikan 30 detik)
import { box, usage, getJson, getBuffer, guard, clip } from '../../lib/inti/kit.js'

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

async function sendPreview(ctx, { title, artist, album, cover, url, extra = [] }) {
  const cap = box(ctx, 'Musik', [['Judul', title], ['Artis', artist], album && ['Album', album], ...extra, ['Catatan', 'cuplikan 30 detik']])
  if (cover) await ctx.sock.sendMessage(ctx.from, { image: { url: cover }, caption: cap }, { quoted: ctx.m }).catch(() => ctx.reply(cap))
  else await ctx.reply(cap)
  const audio = await getBuffer(url, { max: 8 * 1024 * 1024 })
  await ctx.sock.sendMessage(ctx.from, { audio, mimetype: 'audio/mpeg', fileName: `${title}.mp3` }, { quoted: ctx.m })
}

export default [
  {
    name: 'deezer', aliases: ['musik', 'lagu'], desc: 'Cari lagu & kirim cuplikan (Deezer)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'deezer', 'deezer Tulus Hati-Hati di Jalan')
      const t = (await getJson(`https://api.deezer.com/search?q=${encodeURIComponent(ctx.text)}&limit=1`)).data?.[0]
      if (!t?.preview) throw new Error('lagu tidak ditemukan')
      await sendPreview(ctx, { title: t.title, artist: t.artist.name, album: t.album.title, cover: t.album.cover_big, url: t.preview, extra: [['Durasi', mmss(t.duration)]] })
    }
  },
  {
    name: 'itunes', aliases: ['applemusic'], desc: 'Cari lagu & kirim cuplikan (iTunes)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'itunes', 'itunes Sheila on 7 Dan')
      const t = (await getJson(`https://itunes.apple.com/search?term=${encodeURIComponent(ctx.text)}&media=music&entity=song&limit=1&country=ID`)).results?.[0]
      if (!t?.previewUrl) throw new Error('lagu tidak ditemukan')
      const m = await getBuffer(t.previewUrl, { max: 8 * 1024 * 1024 })
      const cap = box(ctx, 'Musik', [['Judul', t.trackName], ['Artis', t.artistName], ['Album', t.collectionName], ['Rilis', t.releaseDate?.slice(0, 10)], ['Genre', t.primaryGenreName], ['Catatan', 'cuplikan 30 detik']])
      await ctx.sock.sendMessage(ctx.from, { image: { url: t.artworkUrl100.replace('100x100', '600x600') }, caption: cap }, { quoted: ctx.m }).catch(() => ctx.reply(cap))
      await ctx.sock.sendMessage(ctx.from, { audio: m, mimetype: 'audio/mp4', fileName: `${t.trackName}.m4a` }, { quoted: ctx.m })
    }
  },
  {
    name: 'carilagu', aliases: ['searchmusic', 'daftarlagu'], desc: 'Daftar 8 hasil lagu (Deezer)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'carilagu', 'carilagu Dewa 19')
      const d = (await getJson(`https://api.deezer.com/search?q=${encodeURIComponent(ctx.text)}&limit=8`)).data
      if (!d?.length) throw new Error('lagu tidak ditemukan')
      await ctx.reply(box(ctx, 'Hasil Lagu', d.map((t, i) => [`${i + 1}. ${clip(t.title, 30)}`, `${clip(t.artist.name, 24)} · ${mmss(t.duration)}`])) + `\n${ctx.f('⛧ Kirim cuplikan:')} ${ctx.prefix}deezer <judul>`)
    }
  },
  {
    name: 'artis', aliases: ['artist'], desc: 'Info & lagu teratas seorang artis (Deezer)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'artis', 'artis Noah')
      const a = (await getJson(`https://api.deezer.com/search/artist?q=${encodeURIComponent(ctx.text)}&limit=1`)).data?.[0]
      if (!a) throw new Error('artis tidak ditemukan')
      const top = (await getJson(`https://api.deezer.com/artist/${a.id}/top?limit=5`)).data || []
      await ctx.sock.sendMessage(ctx.from, { image: { url: a.picture_big }, caption: box(ctx, a.name, [['Penggemar', Number(a.nb_fan).toLocaleString('id-ID')], ['Album', a.nb_album], ...top.map((t, i) => [`Top ${i + 1}`, t.title])]) }, { quoted: ctx.m })
    }
  }
].map(guard)
