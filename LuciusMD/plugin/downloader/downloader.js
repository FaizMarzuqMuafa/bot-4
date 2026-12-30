// Lucius MD - zammsdev | Menu Downloader
// Link langsung, npm, upload ke link, screenshot web. TikTok, sosmed & GitHub ada di mora.js.
import path from 'path'
import { safeFetch } from '../../lib/modul/Core/Jaringan/safefetch.js'
import { box, usage, request, assertPublicUrl, getJson, guard, clip, mediaOf, downloadMedia, textOrQuoted } from '../../lib/inti/kit.js'

const MAX = 50 * 1024 * 1024
const URL_RE = /https?:\/\/[^\s]+/i
const urlOf = (ctx) => (textOrQuoted(ctx).match(URL_RE) || [])[0]
const mb = (n) => `${(n / 1048576).toFixed(1)} MB`
const kind = (mime) => (mime.startsWith('image/') && !/svg|gif/.test(mime) ? 'image' : mime.startsWith('video/') ? 'video' : mime.startsWith('audio/') ? 'audio' : 'document')
const fileNameOf = (u, mime) => {
  const n = decodeURIComponent(path.basename(new URL(u).pathname)) || 'berkas'
  return path.extname(n) ? n : n + ({ 'image/jpeg': '.jpg', 'image/png': '.png', 'video/mp4': '.mp4', 'audio/mpeg': '.mp3', 'application/pdf': '.pdf' }[mime] || '')
}

async function sendFile(ctx, buf, name, mime, caption) {
  const k = kind(mime)
  const msg = k === 'image' ? { image: buf, caption } : k === 'video' ? { video: buf, caption, mimetype: mime } : k === 'audio' ? { audio: buf, mimetype: mime } : { document: buf, fileName: name, mimetype: mime || 'application/octet-stream', caption }
  await ctx.sock.sendMessage(ctx.from, msg, { quoted: ctx.m })
}

