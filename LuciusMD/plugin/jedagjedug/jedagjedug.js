// Menu Jedag Jedug: template dari templateviral.web.id + render sendiri
import { box, usage, guard, clip, idr } from '../../lib/inti/kit.js'
import { _jj, mulaiSesi, lihatSesi, batalSesi, jalankan, unduhSitus, kartu, tombol, bilah } from '../../lib/media/jjsesi.js'

const antrean = new Map() // sender -> queueKey (rahasia, tidak ditampilkan)
const nomor = (t) => (/^\d+$/.test(t || '') ? t : '')
const info = (i) => `${i.ratio || '-'} · ${i.durationSeconds ? Math.round(i.durationSeconds) + ' dtk' : '-'} · ${i.photoSlots ?? '?'} media`

async function daftar(ctx, judul, opts, cmd) {
  const args = [...ctx.args]
  const hal = args.length > 1 && /^h\d+$/i.test(args.at(-1)) ? Math.max(1, Number(args.pop().slice(1))) : 1
  const q = args.join(' ')
  const r = await _jj.tv.listTemplates({ ...opts(q), offset: (hal - 1) * 10, limit: 10 })
  if (!r.items?.length) return ctx.fail('♛ Template tidak ditemukan.')
  const rows = r.items.map((i) => ({ header: '', title: clip(i.title, 24), description: `${i.appName} · ${info(i)}`, id: `cmd:jj ${i.id}` }))
  const flow = [{ name: 'single_select', params: { title: '🎬 Pilih Template', sections: [{ title: judul, rows }] } }]
  if (r.items.length === 10) flow.push(tombol('➡ Halaman Berikut', `${cmd} ${q} h${hal + 1}`.replace(/\s+/g, ' ')))
  await kartu(ctx.sock, ctx.from, `⚡ *${judul.toUpperCase()}* · hal ${hal}\n\nPilih template di tombol bawah, video contohnya dikirim dulu.`, flow, ctx.quoted)
}

async function preview(ctx, d, caption) {
  const video = d.previewUrl && await unduhSitus(d.previewUrl).catch((e) => (console.log('[jj] preview gagal:', e.message), null))
  if (video) return ctx.sock.sendMessage(ctx.from, { video, mimetype: 'video/mp4', caption }, { quoted: ctx.quoted })
  const image = await unduhSitus(d.coverUrl).catch(() => null)
  if (image) return ctx.sock.sendMessage(ctx.from, { image, caption }, { quoted: ctx.quoted })
  return ctx.reply(caption)
}

/** video contoh dulu, lalu kartu pilihan */
async function lihat(ctx, id) {
  const [d, j] = await Promise.all([_jj.tv.templateDetail(id), _jj.tv.templateJob(id)])
  await preview(ctx, d, `🎬 *Contoh* · ${clip(d.title, 60)}`)
  const butuh = j.slots?.length || j.slotCount || 1
  await kartu(ctx.sock, ctx.from, [`⚡ *${clip(d.title, 60)}*`, '', `⛧ Aplikasi · ${d.appName}`, `⛧ Rasio · ${d.ratio || '-'}`, `⛧ Durasi · ${Math.round(j.durationSeconds || d.durationSeconds || 0)} detik`, `⛧ Butuh · ${butuh} media`, '', 'Cocok? Tekan *Pakai*, lalu kirim fotonya.'].join('\n'),
    [tombol('✅ Pakai Template', `jjpakai ${d.id}`), tombol('🔁 Template Lain', 'jjlist')], ctx.quoted)
}

