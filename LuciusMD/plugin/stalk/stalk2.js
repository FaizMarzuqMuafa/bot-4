// Lucius MD - zammsdev | Menu Stalk: lanjutan (domain, situs, paket, repositori)
import net from 'net'
import { box, usage, getJson, request, assertPublicUrl, guard, clip, idr } from '../../lib/inti/kit.js'

const date = (d) => (d ? new Date(d).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric' }) : '-')
const host = (s) => (s || '').replace(/^https?:\/\//, '').split(/[/:?#]/)[0]
const web = (s) => (/^https?:\/\//i.test(s) ? s : `https://${s}`)

export default [
  {
    name: 'whois', aliases: ['cekdomain', 'rdap'], desc: 'Data pendaftaran domain (RDAP)',
    async run(ctx) {
      const h = host(ctx.args[0])
      if (!h) return usage(ctx, 'whois', 'whois google.com')
      const d = await getJson(`https://rdap.org/domain/${encodeURIComponent(h)}`, { timeout: 25000 })
      const ev = Object.fromEntries((d.events || []).map((e) => [e.eventAction, e.eventDate]))
      const reg = (d.entities || []).find((e) => e.roles?.includes('registrar'))?.vcardArray?.[1]?.find((x) => x[0] === 'fn')?.[3]
      await ctx.reply(box(ctx, 'Whois', [['Domain', d.ldhName || h], ['Registrar', reg || '-'], ['Terdaftar', date(ev.registration)], ['Berakhir', date(ev.expiration)], ['Diperbarui', date(ev['last changed'])], ['Status', (d.status || []).slice(0, 3).join(', ') || '-'], ['Name server', (d.nameservers || []).slice(0, 4).map((n) => n.ldhName.toLowerCase()).join(', ') || '-']]))
    }
  },
  {
    name: 'cekweb', aliases: ['isup', 'statusweb', 'webcek'], desc: 'Cek situs hidup/mati, kode status & kecepatan',
    async run(ctx) {
      if (!ctx.args[0]) return usage(ctx, 'cekweb', 'cekweb google.com')
      const u = web(ctx.args[0]); await assertPublicUrl(u)
      const t = Date.now()
      const r = await request(u, { as: 'response', user: true, timeout: 15000, method: 'GET' }).catch((e) => ({ err: e }))
      if (r.err) return ctx.reply(box(ctx, 'Cek Situs', [['Situs', u], ['Status', 'TIDAK BISA DIAKSES'], ['Sebab', clip(r.err.message, 80)]]))
      await ctx.reply(box(ctx, 'Cek Situs', [['Situs', u], ['Status', `HIDUP (${r.status})`], ['Waktu respons', `${Date.now() - t} ms`], ['Server', r.headers.get('server') || '-'], ['Tipe', (r.headers.get('content-type') || '-').split(';')[0]]]))
    }
  },
  {
    name: 'httpheader', aliases: ['header', 'cekheader'], desc: 'Header HTTP sebuah situs',
    async run(ctx) {
      if (!ctx.args[0]) return usage(ctx, 'httpheader', 'httpheader github.com')
      const u = web(ctx.args[0]); await assertPublicUrl(u)
      const r = await request(u, { as: 'response', user: true, timeout: 15000 })
      const rows = [...r.headers.entries()].slice(0, 18).map(([k, v]) => [k, clip(v, 70)])
      await ctx.reply(box(ctx, `Header (${r.status})`, rows))
    }
  },
  {
    name: 'tcpping', aliases: ['ping2', 'pinghost'], desc: 'Ukur waktu koneksi TCP ke host: tcpping host [port]',
    async run(ctx) {
      const h = host(ctx.args[0]), port = Number(ctx.args[1]) || 443
      if (!h || port < 1 || port > 65535) return usage(ctx, 'tcpping', 'tcpping google.com 443')
      await assertPublicUrl(`http://${h}`)
      const out = []
      for (let i = 0; i < 4; i++) {
        const t = Date.now()
        out.push(await new Promise((res) => { const s = net.connect({ host: h, port, timeout: 4000 }, () => { res(`${Date.now() - t} ms`); s.destroy() }); s.on('error', () => res('gagal')); s.on('timeout', () => { s.destroy(); res('timeout') }) }))
      }
      await ctx.reply(box(ctx, `TCP ${h}:${port}`, out.map((o, i) => [`Percobaan ${i + 1}`, o])))
    }
  },
  {
    name: 'cekport', aliases: ['portcheck', 'scanport'], desc: 'Cek beberapa port umum terbuka: cekport host',
    async run(ctx) {
      const h = host(ctx.args[0])
      if (!h) return usage(ctx, 'cekport', 'cekport example.com')
      await assertPublicUrl(`http://${h}`)
      const ports = [[21, 'FTP'], [22, 'SSH'], [25, 'SMTP'], [53, 'DNS'], [80, 'HTTP'], [443, 'HTTPS'], [3306, 'MySQL'], [5432, 'PostgreSQL'], [8080, 'HTTP-alt']]
      const res = await Promise.all(ports.map(([p, n]) => new Promise((ok) => { const s = net.connect({ host: h, port: p, timeout: 3000 }, () => { ok([`${p} ${n}`, 'terbuka']); s.destroy() }); s.on('error', () => ok([`${p} ${n}`, 'tertutup'])); s.on('timeout', () => { s.destroy(); ok([`${p} ${n}`, 'tertutup']) }) })))
      await ctx.reply(box(ctx, `Port ${h}`, res))
    }
  },
  {
    name: 'urlinfo', aliases: ['parseurl', 'bedahurl'], desc: 'Bedah bagian-bagian sebuah URL',
    async run(ctx) {
      let u; try { u = new URL(web(ctx.args[0] || '')) } catch { return usage(ctx, 'urlinfo', 'urlinfo https://contoh.com:8080/a/b?x=1#bagian') }
      await ctx.reply(box(ctx, 'URL', [['Protokol', u.protocol], ['Host', u.hostname], u.port && ['Port', u.port], ['Path', u.pathname], u.search && ['Query', clip(u.search, 120)], ...[...u.searchParams].slice(0, 6).map(([k, v]) => [`  ${k}`, clip(v, 60)]), u.hash && ['Hash', u.hash]]))
    }
  },
  {
    name: 'ghrepos', aliases: ['repopengguna', 'githubrepos'], desc: 'Repositori teratas seorang pengguna GitHub',
    async run(ctx) {
      const u = ctx.args[0]; if (!u) return usage(ctx, 'ghrepos', 'ghrepos torvalds')
      const d = (await getJson(`https://api.github.com/users/${encodeURIComponent(u)}/repos?per_page=100&sort=pushed`)).filter((r) => !r.fork).sort((a, b) => b.stargazers_count - a.stargazers_count).slice(0, 8)
      if (!d.length) throw new Error('tidak ada repositori')
      await ctx.reply(box(ctx, `Repo ${u}`, d.map((r) => [`${r.name} ★${idr(r.stargazers_count)}`, clip(r.description || r.language || '-', 70)])))
    }
  },
  {
    name: 'ghrelease', aliases: ['rilisgithub', 'latestrelease'], desc: 'Rilis terbaru sebuah repositori: ghrelease pemilik/repo',
    async run(ctx) {
      const r = ctx.args[0]; if (!/^[\w.-]+\/[\w.-]+$/.test(r || '')) return usage(ctx, 'ghrelease', 'ghrelease nodejs/node')
      const d = await getJson(`https://api.github.com/repos/${r}/releases/latest`)
      await ctx.reply(box(ctx, r, [['Versi', d.tag_name], ['Nama', clip(d.name || '-', 60)], ['Rilis', date(d.published_at)], ['Catatan', clip((d.body || '-').replace(/\r?\n+/g, ' '), 300)], ['Link', d.html_url]]))
    }
  },
  {
    name: 'ghcommit', aliases: ['committerakhir', 'commits'], desc: 'Lima commit terakhir sebuah repositori',
    async run(ctx) {
      const r = ctx.args[0]; if (!/^[\w.-]+\/[\w.-]+$/.test(r || '')) return usage(ctx, 'ghcommit', 'ghcommit nodejs/node')
      const d = await getJson(`https://api.github.com/repos/${r}/commits?per_page=5`)
      await ctx.reply(box(ctx, `Commit ${r}`, d.map((c) => [`${c.sha.slice(0, 7)} · ${c.commit.author.name}`, clip(c.commit.message.split('\n')[0], 80)])))
    }
  },
  {
    name: 'cratestalk', aliases: ['crates', 'rust'], desc: 'Info paket Rust (crates.io)',
    async run(ctx) {
      const c = ctx.args[0]; if (!c) return usage(ctx, 'cratestalk', 'cratestalk serde')
      const d = (await getJson(`https://crates.io/api/v1/crates/${encodeURIComponent(c)}`)).crate
      await ctx.reply(box(ctx, d.name, [['Versi', d.max_version], ['Deskripsi', clip(d.description || '-', 160)], ['Unduhan', idr(d.downloads)], ['Dibuat', date(d.created_at)], ['Pasang', `cargo add ${d.name}`], ['Link', `https://crates.io/crates/${d.name}`]]))
    }
  },
  {
    name: 'gemstalk', aliases: ['rubygems', 'ruby'], desc: 'Info paket Ruby (RubyGems)',
    async run(ctx) {
      const c = ctx.args[0]; if (!c) return usage(ctx, 'gemstalk', 'gemstalk rails')
      const d = await getJson(`https://rubygems.org/api/v1/gems/${encodeURIComponent(c)}.json`)
      await ctx.reply(box(ctx, d.name, [['Versi', d.version], ['Info', clip(d.info || '-', 160)], ['Pembuat', d.authors], ['Unduhan', idr(d.downloads)], ['Lisensi', (d.licenses || []).join(', ') || '-'], ['Pasang', `gem install ${d.name}`]]))
    }
  },
  {
    name: 'brewstalk', aliases: ['homebrew', 'brew'], desc: 'Info paket Homebrew',
    async run(ctx) {
      const c = ctx.args[0]; if (!c) return usage(ctx, 'brewstalk', 'brewstalk wget')
      const d = await getJson(`https://formulae.brew.sh/api/formula/${encodeURIComponent(c)}.json`)
      await ctx.reply(box(ctx, d.name, [['Versi', d.versions.stable], ['Deskripsi', clip(d.desc || '-', 160)], ['Lisensi', d.license || '-'], ['Situs', d.homepage], ['Pasang', `brew install ${d.name}`]]))
    }
  },
  {
    name: 'dockerstalk', aliases: ['dockerhub', 'docker'], desc: 'Info image Docker Hub: dockerstalk nginx | user/image',
    async run(ctx) {
      const n = ctx.args[0]; if (!n) return usage(ctx, 'dockerstalk', 'dockerstalk nginx')
      const path = n.includes('/') ? n : `library/${n}`
      const d = await getJson(`https://hub.docker.com/v2/repositories/${path}`)
      await ctx.reply(box(ctx, d.name, [['Deskripsi', clip(d.description || '-', 160)], ['Unduhan', idr(d.pull_count)], ['Bintang', idr(d.star_count)], ['Diperbarui', date(d.last_updated)], ['Tarik', `docker pull ${path.replace('library/', '')}`]]))
    }
  },
  {
    name: 'cdnjs', aliases: ['caripustaka', 'jslib'], desc: 'Cari pustaka JavaScript di cdnjs',
    async run(ctx) {
      if (!ctx.text) return usage(ctx, 'cdnjs', 'cdnjs chart')
      const d = (await getJson(`https://api.cdnjs.com/libraries?search=${encodeURIComponent(ctx.text)}&fields=version,description&limit=6`)).results
      if (!d?.length) throw new Error('tidak ditemukan')
      await ctx.reply(box(ctx, 'cdnjs', d.map((l) => [`${l.name}@${l.version}`, clip(l.description || '-', 70)])))
    }
  }
].map(guard)
