// .shazam (dari Mora MD): kenali lagu dari audio / VN / video yang dibalas, tanpa API key
import shazam, { MAX_SECONDS } from '../../lib/situs/Musik/shazam.js'
import { ffmpeg } from '../../lib/inti/ffmpeg.js'
import { guard, mediaOf, downloadMedia, clip } from '../../lib/inti/kit.js'
import { kartu, perintah, salin, buka } from '../../lib/pesan/tombol.js'

export const _sz = { recognize: shazam.recognize, youtube: shazam.youtube }

export default guard({
  name: 'shazam', aliases: ['shz', 'kenallagu', 'whatmusic'], desc: 'Kenali lagu: reply audio/video + shazam [mulai] [detik]', slow: true,
  async run(ctx) {
    const p = ctx.prefix
    const media = mediaOf(ctx.m, ['audioMessage', 'videoMessage', 'documentMessage'])
    if (!media) return ctx.fail(`♛ Reply audio / VN / video dengan ${p}shazam\n⛧ ${p}shazam 20 10 = mulai detik 20, sampel 10 detik`)
    if (Number(media.node.fileLength || 0) > 50 * 1024 * 1024) return ctx.fail('♛ File maksimal 50 MB.')
    const mulai = Math.max(0, Math.floor(Number(ctx.args[0]) || 0))
    const detik = Math.min(MAX_SECONDS, Math.max(3, Math.floor(Number(ctx.args[1]) || MAX_SECONDS)))
    // diubah ke WAV 16 kHz mono dulu supaya pustaka Shazam tidak perlu memanggil ffmpeg sendiri
    const wav = await ffmpeg(await downloadMedia(ctx.sock, media), 'bin', ['-i', '{in}', '-ss', String(mulai), '-t', String(detik), '-vn', '-ac', '1', '-ar', '16000', '{out}'], 'wav')
    const hasil = await _sz.recognize(wav, { limit: 1, seconds: detik, country: 'US', language: 'id-ID', device: 'android' })
    const t = hasil.matches[0]?.track
    if (!t) return ctx.fail(`♛ Lagu tidak dikenali. Coba bagian lain: ${p}shazam 20 10`)
    const video = t.key ? await _sz.youtube(t.key, { query: `${t.title} ${t.artist}`.slice(0, 80) }).catch(() => null) : null
    const judul = `${t.title} - ${t.artist}`
    if (t.artwork) await ctx.sock.sendMessage(ctx.from, { image: { url: t.artwork }, caption: clip(judul, 100) }, { quoted: ctx.quoted }).catch(() => {})
    await kartu(ctx, `♛ SHAZAM ♛\n⛧ Judul · ${t.title}\n⛧ Artis · ${t.artist}\n⛧ Album · ${t.album || '-'}\n⛧ Rilis · ${t.released || '-'}\n⛧ Genre · ${t.genre || '-'}`, [
      salin('📋 Salin Judul', judul),
      perintah('🎵 Putar', `play ${clip(judul, 80)}`),
      ...(video?.url ? [buka('▶️ YouTube', video.url)] : []),
      ...(t.url ? [buka('🔗 Shazam', t.url)] : [])
    ])
  }
})
