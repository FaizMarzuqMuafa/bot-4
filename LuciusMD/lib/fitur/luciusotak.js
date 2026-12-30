// Otak Lucius: banyak mesin AI (balapan seperti Mora), ingatan panjang, dan suasana hati.
import { db, save } from '../inti/database.js'
import { tanyaBaru, tanyaGemini } from '../situs/AI/gemini.js'
import { scrapeChat } from '../situs/AI/gptweb.js'

// ---------- mesin ----------
const potong = (t, max) => (t.length <= max ? t : `${t.slice(0, Math.floor(max * 0.4))}\n…\n${t.slice(-Math.floor(max * 0.6))}`)
const teksDari = ([s, ...isi]) => `${s.content}\n\n${isi.map((m) => `${m.role === 'user' ? 'Pengguna' : 'Jawabanmu'}: ${m.content}`).join('\n\n').slice(-7000)}`

async function openai(url, model, messages) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, messages }), signal: AbortSignal.timeout(30_000) })
  if (!r.ok) throw new Error(`membalas ${r.status}`)
  return (await r.json())?.choices?.[0]?.message?.content || ''
}
async function lewatGet(messages) {
  const r = await fetch('https://text.pollinations.ai/' + encodeURIComponent(potong(teksDari(messages), 3000)), { signal: AbortSignal.timeout(30_000) })
  if (!r.ok) throw new Error(`membalas ${r.status}`)
  return r.text()
}
const POLI = 'https://text.pollinations.ai/openai'

export const MESIN = {
  gemini: (m) => tanyaBaru(teksDari(m)),
  'gemini-baru': async (m) => (await tanyaGemini(teksDari(m), '')).jawaban,
  chatgpt: async (m) => (await scrapeChat(potong(teksDari(m), 3500), { limit: 8, budgetMs: 25_000 })).text,
  llm7: (m) => openai('https://api.llm7.io/v1/chat/completions', 'default', m),
  openai: (m) => openai(POLI, 'openai-fast', m),
  mistral: (m) => openai(POLI, 'mistral', m),
  pollinations: lewatGet
}

