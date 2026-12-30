// Email sementara bertombol (porting dari Mora MD). Sumber: tempail.top, tanpa API key.
import { guard, clip } from '../../lib/inti/kit.js'
import { kartu, perintah, salin, buka, daftar } from '../../lib/pesan/tombol.js'

const API = 'https://tempail.top/api'
async function panggil(method, path) {
  const r = await fetch(`${API}${path}`, { method, headers: { 'User-Agent': 'Postify/1.0.0', Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) })
  const j = await r.json().catch(() => null)
  if (j?.status !== 'success') throw new Error('server email sementara menolak permintaan')
  return j.data
}
export const _tm = { panggil }

// tiap orang hanya bisa membuka email miliknya sendiri
const milik = (ctx) => ((ctx.db.settings.tempmail ||= {})[ctx.sender] ||= [])
const habis = (b) => !!b.sampai && Date.now() > b.sampai
const waktu = (t) => new Date(t).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

async function buat(ctx) {
  const d = await _tm.panggil('POST', '/email/create/ApiTempail')
  const sampai = new Date(d.deleted_in).getTime()
  const box = { email: String(d.email).toLowerCase(), token: d.email_token, dibuat: Date.now(), sampai: Number.isFinite(sampai) ? sampai : null, pesan: [] }
  const list = milik(ctx)
  list.unshift(box)
  list.length = Math.min(list.length, 20)
  ctx.save()
  return box
}
const tampilEmail = (ctx, b) => kartu(ctx, `♛ EMAIL SEMENTARA ♛
✦ ${b.email}
⛧ Dibuat · ${waktu(b.dibuat)} WIB
⛧ Aktif sampai · ${b.sampai ? `${waktu(b.sampai)} WIB` : 'tidak diketahui'}`, [salin('📋 Salin Email', b.email), perintah('📥 Cek Inbox', `tempmail cek ${b.email}`), perintah('🔄 Buat Baru', 'tempmail baru'), perintah('🗂️ Riwayat', 'tempmail riwayat')])

async function inbox(ctx, b) {
  if (habis(b)) return ctx.fail(`♛ Email sudah kedaluwarsa. Ketik ${ctx.prefix}tempmail baru`)
  const d = await _tm.panggil('GET', `/messages/${encodeURIComponent(b.token)}/ApiTempail`)
  const list = (d.messages || []).slice(0, 20)
  b.pesan = list.map((x) => String(x.id))
  ctx.save()
  const tombol = [perintah('🔄 Segarkan', `tempmail cek ${b.email}`), salin('📋 Salin Email', b.email)]
  if (list.length) tombol.unshift(daftar('Baca Pesan', list.map((x, i) => ({ header: '', title: clip(`${i + 1}. ${x.subject || '(tanpa subjek)'}`, 24), description: clip(x.from || x.from_email || '', 70), id: `cmd:tempmail baca ${x.id}` }))))
  await kartu(ctx, `♛ INBOX ♛\n✦ ${b.email}\n${list.length ? list.map((x, i) => `⛧ ${i + 1}. ${clip(x.subject || '(tanpa subjek)', 45)} · #${x.id}`).join('\n') : '⛧ Belum ada pesan. Tunggu sebentar lalu segarkan.'}`, tombol)
}

async function baca(ctx, id) {
  if (!milik(ctx).some((b) => b.pesan?.includes(id))) return ctx.fail(`♛ Pesan itu tidak ada di inbox kamu. Buka ${ctx.prefix}tempmail cek dulu.`)
  const d = await _tm.panggil('GET', `/message/${encodeURIComponent(id)}/ApiTempail`)
  const m = Array.isArray(d) ? d[0] : d
  if (!m) return ctx.fail('♛ Pesan tidak ditemukan.')
  const html = String(m.content || '')
  const teks = html.replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>|<\/(p|div|tr|li)>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim()
  const kode = `${m.subject}\n${teks}`.match(/(?:kode|code|otp|pin|verif\w*)[^\d\n]{0,40}(\d{4,8})\b/i)?.[1] || String(m.subject).match(/\b\d{4,8}\b/)?.[0]
  const link = html.match(/https?:\/\/[^\s"'<>)\]]+/g)?.find((u) => !/\.(png|jpe?g|gif|css|svg)|unsubscribe|track/i.test(u))
  await kartu(ctx, `♛ ISI PESAN ♛\n⛧ Subjek · ${m.subject || '-'}\n⛧ Dari · ${m.from || m.from_email || '-'}${kode ? `\n⛧ Kode · ${kode}` : ''}\n\n${teks.slice(0, 1500) || '(kosong)'}`, [
    ...(kode ? [salin('📋 Salin Kode', kode)] : []), ...(link ? [buka('🔗 Buka Link', link.replace(/&amp;/g, '&'))] : []), perintah('📥 Inbox', 'tempmail cek')])
}

const tempmail = guard({
  name: 'tempmail', aliases: ['tmail', 'emailsementara'], desc: 'Email sementara: buat, cek inbox, baca pesan', slow: true,
  async run(ctx) {
    const [a = '', isi = ''] = ctx.args
    const aksi = a.toLowerCase()
    const list = milik(ctx)
    const aktif = list.find((b) => !habis(b))
    if (!aksi) return tampilEmail(ctx, aktif || await buat(ctx))
    if (aksi === 'baru') return tampilEmail(ctx, await buat(ctx))
    if (aksi === 'cek') {
      const b = isi ? list.find((x) => x.email === isi.toLowerCase()) : aktif
      return b ? inbox(ctx, b) : ctx.fail(`♛ Email tidak ada. Ketik ${ctx.prefix}tempmail`)
    }
    if (aksi === 'baca' && isi) return baca(ctx, isi)
    if (aksi === 'riwayat') {
      if (!list.length) return ctx.fail('♛ Belum ada riwayat.')
      return kartu(ctx, `♛ RIWAYAT EMAIL ♛\n${list.map((b, i) => `⛧ ${i + 1}. ${b.email} · ${habis(b) ? 'habis' : 'aktif'}`).join('\n')}`, [daftar('Pilih Email', list.map((b) => ({ header: '', title: clip(b.email, 24), description: b.email, id: `cmd:tempmail cek ${b.email}` })))])
    }
    if (aksi === 'hapus') {
      ctx.db.settings.tempmail[ctx.sender] = []
      ctx.save()
      return ctx.reply('♛ Riwayat email dihapus.')
    }
    return ctx.reply(`♛ ${ctx.prefix}tempmail [baru | cek | riwayat | hapus]`)
  }
})

const lewat = (name, desc, aksi) => ({ name, desc, slow: true, run: (ctx) => tempmail.run({ ...ctx, args: [aksi, ...ctx.args] }) })
export default [tempmail, lewat('cekmail', 'Cek inbox email sementara', 'cek'), lewat('pesanmail', 'Baca pesan email sementara', 'baca')]