const cmds = [
  {
    name: 'jjsearch', aliases: ['jjcari'], slow: true, desc: 'Cari template jedag jedug (judul / lagu / kreator)',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'jjsearch <kata>', 'jjsearch pak ko di')
      await daftar(ctx, 'Hasil Cari', (q) => ({ query: q.slice(0, 80) }), 'jjsearch')
    }
  },
  {
    name: 'jjlist', slow: true, desc: 'Daftar template (am / capcut)',
    async run(ctx) {
      await daftar(ctx, 'Daftar Template', (q) => ({ app: /^am$|alight/i.test(q) ? 'alight-motion' : /capcut|^cc$/i.test(q) ? 'capcut' : undefined, seed: 1 }), 'jjlist')
    }
  },
  {
    name: 'jjinfo', slow: true, desc: 'Detail template + preview',
    async run(ctx) {
      const id = nomor(ctx.args[0])
      if (!id) return usage(ctx, 'jjinfo <id>', 'jjinfo 208')
      const [d, j] = await Promise.all([_jj.tv.templateDetail(id), _jj.tv.templateJob(id)])
      const teks = (j.texts || []).map((t) => t.text).filter(Boolean)
      await preview(ctx, d, box(ctx, clip(d.title, 60), [
        ['id', d.id], ['app', d.appName], ['rasio', d.ratio || '-'], ['durasi', `${Math.round(j.durationSeconds || d.durationSeconds || 0)} detik`],
        ['butuh', `${j.slotCount} media`], ['kreator', d.tiktokUsername || d.author?.name || d.author || '-'],
        teks.length && ['teks asli', clip(teks.join(' / '), 200)], d.packageId && ['paket', d.packageId],
        d.related?.length && ['mirip', d.related.slice(0, 5).map((r) => r.id).join(', ')], `Buat · ${ctx.prefix}jj ${d.id}`
      ]))
    }
  },
  {
    name: 'jjpreview', slow: true, desc: 'Kirim video contoh template',
    async run(ctx) {
      const id = nomor(ctx.args[0])
      if (!id) return usage(ctx, 'jjpreview <id>', 'jjpreview 208')
      const d = await _jj.tv.templateDetail(id)
      await preview(ctx, d, `${d.title}\n⛧ Buat · ${ctx.prefix}jj ${d.id}`)
    }
  },
  {
    name: 'jjpaket', slow: true, desc: 'Isi paket multi-rasio',
    async run(ctx) {
      const id = nomor(ctx.args[0])
      if (!id) return usage(ctx, 'jjpaket <id paket>', 'jjpaket 12')
      const p = await _jj.tv.packageDetail(id)
      await ctx.reply(box(ctx, clip(p.title, 60), (p.projects || []).map((x) => `${x.id} · ${x.ratio || '-'} · ${clip(x.title, 50)}`)))
    }
  },
  {
    name: 'jjlink', slow: true, desc: 'Cari preset dari link TikTok / YouTube',
    async run(ctx) {
      if (!/^https?:\/\/\S+$/i.test(ctx.args[0] || '')) return usage(ctx, 'jjlink <link video>', 'jjlink https://vt.tiktok.com/xxxx')
      const r = await _jj.tv.resolveLink(ctx.args[0])
      if (r.queueKey) antrean.set(ctx.sender, r.queueKey)
      if (!r.presetCount) return ctx.fail('♛ Preset tidak ketemu di caption, komentar, atau bio.')
      await ctx.reply([ctx.f('♛ Preset Ditemukan ♛'), ...r.presets.slice(0, 10).map((p) => [`*${clip(p.title || p.label || p.appName, 60)}* (${p.appName || '-'})`, p.link, p.foundInName && `   dari ${p.foundInName}`, p.existingTemplate && `   bisa dirender: ${ctx.prefix}jj ${p.existingTemplate.id}`].filter(Boolean).join('\n'))].join('\n\n'))
    }
  },
  {
    name: 'jjantri', desc: 'Cek antrean pencarian .jjlink',
    async run(ctx) {
      const key = antrean.get(ctx.sender)
      if (!key) return ctx.fail('♛ Belum ada pencarian link.')
      const r = await _jj.tv.resolveQueue(key)
      await ctx.reply(box(ctx, 'Antrean', [['status', r.state || '-'], ['posisi', r.position ?? '-']]))
    }
  },
  {
    name: 'jj', aliases: ['jjbuat', 'jedagjedug'], slow: true, desc: 'Lihat contoh template lalu buat',
    async run(ctx) {
      const id = nomor(ctx.args[0])
      if (!id) return daftar(ctx, 'Template Jedag Jedug', () => ({ seed: 1 }), 'jjlist')
      await lihat(ctx, id)
    }
  },
  {
    name: 'jjpakai', slow: false, desc: 'Mulai sesi dengan template',
    async run(ctx) {
      const id = nomor(ctx.args[0])
      if (!id) return usage(ctx, 'jjpakai <id>', 'jjpakai 208')
      const [detail, job] = await Promise.all([_jj.tv.templateDetail(id), _jj.tv.templateJob(id)])
      const s = mulaiSesi({ sock: ctx.sock, from: ctx.from, sender: ctx.sender, job, detail })
      if (!s) return ctx.fail('♛ Render kamu masih jalan, tunggu selesai dulu.')
      await kartu(ctx.sock, ctx.from, ['📸 *SESI DIMULAI*', '', `⛧ Template · ${clip(job.title || detail.title, 60)}`, bilah(0, s.butuh), '', 'Kirim foto / video satu-satu atau sekaligus.', 'Mau ganti lagu? Kirim audio sebelum media terakhir.'].join('\n'),
        [tombol('⚡ Render Sekarang', 'jjgas'), tombol('✖ Batal', 'jjbatal')], ctx.quoted)
    }
  },
  {
    name: 'jjgas', desc: 'Render dengan media yang sudah masuk', slow: false, noReact: true,
    async run(ctx) {
      const s = lihatSesi(ctx.from, ctx.sender)
      if (!s) return ctx.fail(`♛ Belum ada sesi. Mulai: ${ctx.prefix}jj <id>`)
      if (s.render) return ctx.fail('♛ Lagi dirender.')
      if (!s.pesan) return ctx.fail('♛ Kirim minimal 1 media dulu.')
      await jalankan(ctx.sock, ctx.from, ctx.sender, ctx.m)
    }
  },
  {
    name: 'jjbatal', desc: 'Batalkan sesi', noReact: true,
    async run(ctx) {
      await ctx.reply(batalSesi(ctx.from, ctx.sender) ? '♛ Sesi dibatalkan.' : '♛ Tidak ada sesi yang bisa dibatalkan.')
    }
  },
  {
    name: 'jjsesi', desc: 'Cek sesi: sudah berapa media',
    async run(ctx) {
      const s = lihatSesi(ctx.from, ctx.sender)
      await ctx.reply(s ? box(ctx, 'Sesi', [['template', s.job.templateId], ['media', `${s.pesan}/${s.butuh}`], ['status', s.render ? 'merender' : 'menunggu media']]) : '♛ Tidak ada sesi.')
    }
  },
  {
    name: 'jjstatus', slow: true, desc: 'Status situs template',
    async run(ctx) {
      const [me, w, r] = await Promise.all([_jj.tv.me(), _jj.tv.watermarkConfig(), _jj.tv.renderStatus()])
      await ctx.reply(box(ctx, 'Status TemplateViral', [
        ['watermark', w.watermarkEnabled ? 'aktif' : 'mati'], ['pro dijual', me.proOnSale ? 'ya' : 'tidak'], w.priceIdr && ['harga pro', `Rp${idr(w.priceIdr)}`],
        ['cloud render situs', r.cloudRenderEnabled ? 'aktif (khusus Pro)' : 'mati'], 'Render .jj dikerjakan bot ini sendiri.'
      ]))
    }
  }
]
export default cmds.map(guard)
