// Lucius MD - Sticker React (khusus owner)
import fs from 'fs'
import crypto from 'crypto'
import { mediaOf, downloadMedia, usage, box } from '../../lib/inti/kit.js'
import { cfg, norm, isEmoji, fileOf, DIR } from '../../lib/fitur/stickerreact.js'
import { save } from '../../lib/inti/database.js'
import path from 'path'
import { PATHS } from '../../lib/inti/paths.js'

const STATUS = ['⏳', '✅', '❌']
const JENIS = { proses: 'proses', jampasir: 'proses', '⏳': 'proses', berhasil: 'berhasil', ceklis: 'berhasil', '✅': 'berhasil', gagal: 'gagal', silang: 'gagal', '❌': 'gagal' }
export default [
  {
    name: 'setstatus', aliases: ['setstikerstatus'], desc: 'Ganti stiker status: reply stiker + setstatus proses|berhasil|gagal', ownerOnly: true,
    async run(ctx) {
      const kind = JENIS[norm(ctx.args[0]).toLowerCase()]
      const found = mediaOf(ctx.m, ['stickerMessage'])
      if (!kind || !found) return usage(ctx, 'setstatus', 'setstatus proses  (reply stiker) | berhasil | gagal')
      const buf = await downloadMedia(ctx.sock, found)
      fs.writeFileSync(path.join(PATHS.assets, 'react', `${kind}.webp`), buf)
      await ctx.reply(box(ctx, 'Stiker Status Diganti', [['Status', kind]]))
    }
  },
  {
    name: 'addreact', aliases: ['setreact'], desc: 'Reply stiker: addreact 😹', ownerOnly: true,
    async run(ctx) {
      const e = norm(ctx.args[0])
      const found = mediaOf(ctx.m, ['stickerMessage'])
      if (!isEmoji(e) || !found) return usage(ctx, 'addreact', 'addreact 😹  (reply stiker)')
      if (STATUS.map(norm).includes(e)) return ctx.fail('♛ Emoji itu dipakai status bot, pilih yang lain.')
      const name = `${crypto.randomBytes(5).toString('hex')}.webp`
      fs.mkdirSync(DIR, { recursive: true })
      fs.writeFileSync(fileOf(name), await downloadMedia(ctx.sock, found))
      cfg().rules[e] = name
      save()
      await ctx.reply(box(ctx, 'React Tersimpan', [['Emoji', e], ['Jumlah', `${cfg().count} stiker`], 'react pesan apa pun pakai emoji itu']))
    }
  },
  {
    name: 'delreact', aliases: ['hapusreact'], desc: 'Hapus react: delreact 😹', ownerOnly: true,
    async run(ctx) {
      const e = norm(ctx.args[0])
      const c = cfg()
      if (!c.rules[e]) return ctx.fail('♛ React itu tidak ada. Cek .listreact')
      fs.rmSync(fileOf(c.rules[e]), { force: true })
      delete c.rules[e]
      save()
      await ctx.reply(box(ctx, 'React Dihapus', [['Emoji', e]]))
    }
  },
  {
    name: 'listreact', aliases: ['reactlist'], desc: 'Daftar sticker react', ownerOnly: true,
    async run(ctx) {
      const c = cfg()
      await ctx.reply(box(ctx, 'Sticker React', [['Status', c.on ? 'ON' : 'OFF'], ['Jumlah', c.count], ['Jeda', `${c.delay} ms`], ['Emoji', Object.keys(c.rules).join(' ') || 'belum ada']]))
    }
  },
  {
    name: 'reactset', desc: 'reactset on|off|jumlah 15|jeda 300', ownerOnly: true,
    async run(ctx) {
      const [a = '', b] = ctx.args.map((x) => x.toLowerCase())
      const c = cfg()
      const n = Math.round(Number(b))
      if (a === 'on' || a === 'off') c.on = a === 'on'
      else if (a === 'jumlah' && n) c.count = Math.max(1, Math.min(50, n))
      else if (a === 'jeda' && n) c.delay = Math.max(150, Math.min(2000, n))
      else return usage(ctx, 'reactset', 'reactset jumlah 15')
      save()
      await ctx.reply(box(ctx, 'Sticker React', [['Status', c.on ? 'ON' : 'OFF'], ['Jumlah', c.count], ['Jeda', `${c.delay} ms`]]))
    }
  }
]
