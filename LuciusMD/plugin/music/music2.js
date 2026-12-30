// Lucius MD - zammsdev | Menu Music: tangga lagu & album (Deezer, tanpa kunci)
import { box, usage, getJson, guard, clip, idr } from '../../lib/inti/kit.js'
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
export default [
  {
    name: 'tanggalagu', aliases: ['chartlagu', 'toplagu'], desc: 'Tangga lagu teratas dunia (Deezer)',
    async run(ctx) { const d = (await getJson('https://api.deezer.com/chart/0/tracks?limit=10')).data; await ctx.reply(box(ctx, 'Tangga Lagu', d.map((t, i) => [`${i + 1}. ${clip(t.title, 30)}`, clip(t.artist.name, 28)]))) }
  },
  {
    name: 'topartis', aliases: ['chartartis'], desc: 'Artis teratas minggu ini (Deezer)',
    async run(ctx) { const d = (await getJson('https://api.deezer.com/chart/0/artists?limit=10')).data; await ctx.reply(box(ctx, 'Artis Teratas', d.map((a, i) => [`${i + 1}`, a.name]))) }
  },
  {
    name: 'cariablum', aliases: ['album'], desc: 'Info album & daftar lagu (Deezer)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'cariablum', 'cariablum Laskar Pelangi')
      const a = (await getJson(`https://api.deezer.com/search/album?q=${encodeURIComponent(ctx.text)}&limit=1`)).data?.[0]
      if (!a) throw new Error('album tidak ditemukan')
      const d = await getJson(`https://api.deezer.com/album/${a.id}`)
      await ctx.sock.sendMessage(ctx.from, { image: { url: d.cover_big }, caption: box(ctx, d.title, [['Artis', d.artist.name], ['Rilis', d.release_date], ['Jumlah lagu', d.nb_tracks], ['Durasi', mmss(d.duration)], ['Penggemar', idr(d.fans)], ...d.tracks.data.slice(0, 10).map((t, i) => [`${i + 1}`, clip(t.title, 50)])]) }, { quoted: ctx.m })
    }
  },
  {
    name: 'genrelagu', aliases: ['daftargenre'], desc: 'Daftar genre musik (Deezer)',
    async run(ctx) { const d = (await getJson('https://api.deezer.com/genre')).data.filter((g) => g.id); await ctx.reply(box(ctx, 'Genre Musik', [['Genre', d.map((g) => g.name).join(', ')]])) }
  }
].map(guard)
