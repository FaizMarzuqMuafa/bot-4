// Audio pengiring .menu dan .allmenu, dikirim sebagai VN. Ganti file LuciusMD/assets/menu.mp3 kalau mau lagu lain.
import fs from 'fs'
import path from 'path'
import { PATHS } from '../inti/paths.js'
import { ffmpeg } from '../inti/ffmpeg.js'

let vn = null   // hasil konversi disimpan selama bot hidup: { mtime, ogg }

export async function kirimAudioMenu(ctx) {
  try {
    const file = path.join(PATHS.assets, 'menu.mp3')
    const { mtimeMs } = fs.statSync(file)
    if (vn?.mtime !== mtimeMs) vn = { mtime: mtimeMs, ogg: await ffmpeg(fs.readFileSync(file), 'mp3', ['-i', '{in}', '-vn', '-c:a', 'libopus', '-b:a', '64k', '-ar', '48000', '-ac', '1', '{out}'], 'ogg') }
    await ctx.sock.sendMessage(ctx.from, { audio: vn.ogg, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: ctx.quoted })
  } catch (e) { console.log('[menu.mp3]', e?.message || e) }
}
