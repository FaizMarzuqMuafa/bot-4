// Lucius MD - zammsdev
// Perkakas bersama untuk command: HTTP aman, media, grup, tampilan kartu.
import { nomorDari } from './idwa.js'
import dns from 'dns/promises'
import dnsCore from 'dns'
import net from 'net'
import { digits } from './utils.js'

// Panel/hosting sering punya IPv6 yang "mati": fetch jadi "fetch failed". Utamakan IPv4 & beri waktu lebih untuk mencoba alamat lain.
try { dnsCore.setDefaultResultOrder('ipv4first') } catch {}
try { net.setDefaultAutoSelectFamily?.(true); net.setDefaultAutoSelectFamilyAttemptTimeout?.(800) } catch {}

// User-Agent yang jujur (nama app + kontak), bukan tiruan browser: beberapa layanan (nekos.best, Wikipedia) mewajibkannya
export const UA = 'LuciusMD/1.0.0 (https://portofolio.zammsdev.biz.id)'
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
export const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
export const idr = (n) => Number(n || 0).toLocaleString('id-ID')
export const clip = (t, n = 900) => (String(t).length > n ? String(t).slice(0, n - 1).trimEnd() + '…' : String(t))

// ---------- tampilan (gaya Lucius): judul & label pakai small caps, ISI tetap asli ----------

/** ♛ Judul ♛ lalu baris "⛧ label · isi". Baris biasa (string) ditulis apa adanya (tetap small caps). */
export function box(ctx, title, rows = []) {
  const out = [ctx.f(`♛ ${title} ♛`)]
  for (const r of rows) {
    if (!r) continue
    out.push(Array.isArray(r) ? `${ctx.f('⛧ ' + r[0])} · ${r[1]}` : ctx.f('⛧ ' + r))
  }
  return out.join('\n')
}
/** Balasan gagal: kirim pesan lalu tandai perintah GAGAL (stiker "gagal wok"). */
export const fail = (ctx, text) => ctx.fail(text)
export const usage = (ctx, cmd, contoh) =>
  ctx.fail(`♛ Format salah\n⛧ Pakai · ${ctx.prefix}${cmd}` + (contoh ? `\n⛧ Contoh · ${ctx.prefix}${contoh}` : ''))

// ---------- HTTP ----------

const PRIVATE = [/^10\./, /^127\./, /^0\./, /^169\.254\./, /^172\.(1[6-9]|2\d|3[01])\./, /^192\.168\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./]
function privateIp(ip) {
  if (net.isIPv6(ip)) return /^(::1?$|fc|fd|fe80)/i.test(ip) || /^::ffff:/i.test(ip) && privateIp(ip.slice(7))
  return PRIVATE.some((r) => r.test(ip))
}
/** Tolak alamat internal (localhost, jaringan lokal, metadata cloud) supaya bot tidak dipakai menembus jaringan server */
export async function assertPublicUrl(url) {
  const u = new URL(url)
  if (!/^https?:$/.test(u.protocol)) throw new Error('hanya link http/https')
  if (net.isIP(u.hostname)) { if (privateIp(u.hostname)) throw new Error('alamat tidak diizinkan'); return u }
  const all = await dns.lookup(u.hostname, { all: true })
  if (!all.length || all.some((a) => privateIp(a.address))) throw new Error('alamat tidak diizinkan')
  return u
}

