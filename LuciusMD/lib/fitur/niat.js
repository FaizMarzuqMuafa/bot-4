// Paham bahasa sehari-hari: "lucius play musik sedih dong" -> .play lagu sedih
// Cara kerjanya mengikuti Mora MD (Zammsdev). Perintah owner, grup, dan developer tidak pernah dijalankan otomatis.

const BOLEH = new Set(['umum', 'downloader', 'music', 'stiker', 'tools', 'search', 'stalk', 'primbon', 'game', 'ai', 'capcut', 'streaming', 'cek', 'fun', 'islami', 'audio', 'video', 'gambar', 'teks', 'hitung'])
const DILARANG = new Set(['ai', 'lucius', 'gpt', 'gemini', 'resetai', 'curhat', 'roast'])
export const bolehOtomatis = (c) => !!c && !c.ownerOnly && !c.groupOnly && !c.hide && BOLEH.has(c.category) && !DILARANG.has(c.name)

const NAMA = '(?:lu+c+i+u+s+|lu+c+i+|lu+s+i+|lu+c+)'
/** Buang panggilan ("luc", "lucius") dan sapaan di awal / akhir kalimat. */
export const tanpaNama = (t) => String(t || '')
  .replace(/@\d{6,}/g, ' ')
  .replace(new RegExp(`^\\s*(?:(?:hai|halo|hey|hei|woi|oi|eh|bot)\\s+)?${NAMA}(?![a-z])[\\s,:!]*`, 'i'), '')
  .replace(new RegExp(`[\\s,]+${NAMA}[\\s!?.]*$`, 'i'), '')
  .replace(/\s+/g, ' ').trim()

const BASA = /(^|\s)(?:dong|donk|deh|dah|nih|sih|ya+|yah|plis|pls|please|kak|bang|cuy|bro|sis|dulu|aja|bisa(?:kah)?|boleh|coba|tolong|tlg|bantu(?:in)?|kamu|lu|lo)(?=\s|$)/g
const rapi = (t) => t.replace(BASA, ' ').replace(/[?!"()]/g, ' ').replace(/\s+/g, ' ').trim()
const MOOD = /^(?:galau|sedih|santai|semangat|romantis|kangen|bahagia|happy|sad|chill|tidur|baper|cinta|motivasi|ceria|dangdut|koplo|rock|pop|jazz|akustik|lofi|kpop|jpop|anime|religi|sholawat|viral|terbaru|jawa|sunda|barat|indo)$/
const AKU = '(?:\\s+(?:aku|gue|gua|gw|saya|dong))*'
const PUTAR = '(?:putar|putarkan|putarin|puter|puterin|play|mainkan|mainin|setel|setelin|setelkan|stel|nyalain|dengerin|dengarkan)'
const CARI = '(?:cari|carikan|cariin|kirim|kirimin|kirimkan|kasih|minta|mau|pengen|download|unduh|donlot)'

/** Aturan pasti. Return { cmd, text } | { tanya } | null */
export function niatPasti(teks, { adaMedia = false } = {}) {
  const t = rapi(tanpaNama(teks).toLowerCase())
  if (!t) return null
  let m
  if (/^(?:(?:buka|lihat|liat|kasih|kirim|minta)\s+)?(?:menu|all ?menu|daftar fitur)(?:\s+bot)?$/.test(t)) return { cmd: 'menu', text: '' }
  if (adaMedia && /^(?:(?:jadi(?:kan|in)|bikin(?:in)?|buat(?:in|kan)?|ubah)\s+(?:(?:ini|itu)\s+)?(?:jadi\s+)?)?(?:stiker|sticker)(?:in)?(?:\s+(?:ini|itu))?$/.test(t)) return { cmd: 'sticker', text: '' }
  if ((m = t.match(/^(?:(?:bikin(?:in|kan)?|buat(?:kan|in)?)\s+(?:stiker\s+)?)?brat\s+(.+)$/))) return { cmd: 'brat', text: m[1] }
  if ((m = t.match(new RegExp(`^(?:${CARI}${AKU}\\s+)?lirik(?:\\s+lagu)?\\s+(.+)$`)))) return { cmd: 'lirik', text: m[1] }
  if ((m = t.match(new RegExp(`^(?:${CARI}|bikin|buat)?\\s*(?:video ?lirik|vidlirik)(?:\\s+lagu)?\\s*(.*)$`)))) return m[1] ? { cmd: 'vidlirik', text: m[1] } : { tanya: 'Lagu apa yang mau dibuat video liriknya?' }
  if ((m = t.match(new RegExp(`^${CARI}${AKU}\\s+(?:(\\d{1,2})\\s+)?(?:gambar|foto|wallpaper|pic)\\s+(.+)$`)))) return { cmd: 'pinterest', text: `${m[2]} | ${Math.min(10, Number(m[1]) || 5)}` }
  if ((m = t.match(new RegExp(`^(?:${PUTAR}|${CARI})${AKU}\\s+(?:lagu|musik|music|song)(?:nya)?(?:\\s+(?:yang|yg))?\\s*(.*)$`)))) return m[1] ? { cmd: 'play', text: MOOD.test(m[1]) ? `lagu ${m[1]}` : m[1] } : { tanya: 'Lagu apa? Sebut judul, penyanyi, atau suasananya.' }
  if ((m = t.match(new RegExp(`^${PUTAR}${AKU}\\s+(.{2,})$`))) && !/^(?:video|film|game|gambar)\b/.test(m[1])) return { cmd: 'play', text: MOOD.test(m[1]) ? `lagu ${m[1]}` : m[1] }
  return null
}

const MINTA = /\b(?:tolong|bantu\w*|cari\w*|buat\w*|bikin\w*|jadi(?:kan|in)|ubah\w*|convert|hitung\w*|cek\w*|kirim\w*|tampilkan|unduh\w*|download|donlot|terjemah\w*|translate|compress|kompres\w*|gabung\w*|stalk|ramal\w*|main)\b/i
const kata = (s) => String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1)

/** Command yang kira-kira cocok dengan kalimat. */
export function kandidat(teks, list, n = 10) {
  const set = new Set(kata(tanpaNama(teks)))
  return list.filter(bolehOtomatis).map((c) => {
    let s = 0
    for (const x of [c.name, ...(c.aliases || [])]) if (set.has(x)) s += 6
    for (const w of kata(c.desc)) if (w.length > 2 && set.has(w)) s += 1
    return [s, c]
  }).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).slice(0, n).map(([, c]) => c)
}
export const mintaSesuatu = (t) => MINTA.test(t) && tanpaNama(t).split(/\s+/).length >= 2

