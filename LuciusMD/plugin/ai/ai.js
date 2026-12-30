// Menu AI - Lucius MD · Zammsdev
import { usage, guard, textOrQuoted, request } from '../../lib/inti/kit.js'
import { tanyaAI, obrol, lupakan, tandai, kirimJawaban, NETRAL, PERSONA } from '../../lib/fitur/luciusai.js'

const kunci = (ctx) => `${ctx.from}|${ctx.sender}`

// command tugas: [nama, deskripsi, instruksi, contoh, alias]
const TUGAS = [
  ['gpt', 'Tanya AI gaya netral', '', 'gpt apa itu inflasi'],
  ['gemini', 'Tanya Gemini', '', 'gemini apa itu inflasi'],
  ['kodeai', 'Bantu bikin / perbaiki kode', 'Kamu programmer senior. Beri kode yang bisa jalan dalam blok ``` dan penjelasan singkat.', 'kodeai fungsi urutkan angka di js', ['code']],
  ['jelaskan', 'Jelaskan dengan bahasa gampang', 'Jelaskan hal berikut untuk pemula, pakai contoh.', 'jelaskan fotosintesis'],
  ['ringkas', 'Ringkas teks (bisa reply)', 'Ringkas teks berikut jadi poin-poin pendek. Jangan menambah fakta.', 'ringkas <teks>'],
  ['perbaiki', 'Rapikan ejaan & tata bahasa', 'Perbaiki ejaan dan tata bahasa teks berikut tanpa mengubah maksud. Balas hasilnya saja.', 'perbaiki sy mw pergi'],
  ['terjemahai', 'Terjemahan natural (.terjemahai jepang | teks)', 'Format input "bahasa tujuan | teks". Terjemahkan secara natural. Tanpa tanda | berarti ke bahasa Indonesia. Balas hasilnya saja.', 'terjemahai jepang | selamat pagi'],
  ['ideai', 'Cari ide', 'Beri 7 ide segar dan bisa dikerjakan untuk topik berikut.', 'ideai jualan anak kos', ['ide']],
  ['captionai', 'Bikin caption + hashtag', 'Buat 5 pilihan caption media sosial lengkap dengan hashtag.', 'captionai foto senja', ['caption']],
  ['cerpenai', 'Bikin cerpen orisinal', 'Tulis cerpen orisinal pendek (maks 300 kata) dengan tema berikut.', 'cerpenai hujan di stasiun', ['cerpen']],
  ['emailai', 'Susun email / surat', 'Susun email atau surat sopan berdasarkan kebutuhan berikut. Pakai [..] untuk data yang belum ada.', 'emailai izin tidak masuk kerja'],
  ['mathai', 'Bahas soal hitungan', 'Selesaikan langkah demi langkah dan periksa ulang hasilnya.', 'mathai 15% dari 240000'],
  ['resepai', 'Resep dari bahan yang ada', 'Buat satu resep rumahan dari bahan berikut: bahan, takaran, langkah.', 'resepai telur tahu kecap'],
  ['namaai', 'Ide nama', 'Beri 10 ide nama beserta arti singkat untuk kebutuhan berikut.', 'namaai toko kopi'],
  ['curhat', 'Curhat (Lucius serius mendengarkan)', 'Kamu pendengar yang hangat dan serius. Tanpa sindiran. Kalau ada tanda bahaya, sarankan hubungi orang terdekat atau 112.', 'curhat lagi capek banget'],
  ['roast', 'Lucius meroasting (bercanda)', PERSONA + '\nRoasting hal berikut secara lucu. Jangan menyerang fisik, suku, agama, atau gender.', 'roast kebiasaanku begadang']
]

// kirim jawaban (tabel / kode jadi AI Rich) dan ingat mesinnya, supaya reply berikutnya nyambung ke mesin yang sama
async function jawabAI(ctx, teks, mesin) {
  const sent = await kirimJawaban(ctx.sock, ctx.from, teks, ctx.quoted)
  tandai(sent?.key?.id, kunci(ctx), mesin)
  if (ctx.card) await ctx.card.finish('> ✦ ✅ Berhasil')
}

const tugas = TUGAS.map(([name, desc, instruksi, contoh, aliases = []]) => ({
  name, aliases, desc, slow: true,
  async run(ctx) {
    const isi = textOrQuoted(ctx)
    if (!isi) return usage(ctx, `${name} <teks>`, contoh)
    if (name === 'gpt' || name === 'gemini') return jawabAI(ctx, await obrol(kunci(ctx), isi, { mesin: name, user: ctx.sender }), name)
    await jawabAI(ctx, await tanyaAI([{ role: 'system', content: `${NETRAL}\n${instruksi}` }, { role: 'user', content: isi.slice(0, 3000) }]), 'gpt')
  }
}))

// gambar AI: [nama, deskripsi, tambahan prompt, lebar, tinggi]
const GAMBAR = [
  ['imagine', 'Buat gambar dari teks', '', 1024, 1024, ['img']],
  ['animeai', 'Gambar gaya anime', ', anime illustration, detailed, vibrant', 832, 1216],
  ['wallai', 'Wallpaper HP', ', phone wallpaper, high detail', 720, 1280],
  ['logoai', 'Konsep logo', ', minimalist vector logo, flat, white background', 1024, 1024]
]
const gambar = GAMBAR.map(([name, desc, tambah, w, h, aliases = []]) => ({
  name, aliases, desc, slow: true,
  async run(ctx) {
    const p = textOrQuoted(ctx)
    if (!p) return usage(ctx, `${name} <deskripsi>`, `${name} naga di atas kastil`)
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(p.slice(0, 500) + tambah)}?width=${w}&height=${h}&safe=true&nologo=true&seed=${Math.floor(Math.random() * 1e9)}`
    const image = await request(url, { as: 'buffer', timeout: 120_000 })
    if (!String(image.mime).startsWith('image/')) throw new Error('server gambar tidak mengirim gambar')
    await ctx.sock.sendMessage(ctx.from, { image, caption: `✦ ${p.slice(0, 200)}` }, { quoted: ctx.quoted })
  }
}))

const inti = [
  {
    name: 'ai', desc: 'Ngobrol sama Lucius AI (sombong)', slow: true,
    async run(ctx) {
      const t = textOrQuoted(ctx)
      if (!t) return usage(ctx, 'ai <pesan>', 'ai siapa kamu')
      await jawabAI(ctx, await obrol(kunci(ctx), t, { nama: ctx.user?.name || '', user: ctx.sender }), 'lucius')
    }
  },
  {
    name: 'resetai', desc: 'Hapus ingatan obrolan AI',
    async run(ctx) { lupakan(kunci(ctx)); await ctx.reply('♛ Ingatan obrolan dihapus.') }
  }
]
export default [...inti, ...tugas, ...gambar].map(guard)
