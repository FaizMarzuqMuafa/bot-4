// Lucius MD - zammsdev | Aksi stiker: GIF reaksi anime -> stiker animasi (gratis, tanpa API key)
// Alur: ambil GIF dari beberapa penyedia (dicoba berurutan sampai ada yang berhasil) -> ffmpeg -> stiker webp animasi.
// Penyedia: nekos.best -> purrbot -> waifu.pics -> otakugifs. Kunci aksi yang tidak didukung suatu penyedia dilewati.
import { kirimStiker } from '../../lib/media/kirimstiker.js'
import { getJson, getBuffer, describeNet, box } from '../../lib/inti/kit.js'
import { ffmpegBin, ffmpeg } from '../../lib/inti/ffmpeg.js'
import { injectExif, videoToWebp } from '../../lib/media/stiker.js'

// [kunci, kalimat, alias Indonesia, nama perintah (kalau beda dari kunci)]
const INTERAKSI = [
  ['hug', 'memeluk', ['peluk']], ['kiss', 'mencium', ['cium']], ['slap', 'menampar', ['tampar']], ['pat', 'mengelus kepala', ['elus', 'usap']],
  ['cuddle', 'bermanja dengan', ['manja']], ['bite', 'menggigit', ['gigit']], ['poke', 'mencolek', ['colek']], ['bonk', 'menggetok', ['getok']],
  ['kick', 'menendang', [], 'stikertendang'], ['punch', 'meninju', ['tinju']], ['tickle', 'menggelitik', ['gelitik']], ['handhold', 'menggandeng tangan', ['gandeng']],
  ['highfive', 'tos dengan', ['tos']], ['feed', 'menyuapi', ['suapi']], ['yeet', 'melempar jauh', ['lempar']], ['peck', 'mengecup', ['kecup']],
  ['handshake', 'bersalaman dengan', ['salaman']], ['wave', 'melambaikan tangan ke', ['lambai']], ['wink', 'mengedipkan mata ke', ['kedip']], ['stare', 'menatap', ['tatap']]
]
const EKSPRESI = [
  ['cry', 'menangis', ['nangis']], ['laugh', 'tertawa', ['ketawa']], ['blush', 'tersipu malu', ['malu']], ['smile', 'tersenyum', ['senyum']],
  ['dance', 'berjoget', ['joget']], ['happy', 'merasa senang', ['senang']], ['sleep', 'tidur', [], 'tidurgif'], ['angry', 'marah', ['marah']],
  ['bored', 'merasa bosan', [], 'bosan'], ['pout', 'cemberut', ['cemberut']], ['facepalm', 'menepuk jidat', ['tepokjidat']], ['smug', 'pasang wajah sombong', ['songong']],
  ['shrug', 'mengangkat bahu', ['bahu']], ['yawn', 'menguap', ['nguap']], ['think', 'sedang berpikir', ['mikir']], ['thumbsup', 'mengacungkan jempol', ['jempol']],
  ['clap', 'bertepuk tangan', ['tepuk']], ['confused', 'kebingungan', ['bingung']]
]

