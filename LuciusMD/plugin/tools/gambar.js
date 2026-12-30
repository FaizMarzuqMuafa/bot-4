// Lucius MD - zammsdev | Menu Tools: edit gambar (kirim / reply gambar atau stiker)
import sharp from 'sharp'
import { box, usage, mediaOf, downloadMedia, clip } from '../../lib/inti/kit.js'
import { esc } from '../../lib/media/stiker.js'

const clamp = (n, a, b) => Math.min(Math.max(n, a), b)
const WANT = ['imageMessage', 'stickerMessage', 'documentMessage']

async function source(ctx) {
  const found = mediaOf(ctx.m, WANT)
  if (!found || (found.type === 'documentMessage' && !/^image\//.test(found.node.mimetype || ''))) return null
  return downloadMedia(ctx.sock, found)
}
async function send(ctx, buf, caption) {
  await ctx.sock.sendMessage(ctx.from, { image: buf, caption: caption || undefined }, { quoted: ctx.m })
}

// definisi: name, desc, arg (contoh argumen), fn(sharpInstance, args) -> sharpInstance, fmt (png|jpeg|webp)
const OPS = [
  ['blur', 'Buramkan gambar', '5', (s, [n]) => s.blur(clamp(+n || 5, 0.5, 50)), 'jpeg', ['buram']],
  ['pertajam', 'Pertajam gambar', '', (s) => s.sharpen({ sigma: 2 }), 'png', ['sharpen']],
  ['putar', 'Putar gambar (derajat)', '90', (s, [n]) => s.rotate(+n || 90, { background: { r: 0, g: 0, b: 0, alpha: 0 } }), 'png', ['rotate']],
  ['balikvertikal', 'Balik atas-bawah', '', (s) => s.flip(), 'png', ['flipv']],
  ['cermin', 'Cerminkan kiri-kanan', '', (s) => s.flop(), 'png', ['flop', 'mirror']],
  ['negatif', 'Warna negatif', '', (s) => s.negate({ alpha: false }), 'png', ['invert']],
  ['sepia', 'Efek sepia', '', (s) => s.recomb([[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]]), 'jpeg', []],
  ['terang', 'Terangkan gambar', '1.4', (s, [n]) => s.modulate({ brightness: clamp(+n || 1.4, 1, 3) }), 'jpeg', ['brighten']],
  ['gelap', 'Gelapkan gambar', '0.6', (s, [n]) => s.modulate({ brightness: clamp(+n || 0.6, 0.1, 1) }), 'jpeg', ['darken']],
  ['kontras', 'Tambah kontras', '1.4', (s, [n]) => s.linear(clamp(+n || 1.4, 0.5, 3), -(128 * (clamp(+n || 1.4, 0.5, 3) - 1))), 'jpeg', ['contrast']],
  ['saturasi', 'Atur kejenuhan warna', '2', (s, [n]) => s.modulate({ saturation: clamp(+n || 2, 0, 4) }), 'jpeg', ['saturate']],
  ['hitamputih', 'Gambar hitam putih', '', (s) => s.grayscale(), 'jpeg', ['grayscale', 'bw']],
  ['pixel', 'Pikselkan gambar', '12', null, 'png', ['pixelate', 'mozaik']],
  ['tepi', 'Deteksi tepi (sketsa)', '', (s) => s.grayscale().convolve({ width: 3, height: 3, kernel: [-1, -1, -1, -1, 8, -1, -1, -1, -1] }).negate(), 'png', ['sketsa', 'edge']],
  ['timbul', 'Efek timbul (emboss)', '', (s) => s.grayscale().convolve({ width: 3, height: 3, kernel: [-2, -1, 0, -1, 1, 1, 0, 1, 2] }), 'png', ['emboss']],
  ['otomatis', 'Perbaiki kontras otomatis', '', (s) => s.normalise(), 'jpeg', ['normalise', 'autofix']],
  ['warnai', 'Beri nuansa warna (hex)', 'ff8800', (s, [c]) => s.tint('#' + (/^[0-9a-f]{6}$/i.test((c || '').replace('#', '')) ? c.replace('#', '') : 'ff8800')), 'jpeg', ['tint']],
  ['kotak', 'Potong jadi persegi', '', (s) => s.resize(1024, 1024, { fit: 'cover' }), 'jpeg', ['crop1x1', 'square']],
  ['miniatur', 'Perkecil jadi 256px', '', (s) => s.resize(256, 256, { fit: 'inside' }), 'jpeg', ['thumbnail']],
  ['bulatkan', 'Potong jadi lingkaran (PNG)', '', (s) => s.resize(1024, 1024, { fit: 'cover' }).composite([{ input: Buffer.from('<svg width="1024" height="1024"><circle cx="512" cy="512" r="512"/></svg>'), blend: 'dest-in' }]), 'png', ['circle']],
  ['sudutbulat', 'Sudut gambar membulat (PNG)', '', (s) => s.resize(1024, 1024, { fit: 'cover' }).composite([{ input: Buffer.from('<svg width="1024" height="1024"><rect width="1024" height="1024" rx="140"/></svg>'), blend: 'dest-in' }]), 'png', ['rounded']],
  ['bingkai', 'Beri bingkai: bingkai <px> <hex>', '40 ffffff', (s, [n, c]) => s.extend({ top: clamp(+n || 40, 1, 300), bottom: clamp(+n || 40, 1, 300), left: clamp(+n || 40, 1, 300), right: clamp(+n || 40, 1, 300), background: '#' + (/^[0-9a-f]{6}$/i.test(c || '') ? c : 'ffffff') }), 'jpeg', ['border']],
  ['latarputih', 'Ganti transparan jadi putih', '', (s) => s.flatten({ background: '#ffffff' }), 'jpeg', ['flatten']],
  ['tojpg', 'Ubah ke JPG', '', (s) => s.flatten({ background: '#ffffff' }), 'jpeg', ['tojpeg']],
  ['topng', 'Ubah ke PNG', '', (s) => s, 'png', []],
  ['kompres', 'Kompres JPG (kualitas 1–100)', '40', null, 'jpeg', ['compress']],
  ['gelapkanpinggir', 'Efek vinyet', '', null, 'jpeg', ['vignette']]
]

const cmds = OPS.map(([name, desc, ex, fn, fmt, aliases]) => ({
  name, aliases, desc: `${desc} (reply gambar)`,
  async run(ctx) {
    const buf = await source(ctx)
    if (!buf) return usage(ctx, name, `${name}${ex ? ' ' + ex : ''}  (kirim/reply gambar)`)
    const arg = ctx.args
    let s = sharp(buf, { animated: false })
    if (name === 'pixel') {
      const m = await sharp(buf).metadata(), n = clamp(+arg[0] || 12, 2, 80)
      const small = await sharp(buf).resize(Math.max(2, Math.round(m.width / n)), null, { kernel: 'nearest' }).toBuffer()
      s = sharp(small).resize(m.width, m.height, { kernel: 'nearest' })
    } else if (name === 'kompres') {
      s = sharp(buf)
    } else if (name === 'gelapkanpinggir') {
      const m = await sharp(buf).metadata()
      const svg = `<svg width="${m.width}" height="${m.height}"><defs><radialGradient id="g" cx="50%" cy="50%" r="75%"><stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="0.75"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`
      s = sharp(buf).composite([{ input: Buffer.from(svg) }])
    } else s = fn(s, arg)
    const out = fmt === 'jpeg' ? await s.jpeg({ quality: name === 'kompres' ? clamp(+arg[0] || 40, 1, 100) : 90 }).toBuffer() : await s.png().toBuffer()
    await send(ctx, out, name === 'kompres' ? ctx.f(`♛ ${(buf.length / 1024).toFixed(0)} KB → ${(out.length / 1024).toFixed(0)} KB`) : null)
  }
}))

export default [
  ...cmds,
  {
    name: 'towebp', aliases: ['jadiwebp'], desc: 'Ubah ke WebP (reply gambar)',
    async run(ctx) {
      const buf = await source(ctx)
      if (!buf) return usage(ctx, 'towebp', 'towebp  (kirim/reply gambar)')
      await ctx.sock.sendMessage(ctx.from, { document: await sharp(buf).webp({ quality: 85 }).toBuffer(), fileName: 'lucius.webp', mimetype: 'image/webp' }, { quoted: ctx.m })
    }
  },
  {
    name: 'ubahukuran', aliases: ['resize', 'ukuran'], desc: 'Ubah ukuran gambar: ubahukuran 800x600 (reply gambar)',
    async run(ctx) {
      const m = /^(\d{2,4})\s*[x×]\s*(\d{2,4})$/i.exec(ctx.text.trim())
      const buf = await source(ctx)
      if (!m || !buf) return usage(ctx, 'ubahukuran', 'ubahukuran 800x600  (kirim/reply gambar)')
      await send(ctx, await sharp(buf).resize(clamp(+m[1], 16, 4000), clamp(+m[2], 16, 4000), { fit: 'fill' }).jpeg({ quality: 90 }).toBuffer())
    }
  },
  {
    name: 'watermark', aliases: ['tandaair', 'wmgambar'], desc: 'Tulisan di pojok gambar: watermark Teks (reply gambar)',
    async run(ctx) {
      const buf = await source(ctx)
      if (!buf || !ctx.text) return usage(ctx, 'watermark', 'watermark @namaku  (kirim/reply gambar)')
      const m = await sharp(buf).metadata(), size = Math.max(16, Math.round(m.width / 24))
      const svg = `<svg width="${m.width}" height="${m.height}"><text x="${m.width - size * 0.6}" y="${m.height - size * 0.6}" text-anchor="end" font-family="DejaVu Sans, Arial, sans-serif" font-size="${size}" font-weight="bold" fill="#fff" fill-opacity="0.85" stroke="#000" stroke-opacity="0.6" stroke-width="${size / 14}" paint-order="stroke">${esc(clip(ctx.text, 40))}</text></svg>`
      await send(ctx, await sharp(buf).composite([{ input: Buffer.from(svg) }]).jpeg({ quality: 92 }).toBuffer())
    }
  },
  {
    name: 'cerminganda', aliases: ['mirrorbelah', 'simetri'], desc: 'Gambar simetris: sisi kiri dicerminkan ke kanan',
    async run(ctx) {
      const buf = await source(ctx)
      if (!buf) return usage(ctx, 'cerminganda', 'cerminganda  (kirim/reply gambar)')
      const m = await sharp(buf).metadata(), w = Math.floor(m.width / 2)
      const left = await sharp(buf).extract({ left: 0, top: 0, width: w, height: m.height }).toBuffer()
      const flopped = await sharp(left).flop().toBuffer()
      await send(ctx, await sharp({ create: { width: w * 2, height: m.height, channels: 3, background: '#000' } }).composite([{ input: left, left: 0, top: 0 }, { input: flopped, left: w, top: 0 }]).jpeg({ quality: 90 }).toBuffer())
    }
  },
  {
    name: 'infogambar', aliases: ['imginfo', 'metadatagambar'], desc: 'Ukuran, format, dan metadata gambar',
    async run(ctx) {
      const buf = await source(ctx)
      if (!buf) return usage(ctx, 'infogambar', 'infogambar  (kirim/reply gambar)')
      const m = await sharp(buf).metadata()
      await ctx.reply(box(ctx, 'Info Gambar', [['Format', m.format], ['Ukuran', `${m.width} × ${m.height} px`], ['Berkas', `${(buf.length / 1024).toFixed(1)} KB`], ['Warna', `${m.space} · ${m.channels} kanal`], ['Transparan', m.hasAlpha ? 'ya' : 'tidak'], ['Animasi', m.pages > 1 ? `ya (${m.pages} frame)` : 'tidak'], ['Rasio', (m.width / m.height).toFixed(3)], m.density && ['DPI', m.density], m.exif && ['EXIF', 'ada']]))
    }
  },
  {
    name: 'palet', aliases: ['palette', 'warnadominan'], desc: 'Warna dominan gambar',
    async run(ctx) {
      const buf = await source(ctx)
      if (!buf) return usage(ctx, 'palet', 'palet  (kirim/reply gambar)')
      const { data } = await sharp(buf).resize(64, 64, { fit: 'inside' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
      const bins = new Map()
      for (let i = 0; i < data.length; i += 3) { const k = ((data[i] >> 5) << 6) | ((data[i + 1] >> 5) << 3) | (data[i + 2] >> 5); const b = bins.get(k) || [0, 0, 0, 0]; b[0]++; b[1] += data[i]; b[2] += data[i + 1]; b[3] += data[i + 2]; bins.set(k, b) }
      const top = [...bins.values()].sort((a, b) => b[0] - a[0]).slice(0, 6)
      const total = data.length / 3
      const rows = top.map(([n, r, g, b]) => [`#${[r, g, b].map((x) => Math.round(x / n).toString(16).padStart(2, '0')).join('')}`, `${((n / total) * 100).toFixed(1)}%`])
      const sw = await sharp({ create: { width: 60 * rows.length, height: 60, channels: 3, background: '#000' } }).composite(top.map(([n, r, g, b], i) => ({ input: { create: { width: 60, height: 60, channels: 3, background: { r: Math.round(r / n), g: Math.round(g / n), b: Math.round(b / n) } } }, left: i * 60, top: 0 }))).png().toBuffer()
      await send(ctx, sw, box(ctx, 'Palet Warna', rows))
    }
  },
  {
    name: 'asciiart', aliases: ['ascii2', 'gambarteks'], desc: 'Gambar jadi seni teks ASCII',
    async run(ctx) {
      const buf = await source(ctx)
      if (!buf) return usage(ctx, 'asciiart', 'asciiart  (kirim/reply gambar)')
      const w = 44
      const { data, info } = await sharp(buf).resize(w, null).grayscale().raw().toBuffer({ resolveWithObject: true })
      const ramp = '@%#*+=-:. '
      const rows = []
      for (let y = 0; y < info.height; y += 2) { let r = ''; for (let x = 0; x < info.width; x++) r += ramp[Math.floor((data[y * info.width + x] / 256) * ramp.length)]; rows.push(r) }
      await ctx.reply('```\n' + rows.join('\n') + '\n```')
    }
  }
]
