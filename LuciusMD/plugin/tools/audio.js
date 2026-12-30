// Lucius MD - zammsdev | Menu Tools: efek audio & video (butuh ffmpeg)
import { usage, mediaOf, downloadMedia, clip } from '../../lib/inti/kit.js'
import { ffmpeg } from '../../lib/inti/ffmpeg.js'

const AUD = ['audioMessage', 'videoMessage', 'documentMessage']
const VID = ['videoMessage', 'documentMessage']
const MAXMB = 40

async function input(ctx, types, name, ex = '') {
  const found = mediaOf(ctx.m, types)
  const okDoc = found?.type !== 'documentMessage' || /^(audio|video)\//.test(found.node.mimetype || '')
  if (!found || !okDoc) { await usage(ctx, name, `${name}${ex ? ' ' + ex : ''}  (kirim/reply ${types.includes('audioMessage') ? 'audio / video' : 'video'})`); return null }
  if ((found.node.fileLength?.toNumber?.() ?? Number(found.node.fileLength ?? 0)) > MAXMB * 1048576) { await ctx.fail(`♛ Maksimal ${MAXMB} MB.`); return null }
  const buf = await downloadMedia(ctx.sock, found)
  return { buf, kind: found.type, mime: found.node.mimetype || '' }
}
const sendAudio = (ctx, buf, ptt = false) => ctx.sock.sendMessage(ctx.from, { audio: buf, mimetype: ptt ? 'audio/ogg; codecs=opus' : 'audio/mpeg', ptt }, { quoted: ctx.m })
const sendVideo = (ctx, buf, extra = {}) => ctx.sock.sendMessage(ctx.from, { video: buf, mimetype: 'video/mp4', ...extra }, { quoted: ctx.m })
const ext = (i) => (i.kind === 'audioMessage' ? 'ogg' : 'mp4')
const num = (v, d, a, b) => Math.min(Math.max(Number(v) || d, a), b)

// efek audio: nama, deskripsi, filter (fn arg -> string), alias
const AFX = [
  ['bass', 'Tebalkan bass', (n) => `equalizer=f=60:width_type=o:width=2:g=${num(n, 14, 1, 30)},volume=0.9`, ['bassboost'], '14'],
  ['nightcore', 'Nada tinggi & cepat', () => 'asetrate=44100*1.25,aresample=44100', ['nc']],
  ['slowed', 'Pelan & dalam (slowed)', () => 'asetrate=44100*0.85,aresample=44100', ['slowdown']],
  ['chipmunk', 'Suara tupai', () => 'asetrate=44100*1.7,aresample=44100', ['tupai']],
  ['deep', 'Suara berat', () => 'asetrate=44100*0.7,aresample=44100', ['berat']],
  ['balikaudio', 'Putar audio mundur', () => 'areverse', ['reverseaudio']],
  ['robot', 'Suara robot', () => "afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75", []],
  ['echo', 'Efek gema', () => 'aecho=0.8:0.88:500:0.4', ['gema']],
  ['tremolo', 'Efek bergetar', () => 'tremolo=f=6:d=0.8', []],
  ['audio8d', 'Efek 8D (berputar di headphone)', () => 'apulsator=hz=0.2', ['8d']],
  ['volume', 'Atur volume (0.1–5)', (n) => `volume=${num(n, 2, 0.1, 5)}`, ['vol'], '2'],
  ['tempo', 'Ubah kecepatan tanpa ubah nada (0.5–2)', (n) => `atempo=${num(n, 1.25, 0.5, 2)}`, ['kecepatanaudio'], '1.25'],
  ['normalisasi', 'Ratakan volume audio', () => 'loudnorm=I=-16:TP=-1.5:LRA=11', ['loudnorm']]
]
const audioCmds = AFX.map(([name, desc, filt, aliases, ex]) => ({
  name, aliases, desc: `${desc} (reply audio/video)`,
  async run(ctx) {
    const i = await input(ctx, AUD, name, ex)
    if (!i) return
    const out = await ffmpeg(i.buf, ext(i), ['-i', '{in}', '-vn', '-af', filt(ctx.args[0]), '-c:a', 'libmp3lame', '-b:a', '128k', '{out}'], 'mp3')
    await sendAudio(ctx, out)
  }
}))