const CAUSE = {
  ENOTFOUND: 'DNS tidak menemukan alamat server', EAI_AGAIN: 'DNS server sedang gangguan', ETIMEDOUT: 'koneksi ke server timeout',
  UND_ERR_CONNECT_TIMEOUT: 'koneksi ke server timeout', ECONNREFUSED: 'koneksi ditolak server', ECONNRESET: 'koneksi diputus server',
  ENETUNREACH: 'jaringan server tidak bisa menjangkau host', EHOSTUNREACH: 'host tidak terjangkau', UND_ERR_SOCKET: 'koneksi terputus',
  CERT_HAS_EXPIRED: 'sertifikat server kedaluwarsa', DEPTH_ZERO_SELF_SIGNED_CERT: 'sertifikat server tidak valid', UNABLE_TO_VERIFY_LEAF_SIGNATURE: 'sertifikat server tidak valid'
}
/** Penyebab asli "fetch failed" (kode jaringan) dalam bahasa Indonesia. Kalau bukan galat jaringan: pesan aslinya. */
export function describeNet(e) {
  if (e?.name === 'AbortError' || e?.name === 'TimeoutError') return 'server terlalu lama menjawab'
  const c = e?.cause
  const code = c?.code || c?.errors?.[0]?.code || e?.code
  if (code && CAUSE[code]) return `${CAUSE[code]} (${code})`
  if (e?.message === 'fetch failed') return `tidak bisa terhubung ke server${code ? ` (${code})` : c?.message ? ` (${String(c.message).slice(0, 60)})` : ''}`
  return String(e?.message || e)
}
const isNetErr = (e) => e?.message === 'fetch failed' || ['ECONNRESET', 'ETIMEDOUT', 'UND_ERR_SOCKET', 'UND_ERR_CONNECT_TIMEOUT'].includes(e?.cause?.code)

/** fetch dengan timeout; user=true -> link dari pengguna (dicek aman + redirect dicek tiap lompatan) */
export async function request(url, { method = 'GET', headers = {}, body, timeout = 20000, user = false, max = 60 * 1024 * 1024, as = 'json' } = {}) {
  let cur = url
  let retried = false
  for (let hop = 0; hop < 6; hop++) {
    if (user) await assertPublicUrl(cur)
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), timeout)
    try {
      let res
      try {
        res = await fetch(cur, { method, headers: { 'user-agent': UA, ...headers }, body, signal: ctl.signal, redirect: user ? 'manual' : 'follow' })
      } catch (e) {
        // galat jaringan sesaat: coba sekali lagi sebelum menyerah
        if (isNetErr(e) && !retried) { retried = true; await sleep(500); hop--; continue }
        throw Object.assign(new Error(describeNet(e)), { name: e?.name, cause: e?.cause })
      }
      if (user && res.status >= 300 && res.status < 400 && res.headers.get('location')) { cur = new URL(res.headers.get('location'), cur).href; continue }
      if (!res.ok) throw new Error(`server membalas ${res.status}`)
      if (as === 'response') return res
      const len = Number(res.headers.get('content-length') || 0)
      if (len > max) throw new Error('file terlalu besar')
      if (as === 'json') return await res.json()
      if (as === 'text') return await res.text()
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.length > max) throw new Error('file terlalu besar')
      return Object.assign(buf, { mime: (res.headers.get('content-type') || '').split(';')[0], finalUrl: cur })
    } finally { clearTimeout(t) }
  }
  throw new Error('terlalu banyak pengalihan')
}
export const getJson = (url, o) => request(url, { ...o, as: 'json' })
export const getText = (url, o) => request(url, { ...o, as: 'text' })
export const getBuffer = (url, o) => request(url, { ...o, as: 'buffer' })

// ---------- pesan & media ----------

export function unwrap(message) {
  let msg = message
  for (let i = 0; i < 5; i++) {
    const inner = msg?.ephemeralMessage?.message || msg?.viewOnceMessage?.message || msg?.viewOnceMessageV2?.message || msg?.documentWithCaptionMessage?.message
    if (!inner) break
    msg = inner
  }
  return msg
}
const MEDIA = ['imageMessage', 'videoMessage', 'stickerMessage', 'audioMessage', 'documentMessage']