export const promptPilih = (teks, cands) => `Kamu pemilih perintah bot WhatsApp. Pesan pengguna: "${tanpaNama(teks).slice(0, 300)}"
Perintah yang tersedia:
${cands.map((c) => `- ${c.name}: ${c.desc || ''}`).join('\n')}
Kalau pengguna JELAS meminta salah satunya dijalankan, balas HANYA JSON: {"cmd":"nama","text":"isian perintah"}. Kalau cuma mengobrol atau bertanya, balas {"cmd":null}.`

export function bacaPilihan(raw, cands) {
  try {
    const j = JSON.parse(String(raw).match(/\{[\s\S]*?\}/)[0])
    const c = cands.find((x) => x.name === j.cmd)
    return c ? { cmd: c.name, text: String(j.text || '').slice(0, 300) } : null
  } catch { return null }
}

const YA = /^(?:iya+|ya+|gas+|boleh|mau+|oke*|ok|sip|lanjut|ayo+|mana|lagunya mana|puterin|putar(?:in|kan)?|setel(?:in)?)(?:\s+(?:dong|donk|aja|ya|deh|lah))*[\s!.]*$/i
export const jawabanYa = (t) => YA.test(tanpaNama(t))
const TAWAR = /\b(?:mau|pengen|perlu)\b[^.?!\n]{0,45}\b(?:dengerin|didengerin|diputar\w*|diputerin|puterin|putarin|setelin)\b/i
export const menawarkanLagu = (jawab) => TAWAR.test(jawab)
export function judulDari(t) {
  const m = String(t).match(/\b(?:lagu|musik|judulnya|berjudul)\s+([^?!.\n]{2,60})/i)
  return m ? m[1].replace(/\b(?:dong|ya|deh|nih|sih)\b/gi, '').trim() : ''
}