const T = /^(\d{1,2}:)?\d{1,2}:\d{2}(\.\d+)?$|^\d+(\.\d+)?$/

export default [
  ...audioCmds,
  {
    name: 'tomp3', aliases: ['jadimp3', 'ambilaudio'], desc: 'Video jadi audio MP3',
    async run(ctx) {
      const i = await input(ctx, AUD, 'tomp3'); if (!i) return
      await sendAudio(ctx, await ffmpeg(i.buf, ext(i), ['-i', '{in}', '-vn', '-c:a', 'libmp3lame', '-b:a', '128k', '{out}'], 'mp3'))
    }
  },
  {
    name: 'tovn', aliases: ['jadivn', 'tovoice'], desc: 'Audio jadi voice note',
    async run(ctx) {
      const i = await input(ctx, AUD, 'tovn'); if (!i) return
      await sendAudio(ctx, await ffmpeg(i.buf, ext(i), ['-i', '{in}', '-vn', '-c:a', 'libopus', '-b:a', '48k', '-ac', '1', '{out}'], 'ogg'), true)
    }
  },
  {
    name: 'potong', aliases: ['trim', 'cut', 'potongvideo'], desc: 'Potong audio/video: potong 00:10 00:25',
    async run(ctx) {
      const [a, b] = ctx.args
      if (!T.test(a || '') || !T.test(b || '')) return usage(ctx, 'potong', 'potong 00:10 00:25  (kirim/reply audio atau video)')
      const i = await input(ctx, AUD, 'potong', '00:10 00:25'); if (!i) return
      if (i.kind === 'audioMessage') return sendAudio(ctx, await ffmpeg(i.buf, 'ogg', ['-ss', a, '-to', b, '-i', '{in}', '-vn', '-c:a', 'libmp3lame', '-b:a', '128k', '{out}'], 'mp3'))
      await sendVideo(ctx, await ffmpeg(i.buf, 'mp4', ['-ss', a, '-to', b, '-i', '{in}', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-c:a', 'aac', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '{out}'], 'mp4'))
    }
  },
  {
    name: 'bisukanvideo', aliases: ['hapussuara', 'mutevideo'], desc: 'Hilangkan suara dari video',
    async run(ctx) {
      const i = await input(ctx, VID, 'mute'); if (!i) return
      await sendVideo(ctx, await ffmpeg(i.buf, 'mp4', ['-i', '{in}', '-c:v', 'copy', '-an', '-movflags', '+faststart', '{out}'], 'mp4'))
    }
  },
  {
    name: 'ambilframe', aliases: ['thumbnailvideo', 'frame'], desc: 'Ambil gambar dari video: ambilframe 00:05',
    async run(ctx) {
      const t = ctx.args[0] || '0'
      if (!T.test(t)) return usage(ctx, 'ambilframe', 'ambilframe 00:05  (kirim/reply video)')
      const i = await input(ctx, VID, 'ambilframe', '00:05'); if (!i) return
      const jpg = await ffmpeg(i.buf, 'mp4', ['-ss', t, '-i', '{in}', '-frames:v', '1', '-q:v', '2', '{out}'], 'jpg').catch((e) => { if (e.code === 'ENOENT') return null; throw e })
      if (!jpg) return ctx.fail(`♛ Gagal · videonya lebih pendek dari ${t}`)
      await ctx.sock.sendMessage(ctx.from, { image: jpg, caption: ctx.f(`♛ Frame ${t}`) }, { quoted: ctx.m })
    }
  },
  {
    name: 'togif', aliases: ['videogif', 'jadigif'], desc: 'Video jadi GIF (tanpa suara, maks 10 detik)',
    async run(ctx) {
      const i = await input(ctx, VID, 'togif'); if (!i) return
      await sendVideo(ctx, await ffmpeg(i.buf, 'mp4', ['-i', '{in}', '-t', '10', '-an', '-vf', 'fps=15,scale=480:-2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '{out}'], 'mp4'), { gifPlayback: true })
    }
  },
  {
    name: 'kompresvideo', aliases: ['compressvideo', 'kecilkanvideo'], desc: 'Perkecil ukuran video (480p)',
    async run(ctx) {
      const i = await input(ctx, VID, 'kompresvideo'); if (!i) return
      const out = await ffmpeg(i.buf, 'mp4', ['-i', '{in}', '-vf', 'scale=-2:480', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '32', '-c:a', 'aac', '-b:a', '96k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '{out}'], 'mp4')
      await sendVideo(ctx, out, { caption: ctx.f(`♛ ${(i.buf.length / 1048576).toFixed(1)} MB → ${(out.length / 1048576).toFixed(1)} MB`) })
    }
  },
  {
    name: 'balikvideo', aliases: ['reversevideo'], desc: 'Putar video mundur (maks 15 detik)',
    async run(ctx) {
      const i = await input(ctx, VID, 'balikvideo'); if (!i) return
      await sendVideo(ctx, await ffmpeg(i.buf, 'mp4', ['-i', '{in}', '-t', '15', '-vf', 'reverse', '-af', 'areverse', '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '{out}'], 'mp4'))
    }
  },
  {
    name: 'cepatvideo', aliases: ['fastvideo', 'speedup'], desc: 'Percepat video 2x',
    async run(ctx) {
      const i = await input(ctx, VID, 'cepatvideo'); if (!i) return
      await sendVideo(ctx, await ffmpeg(i.buf, 'mp4', ['-i', '{in}', '-filter_complex', '[0:v]setpts=0.5*PTS[v];[0:a]atempo=2[a]', '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '{out}'], 'mp4').catch(() => ffmpeg(i.buf, 'mp4', ['-i', '{in}', '-an', '-vf', 'setpts=0.5*PTS', '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '{out}'], 'mp4')))
    }
  },
  {
    name: 'lambatvideo', aliases: ['slowvideo', 'slowmo'], desc: 'Perlambat video 2x',
    async run(ctx) {
      const i = await input(ctx, VID, 'lambatvideo'); if (!i) return
      await sendVideo(ctx, await ffmpeg(i.buf, 'mp4', ['-i', '{in}', '-filter_complex', '[0:v]setpts=2*PTS[v];[0:a]atempo=0.5[a]', '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '{out}'], 'mp4').catch(() => ffmpeg(i.buf, 'mp4', ['-i', '{in}', '-an', '-vf', 'setpts=2*PTS', '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '{out}'], 'mp4')))
    }
  },
  {
    name: 'infomedia', aliases: ['mediainfo', 'durasi'], desc: 'Durasi & ukuran audio/video',
    async run(ctx) {
      const found = mediaOf(ctx.m, ['audioMessage', 'videoMessage', 'documentMessage', 'imageMessage', 'stickerMessage'])
      if (!found) return usage(ctx, 'infomedia', 'infomedia  (kirim/reply media)')
      const n = found.node, size = n.fileLength?.toNumber?.() ?? Number(n.fileLength ?? 0)
      const { box } = await import('../../lib/inti/kit.js')
      await ctx.reply(box(ctx, 'Info Media', [['Jenis', found.type.replace('Message', '')], ['Tipe', n.mimetype || '-'], ['Ukuran', size ? `${(size / 1048576).toFixed(2)} MB` : '-'], n.seconds && ['Durasi', `${n.seconds} detik`], n.width && ['Resolusi', `${n.width} × ${n.height}`], n.fileName && ['Nama', clip(n.fileName, 40)], n.ptt && ['Voice note', 'ya']]))
    }
  }
]
