// .spotify <judul / link> : info + lirik dalam 1 pesan, lalu audio. Mesin: downloader Mora, lirik LRCLIB.
import { usage, guard, clip } from '../../lib/inti/kit.js'
import { sendInteractive } from '../../lib/pesan/card.js'
import { download, searchSpotify } from '../../lib/situs/Downloader/unduh.js'
import { mp3Message } from '../../lib/modul/Audio/mp3.js'
import { getTrack, parseSpotifyUrl } from '../../lib/situs/Musik/spotifysearch.js'
import { lrclib, stripTimes } from '../../lib/situs/Musik/lrclib.js'
import { lirikUntuk } from '../../lib/modul/plugins/Musik/lirik.js'

const MAX_LIRIK = 3500
/** "4:31" atau milidetik / detik -> detik */
const detik = (d) => (typeof d === 'string' && d.includes(':') ? d.split(':').reduce((a, b) => a * 60 + Number(b), 0) : Number(d) > 10_000 ? Number(d) / 1000 : Number(d) || 0)
async function cariLirik(title, artist, durasi) {
  const teks = stripTimes(await _sp.lrclib(title, artist, detik(durasi)).catch(() => '') || '') || await _sp.lirikUntuk(title, artist).catch(() => '')
  return teks.length > MAX_LIRIK ? `${teks.slice(0, MAX_LIRIK).trimEnd()}\n…(lirik dipotong)` : teks
}

const dikenal = new Map() // url -> { title, artist } dari hasil pencarian
async function infoLagu(url) {
  if (dikenal.has(url)) return dikenal.get(url)
  const id = parseSpotifyUrl(url)?.id
  return id ? _sp.getTrack(id).catch(() => null) : null
}

export const _sp = { download, searchSpotify, getTrack, lrclib, lirikUntuk }
export default [{
  name: 'spotify', desc: 'Cari / unduh lagu Spotify', slow: true,
  async run(ctx) {
    if (!ctx.text) return usage(ctx, 'spotify <judul / link>', 'spotify sampai jadi debu')
    if (!/^https?:\/\//i.test(ctx.text)) {
      const list = await _sp.searchSpotify(ctx.text)
      if (!list.length) return ctx.fail('♛ Lagu tidak ditemukan.')
      for (const t of list) dikenal.set(t.url, t)
      if (dikenal.size > 300) dikenal.clear()
      const rows = list.map((t, i) => ({ header: '', title: clip(`${i + 1}. ${t.title}`, 24), description: clip([t.artist, t.duration].filter(Boolean).join(' · '), 60), id: `cmd:spotify ${t.url}` }))
      try {
        return await sendInteractive(ctx.sock, ctx.from, { body: `🎧 Hasil Spotify · ${clip(ctx.text, 40)}\nPilih lagunya di tombol bawah.`, flow: [{ name: 'single_select', params: { title: 'Pilih Lagu', sections: [{ title: 'Spotify', rows }] } }], quoted: ctx.quoted })
      } catch {
        return ctx.reply(list.map((t, i) => `${i + 1}. ${t.title} · ${t.artist}\n${ctx.prefix}spotify ${t.url}`).join('\n\n'))
      }
    }
    const r = await _sp.download('spotify', ctx.text)
    if (!r.audio?.buffer) return ctx.fail('♛ Audio tidak bisa diambil.')
    const info = await infoLagu(ctx.text)
    const title = info?.title || r.meta?.title || 'lagu'
    const artist = info?.artist || r.meta?.artist || ''
    const judul = String(artist ? `${artist} - ${title}` : title).replace(/[\\/:*?"<>|]/g, '_').slice(0, 90)
    const lirik = title !== 'lagu' ? await cariLirik(title, artist, info?.duration || r.meta?.duration) : ''
    await ctx.reply([`🎧 Judul · ${title}`, `🎤 Artis · ${artist || 'tidak diketahui'}`, `⛧ Sumber · ${ctx.text}`, '', '♛ Lirik Lagu ♛', '', lirik || 'Lirik tidak ditemukan.'].join('\n'))
    await ctx.sock.sendMessage(ctx.from, await mp3Message(r.audio.buffer, judul), { quoted: ctx.m })
  }
}].map(guard)