const UA_APP = 'LuciusMD/1.0.0 (https://portofolio.zammsdev.biz.id)'
const PURR = new Set(['angry', 'bite', 'blush', 'cry', 'cuddle', 'dance', 'hug', 'kiss', 'lick', 'pat', 'poke', 'pout', 'slap', 'smile', 'tickle'])
const WAIFU = new Set(['bully', 'cuddle', 'cry', 'hug', 'kiss', 'lick', 'pat', 'smug', 'bonk', 'yeet', 'blush', 'smile', 'wave', 'highfive', 'handhold', 'nom', 'bite', 'glomp', 'slap', 'kill', 'kick', 'happy', 'wink', 'poke', 'dance', 'cringe'])
const OTAKU = new Set(['bite', 'blush', 'clap', 'confused', 'cry', 'cuddle', 'dance', 'facepalm', 'handhold', 'happy', 'hug', 'kiss', 'laugh', 'pat', 'poke', 'pout', 'punch', 'shrug', 'sleep', 'slap', 'smile', 'smug', 'stare', 'thumbsup', 'tickle', 'wave', 'wink', 'yawn'])
const OTAKU_ALIAS = { angry: 'mad', bonk: 'smack', think: 'confused' }
const PENYEDIA = [
  { nama: 'nekos.best', url: (k) => `https://nekos.best/api/v2/${k}`, ok: () => true, hasil: (j) => j?.results?.[0]?.url },
  { nama: 'purrbot', url: (k) => `https://api.purrbot.site/v2/img/sfw/${k}/gif`, ok: (k) => PURR.has(k), hasil: (j) => j?.link },
  { nama: 'waifu.pics', url: (k) => `https://api.waifu.pics/sfw/${k}`, ok: (k) => WAIFU.has(k), hasil: (j) => j?.url },
  { nama: 'otakugifs', url: (k) => `https://api.otakugifs.xyz/gif?reaction=${OTAKU_ALIAS[k] || k}`, ok: (k) => OTAKU.has(OTAKU_ALIAS[k] || k), hasil: (j) => j?.url }
]

/** satu GIF acak -> Buffer. Semua penyedia gagal: lempar galat berisi penyebab tiap server. */
export async function ambilGif(kunci) {
  const gagal = []
  for (const p of PENYEDIA) {
    if (!p.ok(kunci)) continue
    try {
      const url = p.hasil(await getJson(p.url(kunci), { timeout: 10000, headers: { 'user-agent': UA_APP } }))
      if (!/^https?:\/\//i.test(url || '')) { gagal.push(`${p.nama}: tidak ada hasil`); continue }
      const buf = await getBuffer(url, { timeout: 25000, max: 12 * 1024 * 1024, headers: { 'user-agent': UA_APP } })
      if (buf.length) return buf
    } catch (e) { gagal.push(`${p.nama}: ${describeNet(e)}`) }
  }
  console.warn(`[aksi] ${kunci} gagal ->`, gagal.join(' | ') || 'tidak ada penyedia')
  throw new Error(`semua server GIF tidak bisa dihubungi (${gagal[0] || 'tidak ada penyedia'})`)
}

function perintah([kunci, kalimat, alias, nama], interaksi) {
  return {
    name: nama || kunci, aliases: alias, slow: false, // langsung stiker, tanpa kartu proses
    desc: interaksi ? `Stiker anime: kamu ${kalimat} seseorang` : `Stiker anime: kamu ${kalimat}`,
    async run(ctx) {
      try {
        const gif = await ambilGif(kunci)
        await ffmpegBin()
        const webp = await videoToWebp(ffmpeg, gif, { ext: 'gif', maxSec: 6 })
        const pack = ctx.db.settings.sticker?.pack || ctx.config.sticker?.pack || ctx.config.botName
        const author = ctx.db.settings.sticker?.author || ctx.config.sticker?.author || 'zammsdev'
        await kirimStiker(ctx, injectExif(webp, pack, author), { tanpaSaluran: true })
      } catch (e) {
        console.warn(`[${nama || kunci}]`, e?.message || e)
        await ctx.fail(`♛ Gagal · ${String(e?.message || e).slice(0, 140)}`)
      }
    }
  }
}

export default [
  {
    name: 'aksi', aliases: ['aksistiker', 'listaksi'], desc: 'Daftar semua stiker aksi anime',
    async run(ctx) {
      const p = ctx.prefix
      const nama = (a) => `${p}${a[3] || a[0]}`
      await ctx.reply(box(ctx, 'Aksi Stiker', [
        ['Interaksi', INTERAKSI.map(nama).join('  ')],
        ['Ekspresi', EKSPRESI.map(nama).join('  ')],
        ['Contoh', `${p}hug  ·  ${p}tampar  ·  ${p}joget`],
        ['Sumber', 'nekos.best + cadangan, gratis tanpa API key']
      ]))
    }
  },
  ...INTERAKSI.map((a) => perintah(a, true)),
  ...EKSPRESI.map((a) => perintah(a, false))
]