// Host yang sama dengan .tourl Mora (Qu.ax, Top4top) didahulukan, lalu Catbox sebagai cadangan
const UA_WEB = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36'
async function post(url, fields, headers = {}) {
  const form = new FormData()
  for (const [k, v, name] of fields) name ? form.append(k, v, name) : form.append(k, v)
  return (await request(url, { method: 'POST', body: form, headers: { 'user-agent': UA_WEB, ...headers }, as: 'text', timeout: 120000 })).trim()
}
const HOSTS = [
  { nama: 'Qu.ax', masa: 'permanen', run: async (blob, file) => JSON.parse(await post('https://qu.ax/upload.php', [['expiry', '-1'], ['files[]', blob, file]])).files?.[0]?.url },
  { nama: 'Top4top', masa: 'permanen', run: async (blob, file) => {
    const home = await request('https://top4top.io/', { headers: { 'user-agent': UA_WEB }, as: 'text', timeout: 30000 })
    const sid = home.match(/name=["']sid["'][^>]*value=["']([^"']+)["']/i)?.[1]
    const fields = [['file_0_', blob, file], ['submitr', '[ رفع الملفات ]']]
    if (sid) fields.unshift(['sid', sid])
    for (let i = 1; i <= 9; i++) fields.push([`file_${i}_`, ''])
    const html = await post('https://top4top.io/index.php', fields, { origin: 'https://top4top.io', referer: 'https://top4top.io/' })
    return html.match(/value=["'](https:\/\/[^'"]*\/p_[^'"]*)['"]/i)?.[1] || html.match(/https:\/\/[^'"<>\s]*\/p_[^'"<>\s]*/)?.[0]
  } },
  { nama: 'Catbox', masa: 'permanen', run: (blob, file) => post('https://catbox.moe/user/api.php', [['reqtype', 'fileupload'], ['fileToUpload', blob, file]]) }
]
async function unggah(buf, mime, name) {
  const blob = new Blob([buf], { type: String(mime).split(';')[0] })
  const errors = []
  for (const h of HOSTS) {
    try {
      const link = await h.run(blob, name)
      if (/^https?:\/\/\S+$/.test(link || '')) return { link, masa: h.masa }
      errors.push(`${h.nama}: balasan tanpa link`)
    } catch (e) { errors.push(`${h.nama}: ${e.message}`) }
  }
  throw new Error(`semua host unggah gagal (${clip(errors.join(' / '), 90)})`)
}

export default [
  {
    name: 'get', aliases: ['fetch'], desc: 'Unduh file dari link langsung (maks 50 MB)',
    async run(ctx) {
      const u = urlOf(ctx)
      if (!u) return usage(ctx, 'get', 'get https://contoh.com/gambar.jpg')
      // pengambil URL yang sama dengan .get Mora
      const r = await safeFetch(u, { timeout: 60000, maxBytes: MAX })
      if (r.status < 200 || r.status >= 300) throw new Error(`server membalas ${r.status}`)
      if (!r.buffer.length) throw new Error('isi balasan kosong')
      const mime = r.mime || 'application/octet-stream'
      await sendFile(ctx, r.buffer, fileNameOf(r.url || u, mime), mime, ctx.f(`♛ ${mb(r.buffer.length)}`))
    }
  },
  {
    name: 'npmdl', aliases: ['unduhnpm'], desc: 'Unduh paket npm (.tgz)',
    async run(ctx) {
      const p = ctx.args[0]
      if (!p) return usage(ctx, 'npmdl', 'npmdl express')
      const d = await getJson(`https://registry.npmjs.org/${encodeURIComponent(p).replace('%40', '@')}/latest`)
      const buf = await request(d.dist.tarball, { as: 'buffer', max: MAX, timeout: 60000 })
      await ctx.sock.sendMessage(ctx.from, { document: buf, fileName: `${d.name.replace('/', '-')}-${d.version}.tgz`, mimetype: 'application/gzip', caption: ctx.f(`♛ ${d.name}@${d.version} · ${mb(buf.length)}`) }, { quoted: ctx.m })
    }
  },
  {
    name: 'tourl', aliases: ['upload', 'uploader', 'jadilink'], desc: 'Unggah gambar/video/berkas jadi link',
    async run(ctx) {
      const found = mediaOf(ctx.m)
      if (!found) return usage(ctx, 'tourl', 'tourl  (kirim/reply media)')
      const buf = await downloadMedia(ctx.sock, found)
      if (buf.length > 100 * 1024 * 1024) return ctx.fail('♛ Maksimal 100 MB.')
      const mime = found.node.mimetype || 'application/octet-stream'
      const ext = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'audio/mpeg': 'mp3', 'audio/ogg; codecs=opus': 'ogg', 'application/pdf': 'pdf' })[mime] || (found.node.fileName?.split('.').pop() || 'bin')
      const { link, masa } = await unggah(buf, mime, `lucius.${ext}`)
      await ctx.reply(box(ctx, 'Link Media', [['Link', link], ['Ukuran', mb(buf.length)], ['Berlaku', masa]]))
    }
  },
  {
    name: 'ssweb', aliases: ['screenshot', 'ss'], desc: 'Tangkapan layar sebuah situs',
    async run(ctx) {
      const u = urlOf(ctx) || (ctx.args[0] && `https://${ctx.args[0]}`)
      if (!u) return usage(ctx, 'ssweb', 'ssweb https://google.com')
      await assertPublicUrl(u)
      const buf = await request(`https://image.thum.io/get/width/1280/crop/800/noanimate/${u}`, { as: 'buffer', max: 10 * 1024 * 1024, timeout: 45000 })
      await ctx.sock.sendMessage(ctx.from, { image: buf, caption: box(ctx, 'Tangkapan Layar', [['Situs', clip(u, 100)]]) }, { quoted: ctx.m })
    }
  }
].map(guard)
