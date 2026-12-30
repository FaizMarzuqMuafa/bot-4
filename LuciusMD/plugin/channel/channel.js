// Menu Channel: cek, ikuti, dan kirim ke saluran
import { usage, guard, box, mediaOf, downloadMedia } from '../../lib/inti/kit.js'
import { ffmpeg } from '../../lib/inti/ffmpeg.js'
import { kartu, daftar, perintah, salin, buka } from '../../lib/pesan/tombol.js'
import { resolveChannel, isNewsletterJid } from '../../lib/mora/Library/Channel/channel.js'

/** link saluran / kode / ID @newsletter -> metadata.
 * Pakai resolveChannel (sudah ada cadangan query mentah kalau library gagal
 * mem-parse balasan WhatsApp jadi JSON — itu penyebab error ".cekch" sebelumnya). */
async function saluran(ctx, ref) {
  const raw = String(ref || '').trim()
  const r = await resolveChannel(ctx.sock, raw, { withWeb: true })
  if (r.meta) {
    const m = r.meta
    return { id: m.id, nama: m.name || r.web?.name || m.id, desc: m.desc || r.web?.desc || '', pengikut: m.subs || undefined, kode: m.invite || r.code }
  }
  // Metadata gagal total (link mati / private), tapi ID-nya sendiri sudah valid
  if (isNewsletterJid(raw)) return { id: raw, nama: raw, desc: '', pengikut: undefined, kode: r.code }
  throw new Error(`saluran tidak ditemukan${r.errors[0] ? ` (${r.errors[0]})` : ''}`)
}

const aksi = (name, fn, label) => ({
  name, ownerOnly: true, usage: '<link saluran>', desc: label,
  async run(ctx) {
    if (!ctx.args[0]) return usage(ctx, `${name} <link saluran>`, `${name} https://whatsapp.com/channel/xxxx`)
    const s = await saluran(ctx, ctx.args[0])
    await ctx.sock[fn](s.id)
    await ctx.reply(box(ctx, label, [['Saluran', s.nama]]))
  }
})

const cmds = [
  {
    name: 'channel', aliases: ['menuch', 'menuchannel'], desc: 'Menu channel bertombol',
    async run(ctx) {
      const p = ctx.prefix
      const list = [['cekch', 'Info & ID saluran'], ['chfollow', 'Ikuti saluran'], ['chunfollow', 'Berhenti ikuti'], ['chmute', 'Bisukan'], ['chunmute', 'Bunyikan'], ['chcreate', 'Buat saluran'], ['upch', 'Kirim pesan/media ke saluran'], ['chvn', 'Kirim voice note ke saluran']]
      await kartu(ctx, ['♛ Menu Channel ♛', '', ...list.map(([c, d]) => `⛧ ${p}${c} · ${d}`)].join('\n'),
        [daftar('📢 Pilih Fitur Channel', list.map(([c, d]) => ({ header: '', title: c, description: d, id: `cmd:${c}` })))])
    }
  },
  {
    name: 'cekch', aliases: ['idch', 'cekidch', 'stalkch'], usage: '<link saluran>', desc: 'Info & ID saluran',
    async run(ctx) {
      if (!ctx.args[0]) return usage(ctx, 'cekch <link saluran>', 'cekch https://whatsapp.com/channel/xxxx')
      const s = await saluran(ctx, ctx.args[0])
      const link = s.kode ? `https://whatsapp.com/channel/${s.kode}` : ''
      const tombol = [salin('📑 Salin ID', s.id)]
      if (link) tombol.push(buka('📢 Buka Saluran', link))
      await kartu(ctx, ['♛ Info Saluran ♛', `⛧ Nama · ${s.nama}`, `⛧ ID · ${s.id}`, `⛧ Pengikut · ${s.pengikut ?? '-'}`, s.desc && `⛧ Deskripsi · ${s.desc.slice(0, 300)}`].filter(Boolean).join('\n'),
        tombol)
    }
  },
  aksi('chfollow', 'newsletterFollow', 'Ikuti saluran'),
  aksi('chunfollow', 'newsletterUnfollow', 'Berhenti mengikuti saluran'),
  aksi('chmute', 'newsletterMute', 'Bisukan saluran'),
  aksi('chunmute', 'newsletterUnmute', 'Bunyikan saluran'),
  {
    name: 'chcreate', ownerOnly: true, usage: '<nama> | <deskripsi>', desc: 'Buat saluran baru',
    async run(ctx) {
      const [nama, ...d] = ctx.text.split('|').map((x) => x.trim())
      if (!nama) return usage(ctx, 'chcreate <nama> | <deskripsi>', 'chcreate Info Lucius | Kabar fitur')
      const r = await ctx.sock.newsletterCreate(nama.slice(0, 100), d.join('|') || undefined)
      await ctx.reply(box(ctx, 'Saluran Dibuat', [['Nama', nama], ['ID', r?.id || '-']]))
    }
  },
  {
    name: 'upch', aliases: ['kirimch'], ownerOnly: true, usage: '<link/ID saluran> [teks] (atau reply media)', desc: 'Kirim teks / foto / video / audio ke saluran',
    async run(ctx) {
      const [ref, ...sisa] = ctx.args
      const teks = sisa.join(' ')
      const med = mediaOf(ctx.m, ['imageMessage', 'videoMessage', 'audioMessage'])
      if (!ref || (!teks && !med)) return usage(ctx, 'upch <link saluran> <teks>', 'upch https://whatsapp.com/channel/xxxx halo')
      const s = await saluran(ctx, ref)
      let isi = { text: teks }
      if (med) {
        const buf = await downloadMedia(ctx.sock, med)
        const jenis = med.type.replace('Message', '')
        isi = jenis === 'audio' ? { audio: buf, mimetype: med.node.mimetype || 'audio/mpeg' } : { [jenis]: buf, caption: teks }
      }
      await ctx.sock.sendMessage(s.id, isi)
      await ctx.reply(box(ctx, 'Terkirim', [['Saluran', s.nama]]))
    }
  },
  {
    name: 'chvn', ownerOnly: true, usage: '<link saluran> (reply audio/video)', desc: 'Kirim voice note ke saluran',
    async run(ctx) {
      const med = mediaOf(ctx.m, ['audioMessage', 'videoMessage'])
      if (!ctx.args[0] || !med) return usage(ctx, 'chvn <link saluran> (reply audio)', 'chvn https://whatsapp.com/channel/xxxx')
      const s = await saluran(ctx, ctx.args[0])
      const ogg = await ffmpeg(await downloadMedia(ctx.sock, med), med.type === 'videoMessage' ? 'mp4' : 'mp3', ['-i', '{in}', '-vn', '-c:a', 'libopus', '-b:a', '64k', '-ac', '1', '{out}'], 'ogg')
      await ctx.sock.sendMessage(s.id, { audio: ogg, mimetype: 'audio/ogg; codecs=opus', ptt: true })
      await ctx.reply(box(ctx, 'VN Terkirim', [['Saluran', s.nama]]))
    }
  }
]
export default cmds.map(guard)
