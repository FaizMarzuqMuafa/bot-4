// Lucius MD - zammsdev | Menu Anime Lengkap (YLnime)
import {
  home, search, ongoing, completed, movies, latestUploads,
  recommendations, catalog, genres, byGenre, schedule,
  detail, episodes, stream
} from '../../lib/situs/Anime/ylnime.mjs'
import fs from 'fs'
import { box, usage, clip } from '../../lib/inti/kit.js'
import { kartu, perintah, buka, daftar } from '../../lib/pesan/tombol.js'
import { kolaseAnime } from '../../lib/pesan/animekolase.js'
import { unduhVideo } from '../../lib/media/animeunduh.js'

const WEB = 'https://ylnime.com/'
const PER = 20
const RESO = ['360p', '480p', '720p', '1080p']
const potong = (s, n = 60) => String(s || '-').length > n ? String(s).slice(0, n - 1) + '…' : String(s || '-')
/** scraper mengembalikan array ATAU { items } */
const isi = (r) => (Array.isArray(r) ? r : r?.items || [])
const webAnime = (slug) => `${WEB}?series=${encodeURIComponent(slug)}`
/** daftar terakhir tiap chat, untuk tombol pindah halaman */
const simpan = new Map()

const garis = '✦ ━━━━━ ♛ ━━━━━ ✦'

async function kirimDaftarAnime(ctx, judul, items = [], extraBtn = [], hal = 1) {
  if (!items.length) return ctx.reply(ctx.f('♛ Data anime tidak ditemukan.'))
  simpan.set(ctx.from, { judul, items, extraBtn })
  if (simpan.size > 200) simpan.delete(simpan.keys().next().value)
  const total = Math.ceil(items.length / PER)
  hal = Math.min(total, Math.max(1, hal))
  const list = items.slice((hal - 1) * PER, hal * PER)
  const teks = [
    ctx.f(`♛ ${judul} ♛`),
    garis,
    ...list.map((a, i) => `${String(i + 1).padStart(2, '0')} ┆ ${potong(a.title, 26)}`),
    garis,
    ctx.f(`⛧ ${items.length} anime${total > 1 ? ` · halaman ${hal}/${total}` : ''}`),
    ctx.f('⛧ Pilih nomor di tombol bawah')
  ].join('\n')
  const rows = list.map((a, i) => ({
    title: potong(`${i + 1}. ${a.title}`, 24),
    description: potong([a.rating ? `★${a.rating}` : '', a.note || a.status || ''].filter(Boolean).join(' · ') || a.title, 60),
    id: `cmd:animedetail ${a.slug}`
  }))
  const flow = [daftar('Pilih Anime', rows)]
  if (hal > 1) flow.push(perintah('Sebelumnya', `animehal ${hal - 1}`))
  if (hal < total) flow.push(perintah('Selanjutnya', `animehal ${hal + 1}`))
  flow.push(...extraBtn)
  const image = await kolaseAnime(list, judul).catch((e) => { console.log('[ANIME] kolase gagal:', e?.message || e); return null })
  return kartu(ctx, teks, flow, image ? { image } : undefined)
}

const tombolEpisode = (slug, eps) => eps.slice(-25).reverse().map((e) => ({
  title: `Episode ${e.number ?? e.id}`,
  description: potong(e.date || 'Unduh / nonton', 60),
  id: `cmd:animedl ${slug} ${e.number ?? e.id}`
}))

/** kartu pilihan: hanya resolusi yang tersedia, Nonton di Web paling bawah. Server dipilih otomatis. */
async function pilihUnduh(ctx, slug, ep) {
  const { d, found, res, web } = await ambilEpisode(slug, ep)
  // daftar resolusi dari server sering tidak lengkap, jadi tiap resolusi dicek langsung
  const cek = await Promise.all(RESO.map(async (r) => {
    const x = r === res.resolution ? res : await stream(slug, found.id, r).catch(() => null)
    // hanya dihitung kalau server benar-benar memberi resolusi yang diminta
    return x?.streams?.some((v) => String(v.resolution).includes(r.slice(0, -1))) ? r : null
  }))
  const ada = cek.filter(Boolean)
  if (!ada.length) ada.push(res.resolution)
  const teks = [
    ctx.f('♛ Unduh & Nonton ♛'),
    garis,
    `*${d.title}*`,
    `⛧ Episode · ${found.number ?? ep}`,
    `⛧ Resolusi · ${ada.join(' · ')}`,
    garis,
    ctx.f('⛧ Klik resolusi, video langsung dikirim')
  ].join('\n')
  const flow = [...ada.map((r) => perintah(`Unduh ${r}`, `animedl ${slug} ${found.number ?? ep} ${r}`)), buka('Nonton di Web', web)]
  return kartu(ctx, teks, flow, d.cover ? { image: { url: new URL(d.cover, WEB).href } } : undefined)
}

