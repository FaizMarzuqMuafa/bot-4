// .pinterest .waifu .neko - Lucius MD · Zammsdev
import { usage, guard, request, getJson, getBuffer } from '../../lib/inti/kit.js'
import { sendAlbum as albumCadangan } from '../../lib/modul/Core/album.js'

// Sama seperti Mora: utamakan sendAlbum milik zammsdev-baileys, cadangan album.js
async function kirimAlbum(sock, jid, list, opts) {
  const Z = await import('zammsdev-baileys')
  return Z.sendAlbum ? Z.sendAlbum(sock, jid, list, { ...opts, mode: 'manual' }) : albumCadangan(sock, jid, list, opts)
}
export const _pin = { album: kirimAlbum }

export async function cariPin(q) {
  const data = encodeURIComponent(JSON.stringify({ options: { query: q, scope: 'pins', page_size: 50 }, context: {} }))
  const j = await request(`https://id.pinterest.com/resource/BaseSearchResource/get/?source_url=${encodeURIComponent(`/search/pins/?q=${q}`)}&data=${data}`, {
    headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36', 'x-pinterest-pws-handler': 'www/search/[scope].js', 'x-requested-with': 'XMLHttpRequest', accept: 'application/json' }
  })
  return (j?.resource_response?.data?.results || []).map((p) => p?.images?.orig?.url).filter(Boolean)
}

const anime = (name) => ({
  name, desc: `Gambar anime ${name}`, slow: true,
  async run(ctx) {
    const r = (await getJson(`https://nekos.best/api/v2/${name}`))?.results?.[0]
    if (!r?.url) return ctx.fail('♛ Gambar tidak tersedia.')
    await ctx.sock.sendMessage(ctx.from, { image: await getBuffer(r.url), caption: `✦ ${name}${r.artist_name ? ` · karya ${r.artist_name}` : ''}` }, { quoted: ctx.quoted })
  }
})

export default [
  {
    name: 'pinterest', aliases: ['pin'], desc: 'Cari gambar Pinterest (.pin kucing | 20)', slow: true,
    async run(ctx) {
      const [kata, jumlah] = ctx.text.split('|')
      const q = String(kata || '').trim()
      const n = Math.min(30, Math.max(1, parseInt(jumlah, 10) || 10))
      if (!q) return usage(ctx, 'pinterest <cari gambar> | <jumlah, maks 30>', 'pin doraemon | 20')
      const urls = (await cariPin(q)).sort(() => Math.random() - 0.5).slice(0, n)
      const foto = (await Promise.all(urls.map((u) => getBuffer(u).catch(() => null)))).filter(Boolean)
      if (!foto.length) return ctx.fail('♛ Pinterest tidak memberi hasil.')
      await _pin.album(ctx.sock, ctx.from, foto, { caption: `✦ ${q} · ${foto.length} gambar`, quoted: ctx.m })
    }
  },
  anime('waifu'),
  anime('neko')
].map(guard)
