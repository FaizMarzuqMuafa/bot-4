// Game tebak-tebakan dari assets/gamedata (Lucius MD)
import fs from 'node:fs'
import { box, pick, rand, clip } from '../../lib/inti/kit.js'
import { active, live } from '../../lib/game/gamestate.js'
import { kirimKartu } from '../../lib/pesan/kartulink.js'

const data = (n) => JSON.parse(fs.readFileSync(new URL(`../../assets/gamedata/${n}.json`, import.meta.url)))
const negara = new Intl.DisplayNames(['id'], { type: 'region' })
const namaId = (img) => { try { return negara.of(img.match(/\/(\w{2})\.png/)[1].toUpperCase()) } catch { return null } }
const soalTeks = (x) => ({ soal: x.soal, jawab: x.jawaban })
const soalGambar = (x) => ({ img: x.img, soal: x.deskripsi, jawab: x.jawaban })

const GAME = {
  tebakdrakor: ['Tebak Drakor', soalGambar],
  tebakepep: ['Tebak Karakter FF', soalGambar],
  tebakjkt48: ['Tebak Member JKT48', (x) => ({ img: x.img, soal: 'Siapa member ini?', jawab: x.jawaban })],
  tebakgambar: ['Tebak Gambar', (x) => ({ img: x.img, jawab: x.jawaban })],
  tebakbendera: ['Tebak Bendera', (x) => ({ img: x.img, soal: 'Negara apa ini?', jawab: namaId(x.img) || x.name, alt: [x.name] })],
  tebakmakanan: ['Tebak Makanan', soalGambar],
  tebaklogo: ['Tebak Logo', soalGambar],
  tebakgame: ['Tebak Game', (x) => ({ img: x.img, soal: 'Game apa ini?', jawab: x.jawaban })],
  tebaklagu: ['Tebak Lagu', (x) => ({ audio: x.lagu, soal: `Penyanyi: ${x.artis}`, jawab: x.judul })],
  tebakkata: ['Tebak Kata', soalTeks],
  susunkata: ['Susun Kata', (x) => ({ soal: `${x.soal}\nTipe: ${x.tipe}`, jawab: x.jawaban })],
  tebakkimia: ['Tebak Kimia', (x) => ({ soal: `Lambang unsur ${x.unsur}?`, jawab: x.lambang })],
  siapakahaku: ['Siapakah Aku', soalTeks],
  asahotak: ['Asah Otak', soalTeks],
  caklontong: ['Cak Lontong', soalTeks],
  tebaktebakan: ['Tebak-tebakan', soalTeks],
  lengkapikalimat: ['Lengkapi Kalimat', soalTeks],
  trivia: ['Trivia', soalTeks]
}

async function ambilGambar(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(15_000), headers: { 'user-agent': 'Mozilla/5.0' } })
  if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) throw new Error(`gambar ${r.status}`)
  return Buffer.from(await r.arrayBuffer())
}

async function main(ctx, nama) {
  if (live(ctx.from)) return ctx.fail('♛ Masih ada soal aktif. .jawab atau .nyerah')
  const [judul, olah] = GAME[nama]
  const sesi = { type: nama, until: Date.now() + 90_000, reward: rand(300, 700) }
  active.set(ctx.from, sesi) // kunci dulu agar tidak dobel
  try {
    const list = data(nama)
    let q, image
    // link gambar kadang mati: coba soal lain
    for (let i = 0; i < 4 && !q; i++) {
      const c = olah(pick(list))
      if (!c.img) q = c
      else try { image = await ambilGambar(c.img); q = c } catch (e) { console.log(`[${nama}]`, e.message) }
    }
    if (!q) throw new Error('gambar soal tidak bisa dibuka')
    Object.assign(sesi, { answer: String(q.jawab).trim(), alt: q.alt, until: Date.now() + 90_000 })
    const petunjuk = sesi.answer.split(' ').map((w) => w[0] + ' _'.repeat(w.length - 1)).join('   ')
    const teks = `♛ ${judul} ♛\n${q.soal ? `\n${clip(q.soal, 500)}\n` : ''}\n⛧ Petunjuk · ${petunjuk}\n⛧ Waktu · 90 detik\n⛧ Jawab · ${ctx.prefix}jawab <jawaban>\n⛧ Menyerah · ${ctx.prefix}nyerah`
    if (image) await kirimKartu(ctx, { image, teks, judul, ket: 'Ketuk untuk memperbesar', dokumen: false })
    else await ctx.reply(teks)
    if (q.audio) await ctx.sock.sendMessage(ctx.from, { audio: { url: q.audio }, mimetype: 'audio/mpeg' })
  } catch (e) {
    if (active.get(ctx.from) === sesi) active.delete(ctx.from)
    console.log(`[${nama}]`, e?.message || e)
    await ctx.fail('♛ Soal gagal dimuat, coba lagi.')
  }
}

const acak = (name, judul) => ({ name, desc: `${judul} acak`, run: async (ctx) => ctx.reply(box(ctx, judul, [[judul, pick(data(name))]])) })

export default [
  ...Object.entries(GAME).map(([name, [judul]]) => ({ name, desc: judul, run: (ctx) => main(ctx, name) })),
  acak('truth', 'Truth'),
  acak('dare', 'Dare')
]