async function ambilEpisode(slug, ep, reso = '720p') {
  const d = await detail(slug)
  const found = d.episodes.find((e) => String(e.number) === String(ep) || e.id === String(ep))
  if (!found) throw new Error(`episode ${ep} tidak ditemukan`)
  let res, galat
  for (const r of [reso, ...RESO.filter((x) => x !== reso)]) {
    try { res = await stream(slug, found.id, r); break } catch (e) { galat = e }
  }
  if (!res) throw galat
  return { d, found, res, web: found.url || webAnime(slug) }
}

async function kirimVideo(ctx, slug, ep, reso) {
  const { d, found, res, web } = await ambilEpisode(slug, ep, reso)
  let lalu = 0
  const onPersen = (n) => {
    if (Date.now() - lalu < 3000) return
    lalu = Date.now()
    ctx.card?.edit(`> ⏳ Mengunduh ${reso} · ${n}%\n> ${'▰'.repeat(Math.round(n / 10))}${'▱'.repeat(10 - Math.round(n / 10))}`)
  }
  let hasil
  try {
    hasil = await unduhVideo(res.streams, { maxMB: ctx.config.animeMaxMB || 400, onPersen })
  } catch (e) {
    ctx.markFailed()
    return kartu(ctx, ctx.f(`♛ Gagal mengunduh · ${potong(e?.message || e, 100)}\n⛧ Coba resolusi lebih kecil atau nonton di web`), [buka('Nonton di Web', web)])
  }
  const mb = hasil.size / 1048576
  const caption = [`*${d.title}*`, `⛧ Episode · ${found.number ?? ep}`, `⛧ Resolusi · ${res.resolution}`, `⛧ Ukuran · ${mb.toFixed(1)} MB`].join('\n')
  const nama = `${d.title} - Ep ${found.number ?? ep} [${res.resolution}].mp4`.replace(/[\\/:*?"<>|]/g, '')
  try {
    // video besar dikirim sebagai dokumen supaya tidak ditolak / dikompres WhatsApp
    const media = mb <= 90 ? { video: { url: hasil.file }, mimetype: 'video/mp4' } : { document: { url: hasil.file }, mimetype: 'video/mp4', fileName: nama }
    await ctx.sock.sendMessage(ctx.from, { ...media, caption }, { quoted: ctx.quoted })
  } finally {
    fs.rmSync(hasil.file, { force: true })
  }
}

export default [
  {
    name: 'anime',
    aliases: ['animemenu', 'ylnime', 'nontonanime'],
    desc: 'Menu anime lengkap: pilihan anime, cari, unduh & nonton di web',
    async run(ctx) {
      if (ctx.text) {
        const res = await search(ctx.text).catch((e) => { throw new Error(e?.message || 'Gagal mencari anime') })
        return kirimDaftarAnime(ctx, `Cari Anime: ${ctx.text}`, isi(res), [perintah('Menu Anime', 'anime')])
      }
      const p = ctx.prefix || '.'
      const teks = [
        ctx.f('♛ Anime Lucius ♛'),
        garis,
        ctx.f('⛧ Nonton & unduh anime sub indo'),
        `⛧ Cari · ${p}anime <judul>`,
        garis,
        ctx.f('⛧ Pilih lewat tombol di bawah')
      ].join('\n')
      const flow = [
        { name: 'single_select', params: { title: 'Jelajahi Anime', sections: [
          { title: 'Tontonan', rows: [
            { title: 'Beranda', description: 'Baru rilis & populer', id: 'cmd:animehome' },
            { title: 'Sedang Tayang', description: 'Anime ongoing', id: 'cmd:animeongoing' },
            { title: 'Sudah Tamat', description: 'Anime completed', id: 'cmd:animecompleted 1' },
            { title: 'Movie', description: 'Film anime', id: 'cmd:animemovie' }
          ] },
          { title: 'Temukan', rows: [
            { title: 'Episode Terbaru', description: 'Baru diunggah', id: 'cmd:animelatest 1' },
            { title: 'Rekomendasi', description: 'Anime pilihan', id: 'cmd:animerekomen' },
            { title: 'Jadwal Rilis', description: 'Tayang 7 hari', id: 'cmd:animejadwal' },
            { title: 'Genre', description: 'Telusuri per genre', id: 'cmd:animegenre' }
          ] }
        ] } },
        buka('Nonton di Web', WEB)
      ]
      const image = await ongoing().then((r) => (isi(r).length ? kolaseAnime(isi(r).slice(0, 8), 'Anime Lucius') : null)).catch(() => null)
      return kartu(ctx, teks, flow, image ? { image } : undefined)
    }
  },
  {
    name: 'animehal',
    hide: true,
    desc: 'Pindah halaman daftar anime',
    async run(ctx) {
      const s = simpan.get(ctx.from)
      if (!s) return ctx.reply(ctx.f('♛ Daftar sudah kedaluwarsa, buka lagi lewat .anime'))
      return kirimDaftarAnime(ctx, s.judul, s.items, s.extraBtn, parseInt(ctx.args?.[0], 10) || 1)
    }
  },
  {
    name: 'animehome',
    aliases: ['animeberanda'],
    desc: 'Beranda anime YLnime (hero, baru rilis, ongoing)',
    async run(ctx) {
      const data = await home()
      const list = [...new Map([...(data.hero || []), ...(data.latest || [])].filter((a) => a.slug).map((a) => [a.slug, a])).values()]
      return kirimDaftarAnime(ctx, 'Beranda YLnime', list, [
        perintah('Ongoing', 'animeongoing'),
        buka('Buka Web', 'https://ylnime.com/')
      ])
    }
  },
  {
    name: 'animesearch',
    aliases: ['carianime', 'animes'],
    desc: 'Cari judul anime di YLnime',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'animesearch', 'animesearch naruto')
      const res = await search(ctx.text)
      return kirimDaftarAnime(ctx, `Hasil Cari: ${ctx.text}`, isi(res), [
        buka('Cari di Web', `https://ylnime.com/?s=${encodeURIComponent(ctx.text)}`)
      ])
    }
  },
  {
    name: 'animeongoing',
    aliases: ['ongoing'],
    desc: 'Daftar anime ongoing',
    async run(ctx) {
      const res = await ongoing()
      return kirimDaftarAnime(ctx, 'Anime Ongoing', isi(res), [perintah('Update Baru', 'animelatest 1')])
    }
  },
  {
    name: 'animecompleted',
    aliases: ['animetamat', 'completed'],
    desc: 'Daftar anime completed/tamat',
    async run(ctx) {
      const page = Math.max(1, parseInt(ctx.args?.[0] || '1', 10) || 1)
      const res = await completed(page)
      const items = isi(res)
      return kirimDaftarAnime(ctx, `Anime Completed (Hal ${page})`, items, [
        perintah(`Hal ${page + 1}`, `animecompleted ${page + 1}`)
      ])
    }
  },
  {
    name: 'animemovie',
    aliases: ['animemovies'],
    desc: 'Daftar anime movie',
    async run(ctx) {
      const res = await movies()
      return kirimDaftarAnime(ctx, 'Anime Movie', isi(res), [perintah('Menu Anime', 'anime')])
    }
  },
  {
    name: 'animelatest',
    aliases: ['animebaru', 'animeupdate'],
    desc: 'Episode anime terbaru',
    async run(ctx) {
      const page = Math.max(1, parseInt(ctx.args?.[0] || '1', 10) || 1)
      const res = await latestUploads(page)
      const items = isi(res)
      return kirimDaftarAnime(ctx, `Update Terbaru (Hal ${page})`, items, [
        perintah(`Hal ${page + 1}`, `animelatest ${page + 1}`)
      ])
    }
  },
  {
    name: 'animerekomen',
    aliases: ['animerekomendasi'],
    desc: 'Rekomendasi anime pilihan',
    async run(ctx) {
      const res = await recommendations()
      return kirimDaftarAnime(ctx, 'Rekomendasi Anime', isi(res), [perintah('Menu Anime', 'anime')])
    }
  },
  {
    name: 'animekatalog',
    aliases: ['kataloganime'],
    desc: 'Katalog anime berdasarkan huruf (A-Z / #)',
    async run(ctx) {
      const letter = (ctx.args?.[0] || '#').toUpperCase().slice(0, 1)
      const res = await catalog(letter)
      const items = isi(res)
      return kirimDaftarAnime(ctx, `Katalog Anime: ${letter}`, items, [perintah('Menu Anime', 'anime')])
    }
  },
  {
    name: 'animegenre',
    aliases: ['genreanime'],
    desc: 'Daftar genre anime atau filter per genre',
    async run(ctx) {
      const g = ctx.args?.[0]
      if (!g) {
        const list = await genres()
        const arr = Array.isArray(list) ? list : isi(list)
        const teks = box(ctx, 'Genre Anime', [['Total', arr.length], ['Daftar', arr.map((x) => typeof x === 'string' ? x : (x.name || x.slug)).join(', ')]])
        const rows = arr.slice(0, 20).map((x) => {
          const val = typeof x === 'string' ? x : (x.slug || x.name)
          const label = typeof x === 'string' ? x : (x.name || x.slug)
          return { title: potong(label, 24), description: `Filter genre ${label}`, id: `cmd:animegenre ${val} 1` }
        })
        return kartu(ctx, teks, [daftar('Pilih Genre', rows)])
      }
      const page = Math.max(1, parseInt(ctx.args?.[1] || '1', 10) || 1)
      const res = await byGenre(g, page)
      const items = isi(res)
      return kirimDaftarAnime(ctx, `Genre: ${g} (Hal ${page})`, items, [
        perintah(`Hal ${page + 1}`, `animegenre ${g} ${page + 1}`)
      ])
    }
  },
  {
    name: 'animejadwal',
    aliases: ['jadwalanime', 'animeschedule'],
    desc: 'Jadwal rilis anime 7 hari ke depan',
    async run(ctx) {
      const res = await schedule()
      const days = Array.isArray(res) ? res : (res.days || res.schedule || Object.entries(res || {}))
      const lines = days.slice(0, 7).map((d) => {
        if (Array.isArray(d)) return `*${d[0]}*: ${(d[1] || []).length} anime`
        const title = d.day || d.date || d.label || 'Hari'
        const list = (d.items || d.animes || d.list || []).map((a) => a.title || a).slice(0, 5).join(', ')
        return `*${title}*: ${list || '-'}`
      })
      const teks = box(ctx, 'Jadwal Rilis Anime', [['Jadwal', lines.join('\n')]])
      return kartu(ctx, teks, [perintah('Menu Anime', 'anime'), buka('Nonton di Web', 'https://ylnime.com/')])
    }
  },
  {
    name: 'animedetail',
    aliases: ['detailanime'],
    desc: 'Detail anime lengkap dengan tombol episode, unduh & nonton di web',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'animedetail', 'animedetail hotaru-yomeiri-sub-indo')
      const slug = ctx.args[0]
      const d = await detail(slug)
      const eps = d.episodes || []
      const webUrl = d.url || `https://ylnime.com/?series=${encodeURIComponent(slug)}`
      const teks = box(ctx, d.title || slug, [
        ['Status', d.status || '-'],
        ['Tipe', d.type || '-'],
        ['Tahun', d.year || '-'],
        ['Rating', d.rating ? `★ ${d.rating}` : '-'],
        ['Genre', Array.isArray(d.genres) ? d.genres.join(', ') : (d.genres || '-')],
        ['Episode', `${eps.length} episode`],
        ['Sinopsis', clip(d.synopsis || d.description || '-', 500)]
      ])
      const rows = tombolEpisode(slug, eps)
      const flow = []
      if (rows.length) flow.push(daftar('Pilih Episode (Unduh/Stream)', rows))
      flow.push(perintah('Semua Episode', `animeeps ${slug}`))
      flow.push(buka('Nonton di Web', webUrl))
      const media = d.cover ? { image: { url: d.cover } } : undefined
      return kartu(ctx, teks, flow, media)
    }
  },
  {
    name: 'animeeps',
    aliases: ['animeepisode', 'epsanime'],
    desc: 'Daftar episode dari anime tertentu',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'animeeps', 'animeeps hotaru-yomeiri-sub-indo')
      const slug = ctx.args[0]
      const res = await episodes(slug)
      const eps = isi(res)
      if (!eps.length) return ctx.reply(ctx.f('♛ Episode tidak ditemukan.'))
      const teks = box(ctx, `Daftar Episode (${slug})`, [
        ['Total', `${eps.length} episode`],
        ['Terbaru', eps.slice(-10).reverse().map((e) => `Ep ${e.number ?? e.episode ?? e.id}`).join(', ')]
      ])
      const rows = tombolEpisode(slug, eps)
      return kartu(ctx, teks, [
        daftar('Pilih Episode', rows),
        buka('Nonton di Web', `https://ylnime.com/?series=${encodeURIComponent(slug)}`)
      ])
    }
  },
  {
    name: 'animedl',
    aliases: ['animedownload', 'unduhanime', 'animestream', 'nonton'],
    desc: 'Pilih resolusi lalu unduh episode anime',
    slow: true,
    async run(ctx) {
      const [slug, ep, reso] = ctx.args || []
      if (!slug || !ep) return usage(ctx, 'animedl', 'animedl hotaru-yomeiri-sub-indo 1')
      if (/^(360|480|720|1080)p$/i.test(reso || '')) return kirimVideo(ctx, slug, ep, reso.toLowerCase())
      return pilihUnduh(ctx, slug, ep)
    }
  }
]