/** Pesan yang di-reply: { key, message, participant } atau null */
export function quotedOf(m) {
  const msg = unwrap(m.message)
  const ci = msg?.extendedTextMessage?.contextInfo || msg?.imageMessage?.contextInfo || msg?.videoMessage?.contextInfo
  if (!ci?.quotedMessage) return null
  return {
    key: { remoteJid: m.key.remoteJid, id: ci.stanzaId, participant: ci.participant, fromMe: false },
    message: unwrap(ci.quotedMessage),
    participant: ci.participant
  }
}
/** Cari media: di pesan sendiri (kirim + caption) atau di pesan yang di-reply */
export function mediaOf(m, want = MEDIA) {
  const own = unwrap(m.message)
  for (const t of want) if (own?.[t]) return { type: t, node: own[t], wrap: { key: m.key, message: own } }
  const q = quotedOf(m)
  if (q) for (const t of want) if (q.message?.[t]) return { type: t, node: q.message[t], wrap: { key: q.key, message: q.message } }
  return null
}
export const _deps = {} // untuk tes: { download }
export async function downloadMedia(sock, found) {
  if (_deps.download) return _deps.download(found)
  const B = await import('zammsdev-baileys')
  return B.downloadMediaMessage(found.wrap, 'buffer', {}, { reuploadRequest: sock.updateMediaMessage })
}
/** Teks dari argumen, atau dari pesan yang di-reply kalau argumen kosong */
export function textOrQuoted(ctx) {
  if (ctx.text) return ctx.text
  const q = quotedOf(ctx.m)?.message
  return q?.conversation || q?.extendedTextMessage?.text || q?.imageMessage?.caption || q?.videoMessage?.caption || ''
}

// ---------- target & grup ----------

/** JID yang dituju: @mention > pesan yang di-reply > nomor di argumen */
export function targetOf(ctx) {
  const msg = unwrap(ctx.m.message)
  const ci = msg?.extendedTextMessage?.contextInfo
  const men = ci?.mentionedJid?.[0]
  if (men) return nomorDari(men)
  if (ci?.participant) return nomorDari(ci.participant)
  const n = (ctx.args || []).map(digits).find((d) => d.length >= 8)
  return n ? `${n.replace(/^0/, '62')}@s.whatsapp.net` : ''
}
const idsOf = (p) => [p?.id, p?.lid, p?.phoneNumber, p?.jid].map(digits).filter(Boolean)

/** Info grup: peserta, admin, apakah pengirim/bot admin. */
export async function groupInfo(ctx) {
  const meta = await ctx.sock.groupMetadata(ctx.from)
  const admins = meta.participants.filter((p) => p.admin)
  const mine = [ctx.sock.user?.id, ctx.sock.user?.lid].map(digits).filter(Boolean)
  const who = [ctx.sender, ctx.senderPn, ctx.m.key.participant, ctx.m.key.participantAlt].map(digits).filter(Boolean)
  const has = (list, ids) => list.some((p) => idsOf(p).some((i) => ids.includes(i)))
  return {
    meta,
    isAdmin: has(admins, who) || ctx.isOwner,
    isBotAdmin: has(admins, mine),
    /** id peserta persis seperti di metadata (LID / nomor) dari JID/nomor apa pun */
    resolve(jid) { const d = digits(jid); return meta.participants.find((p) => idsOf(p).includes(d))?.id || jid }
  }
}
/** Pastikan perintah dijalankan di grup oleh admin (dan bot admin bila perlu). Return info atau null (sudah membalas). */
export async function needAdmin(ctx, { bot = true, user = true } = {}) {
  const g = await groupInfo(ctx)
  if (user && !g.isAdmin) { await ctx.fail('♛ Khusus admin grup.'); return null }
  if (bot && !g.isBotAdmin) { await ctx.fail('♛ Jadikan bot admin dulu.'); return null }
  return g
}

// ---------- data pengguna ----------
export const profile = (db, jid) => (db.users[jid] ||= { cmd: 0, firstSeen: Date.now() })
export const levelOf = (xp) => Math.floor(Math.sqrt((xp || 0) / 25))

/** Bungkus command yang memanggil layanan luar: galat jaringan jadi pesan sopan + status gagal */
export const guard = (cmd) => ({
  ...cmd,
  async run(ctx) {
    try { await cmd.run(ctx) } catch (e) {
      console.warn(`[${cmd.name}]`, describeNet(e))
      await ctx.fail(`♛ Gagal · ${describeNet(e).slice(0, 140)}`)
    }
  }
})