/** jawaban berupa pesan galat / penolakan mesin, bukan jawaban Lucius */
const SAMPAH = /i seem to be encountering|can i try something else|something went wrong|as (?:an ai|a language) ?model|just a moment|_cf_chl|<\/?(?:html|body|script)\b|setelan keamanan|(?:rate.?limit|quota|unauthorized|invalid api)|(?:hubungkan|aktifkan)[^.\n]{0,40}(?:youtube ?music|spotify|ekstensi)/i
const layak = (t) => {
  const s = String(t || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim()
  return s.length > 1 && !(s.length < 500 && SAMPAH.test(s)) ? s : ''
}

/** Mesin utama jalan dulu. Belum menjawab dalam `jeda` atau gagal -> mesin berikutnya ikut jalan. Jawaban layak pertama menang. */
export function balapan(messages, utama = 'gemini', { jeda = 6000, batas = 45_000 } = {}) {
  const urut = [...new Set([utama, ...Object.keys(MESIN)])].filter((n) => MESIN[n])
  return new Promise((ok, gagal) => {
    let mulai = 0, selesai = 0, beres = false
    const galat = [], timer = []
    const tutup = (fn, v) => { if (beres) return; beres = true; timer.forEach(clearTimeout); fn(v) }
    const lanjut = () => {
      if (beres || mulai >= urut.length) return
      const nama = urut[mulai++]
      timer.push(setTimeout(lanjut, jeda))
      Promise.resolve().then(() => MESIN[nama](messages)).then((t) => {
        const s = layak(t)
        if (!s) throw new Error('jawaban tidak layak')
        tutup(ok, s)
      }).catch((e) => {
        galat.push(`${nama}: ${String(e?.message || e).slice(0, 60)}`)
        console.log('[ai]', nama, e?.message || e)
        if (++selesai >= urut.length) tutup(gagal, new Error(galat.join('; ')))
        else lanjut()
      })
    }
    timer.push(setTimeout(() => tutup(gagal, new Error(`terlalu lama; ${galat.join('; ')}`)), batas))
    lanjut()
  })
}

// ---------- ingatan panjang ----------
const data = () => { const d = (db.settings.ai ||= {}); d.riwayat ||= {}; d.fakta ||= {}; d.arsip ||= {}; d.hati ||= {}; return d }
const SENSITIF = /password|kata sandi|\bpin\b|\botp\b|rekening|kartu kredit|\bnik\b|\bktp\b|\bcvv\b/i
const UMUM = new Set('yang dan itu ini aku kamu gw gue lu dong deh sih nih apa tolong lucius luci luc ada gak nggak bisa mau lagi'.split(' '))
const kata = (t) => new Set((String(t).toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter((w) => !UMUM.has(w)))

export function arsipkan(k, tanya) {
  if (SENSITIF.test(tanya) || tanya.length < 8) return
  const a = data().arsip
  const lama = a[k] || []
  delete a[k]
  a[k] = [...lama, { t: tanya.slice(0, 300), at: Date.now() }].slice(-120)
  const keys = Object.keys(a)
  if (keys.length > 100) delete a[keys[0]]
}
/** pesan lama yang katanya mirip dengan pesan sekarang */
export function ingatLama(k, teks, baru = []) {
  const q = kata(teks), sudah = new Set(baru.map((x) => x.content.slice(0, 300)))
  if (!q.size) return []
  return (data().arsip[k] || []).filter((x) => !sudah.has(x.t))
    .map((x) => ({ ...x, n: [...kata(x.t)].filter((w) => q.has(w)).length }))
    .filter((x) => x.n).sort((a, b) => b.n - a.n || b.at - a.at).slice(0, 4)
    .map((x) => `(${new Date(x.at).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' })}) ${x.t}`)
}

/** tiap 4 obrolan, rangkum fakta tentang pengguna di latar belakang */
const hitung = new Map()
export function rangkumFakta(user, riwayat) {
  const n = (hitung.get(user) || 0) + 1
  hitung.set(user, n % 4)
  if (n < 4) return
  const pesan = riwayat.filter((x) => x.role === 'user' && !SENSITIF.test(x.content)).slice(-8).map((x) => `- ${x.content.slice(0, 200)}`).join('\n')
  const lama = data().fakta[user] || []
  balapan([{ role: 'system', content: 'Perbarui daftar fakta singkat tentang pengguna (nama panggilan, hobi, kesukaan, kerjaan, cerita penting). Jangan menebak, jangan simpan data rahasia. Jawab HANYA JSON array berisi string, maksimal 20.' }, { role: 'user', content: `Fakta lama: ${JSON.stringify(lama)}\nPesan baru:\n${pesan}` }])
    .then((t) => {
      const a = JSON.parse(t.match(/\[[\s\S]*\]/)?.[0] || 'null')
      if (!Array.isArray(a) || !a.length) return
      data().fakta[user] = a.map((x) => String(x).slice(0, 160)).filter((x) => !SENSITIF.test(x)).slice(-20)
      save()
    }).catch(() => {})
}

// ---------- suasana hati Lucius terhadap tiap orang ----------
const RASA = [
  ['kesal', /\b(anjg|anjing|bangsat|tolol|goblok|bego|bacot|berisik|nyebelin|jelek|payah|lemot|cupu)\b/i, '😤'],
  ['prihatin', /\b(sedih|nangis|galau|kecewa|sakit hati|capek|cape|stres+|kesepian)\b|😭|😢|💔|🥲/i, '🫂'],
  ['tersipu', /\b(sayang|cinta|love|ayang|ganteng|cakep|gemes|kangen)\b|❤️|😍|🥰|😘/i, '😳'],
  ['senang', /\b(makasih|thanks|keren|mantap|pinter|hebat|gg|asik|asyik|menang)\b|🎉|🔥|👍/i, '😏'],
  ['geli', /\b(wk(?:wk)+\w*|haha\w*|ngakak|kocak)\b|😂|🤣|😹/i, '😂']
]
const GAYA = {
  kesal: 'Kamu agak tersinggung: nada dingin dan ketus, tapi tetap membantu dan tidak menghina balik.',
  prihatin: 'Kamu prihatin: turunkan sombongmu, lembut, tanyakan apa yang terjadi.',
  tersipu: 'Kamu salah tingkah tapi gengsi mengakuinya.',
  senang: 'Kamu senang dan bangga, lebih ramah dari biasanya.',
  geli: 'Kamu ikut geli, santai dan bercanda.',
  tenang: 'Suasana hatimu biasa: percaya diri dan santai.'
}
export const emojiDari = (teks) => RASA.find((r) => r[1].test(teks))?.[2]
export function rasakan(user, teks) {
  const h = data().hati
  let s = h[user]
  if (!s || Date.now() - s.at > 30 * 60_000) s = { rasa: 'tenang', kadar: 0, at: Date.now() }
  const kena = RASA.find((r) => r[1].test(teks))
  if (/\b(maaf|sorry|sori)\b/i.test(teks) && s.rasa === 'kesal') s = { rasa: 'senang', kadar: 1 }
  else if (kena) s = { rasa: kena[0], kadar: kena[0] === s.rasa ? Math.min(3, s.kadar + 1) : 1 }
  else if (s.kadar > 0) s.kadar--
  if (!s.kadar) s.rasa = 'tenang'
  s.at = Date.now()
  h[user] = s
  const keys = Object.keys(h)
  if (keys.length > 500) delete h[keys[0]]
  return { rasa: s.rasa, gaya: `${GAYA[s.rasa]}${s.kadar > 1 ? ' Perasaan ini sedang kuat.' : ''}` }
}
export const lupakanArsip = (k) => { delete data().arsip[k] }
export const lupakanHati = (u) => { delete data().hati[u] }
