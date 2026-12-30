// Lucius MD - zammsdev | Menu Stalk (hanya layanan publik resmi tanpa kunci API)
import dns from 'dns/promises'
import { box, usage, getJson, guard, clip, idr } from '../../lib/inti/kit.js'

const date = (d) => (d ? new Date(d).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric' }) : '-')

export default [
  {
    name: 'ghstalk', aliases: ['github', 'gh'], desc: 'Profil pengguna GitHub',
    async run(ctx) {
      const u = ctx.args[0]
      if (!u) return usage(ctx, 'ghstalk', 'ghstalk torvalds')
      const d = await getJson(`https://api.github.com/users/${encodeURIComponent(u)}`, { headers: { accept: 'application/vnd.github+json' } })
      await ctx.sock.sendMessage(ctx.from, { image: { url: d.avatar_url }, caption: box(ctx, 'GitHub', [['Pengguna', `${d.login}${d.name ? ` (${d.name})` : ''}`], ['Bio', clip(d.bio || '-', 160)], ['Repo publik', d.public_repos], ['Pengikut', `${idr(d.followers)} / mengikuti ${idr(d.following)}`], ['Lokasi', d.location || '-'], ['Perusahaan', d.company || '-'], ['Bergabung', date(d.created_at)], ['Link', d.html_url]]) }, { quoted: ctx.m })
    }
  },
  {
    name: 'ghrepo', aliases: ['repo'], desc: 'Info repositori GitHub (pemilik/repo)',
    async run(ctx) {
      const r = ctx.args[0]
      if (!/^[\w.-]+\/[\w.-]+$/.test(r || '')) return usage(ctx, 'ghrepo', 'ghrepo nodejs/node')
      const d = await getJson(`https://api.github.com/repos/${r}`)
      await ctx.reply(box(ctx, 'Repositori', [['Nama', d.full_name], ['Deskripsi', clip(d.description || '-', 160)], ['Bahasa', d.language || '-'], ['Bintang', idr(d.stargazers_count)], ['Fork', idr(d.forks_count)], ['Isu terbuka', idr(d.open_issues_count)], ['Lisensi', d.license?.spdx_id || '-'], ['Diperbarui', date(d.pushed_at)], ['Link', d.html_url]]))
    }
  },
  {
    name: 'npmstalk', aliases: ['npminfo', 'npm'], desc: 'Info paket npm',
    async run(ctx) {
      const p = ctx.args[0]
      if (!p) return usage(ctx, 'npmstalk', 'npmstalk express')
      const [d, dl] = await Promise.all([getJson(`https://registry.npmjs.org/${encodeURIComponent(p).replace('%40', '@')}/latest`), getJson(`https://api.npmjs.org/downloads/point/last-week/${p}`).catch(() => ({}))])
      await ctx.reply(box(ctx, 'Paket npm', [['Nama', `${d.name}@${d.version}`], ['Deskripsi', clip(d.description || '-', 160)], ['Lisensi', typeof d.license === 'string' ? d.license : d.license?.type || '-'], ['Unduhan 7 hari', dl.downloads != null ? idr(dl.downloads) : '-'], ['Dependensi', Object.keys(d.dependencies || {}).length], ['Link', `https://www.npmjs.com/package/${d.name}`]]))
    }
  },
  {
    name: 'pypistalk', aliases: ['pypi', 'pip'], desc: 'Info paket PyPI',
    async run(ctx) {
      const p = ctx.args[0]
      if (!p) return usage(ctx, 'pypistalk', 'pypistalk requests')
      const { info } = await getJson(`https://pypi.org/pypi/${encodeURIComponent(p)}/json`)
      await ctx.reply(box(ctx, 'Paket PyPI', [['Nama', `${info.name} ${info.version}`], ['Ringkasan', clip(info.summary || '-', 160)], ['Penulis', info.author || '-'], ['Lisensi', clip(info.license || '-', 40)], ['Python', info.requires_python || '-'], ['Pasang', `pip install ${info.name}`], ['Link', info.package_url]]))
    }
  },
  {
    name: 'ipstalk', aliases: ['cekip', 'ip', 'iplookup'], desc: 'Lokasi & penyedia dari IP / domain',
    async run(ctx) {
      const q = (ctx.args[0] || '').replace(/^https?:\/\//, '').split('/')[0]
      if (!q) return usage(ctx, 'ipstalk', 'ipstalk 8.8.8.8  |  ipstalk google.com')
      let ip = q
      if (!/^[\d.:a-f]+$/i.test(q)) ip = (await dns.lookup(q)).address
      const d = await getJson(`https://ipwho.is/${encodeURIComponent(ip)}`)
      if (!d.success) throw new Error(d.message || 'IP tidak ditemukan')
      await ctx.reply(box(ctx, 'IP Lookup', [['IP', d.ip], ['Negara', `${d.flag?.emoji || ''} ${d.country}`], ['Wilayah', `${d.city || '-'}, ${d.region || '-'}`], ['Zona waktu', d.timezone?.id || '-'], ['ISP', d.connection?.isp || '-'], ['ASN', d.connection?.asn ? `AS${d.connection.asn}` : '-']]))
    }
  },
  {
    name: 'dnslookup', aliases: ['dns', 'nslookup'], desc: 'Catatan DNS sebuah domain',
    async run(ctx) {
      const h = (ctx.args[0] || '').replace(/^https?:\/\//, '').split('/')[0]
      if (!h) return usage(ctx, 'dnslookup', 'dnslookup google.com')
      const get = (p) => p.catch(() => [])
      const [a, aaaa, mx, ns, txt] = await Promise.all([get(dns.resolve4(h)), get(dns.resolve6(h)), get(dns.resolveMx(h)), get(dns.resolveNs(h)), get(dns.resolveTxt(h))])
      if (![a, aaaa, mx, ns, txt].some((x) => x.length)) throw new Error('domain tidak ditemukan')
      await ctx.reply(box(ctx, 'DNS', [['Domain', h], a.length && ['A', a.slice(0, 4).join(', ')], aaaa.length && ['AAAA', clip(aaaa.slice(0, 2).join(', '), 80)], mx.length && ['MX', mx.sort((x, y) => x.priority - y.priority).slice(0, 3).map((m) => m.exchange).join(', ')], ns.length && ['NS', ns.slice(0, 4).join(', ')], txt.length && ['TXT', clip(txt.slice(0, 2).map((t) => t.join('')).join(' | '), 160)]]))
    }
  },
  {
    name: 'cekssl', aliases: ['ssl'], desc: 'Masa berlaku sertifikat SSL domain',
    async run(ctx) {
      const h = (ctx.args[0] || '').replace(/^https?:\/\//, '').split('/')[0]
      if (!h) return usage(ctx, 'cekssl', 'cekssl google.com')
      const tls = await import('tls')
      const cert = await new Promise((resolve, reject) => {
        const s = tls.connect({ host: h, port: 443, servername: h, timeout: 8000 }, () => { const c = s.getPeerCertificate(); s.end(); resolve(c) })
        s.on('error', reject); s.on('timeout', () => { s.destroy(); reject(new Error('koneksi timeout')) })
      })
      const sisa = Math.ceil((new Date(cert.valid_to) - Date.now()) / 86400000)
      await ctx.reply(box(ctx, 'Sertifikat SSL', [['Domain', h], ['Penerbit', cert.issuer?.O || cert.issuer?.CN || '-'], ['Mulai', date(cert.valid_from)], ['Berakhir', date(cert.valid_to)], ['Sisa', `${sisa} hari`]]))
    }
  },
  {
    name: 'cekgrup', aliases: ['stalkgc', 'cekgc'], desc: 'Info grup dari link undangan',
    async run(ctx) {
      const code = (ctx.text.match(/chat\.whatsapp\.com\/([A-Za-z0-9]{10,})/) || [])[1]
      if (!code) return usage(ctx, 'cekgrup', 'cekgrup https://chat.whatsapp.com/xxxx')
      const m = await ctx.sock.groupGetInviteInfo(code)
      await ctx.reply(box(ctx, 'Info Grup', [['Nama', m.subject], ['Anggota', m.size], ['Dibuat', m.creation ? new Date(m.creation * 1000).toLocaleDateString('id-ID') : '-'], ['Deskripsi', clip(m.desc || '-', 200)], ['ID', m.id]]))
    }
  },
  {
    name: 'cekwa', aliases: ['stalkwa', 'cekakun'], desc: 'Cek nomor terdaftar di WhatsApp',
    async run(ctx) {
      const n = ctx.args[0]?.replace(/\D/g, '')
      if (!n || n.length < 8) return usage(ctx, 'cekwa', 'cekwa 6281234567890')
      const [r] = await ctx.sock.onWhatsApp(n)
      await ctx.reply(box(ctx, 'Cek WhatsApp', [['Nomor', n], ['Terdaftar', r?.exists ? 'ya' : 'tidak']]))
    }
  }
].map(guard)
