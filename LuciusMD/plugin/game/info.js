// Lucius MD - zammsdev | info game & daftar karakter adu anime
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { guard, usage, box } from '../../lib/inti/kit.js'

const DB = fileURLToPath(new URL('../../assets/gamedata/aduanime.db', import.meta.url))
const baca = (sql, ...p) => { const d = new DatabaseSync(DB, { readOnly: true }); try { return d.prepare(sql).all(...p) } finally { d.close() } }

export default [
  guard({
    name: 'listbudgetanimechar', desc: 'Daftar karakter per anime',
    async run(ctx) {
      const q = ctx.text.trim()
      if (!q) {
        const a = baca('SELECT anime, COUNT(*) n FROM karakter GROUP BY anime ORDER BY anime')
        return ctx.reply(`${box(ctx, 'Daftar Anime', a.map((x) => [x.anime, x.n]))}\n\n⛧ ${ctx.prefix}listbudgetanimechar <anime>`)
      }
      const r = baca("SELECT * FROM karakter WHERE lower(replace(anime,'_',' ')) LIKE ?", `%${q.toLowerCase().replace(/_/g, ' ')}%`)
      if (!r.length) return usage(ctx, 'listbudgetanimechar <anime>', 'listbudgetanimechar naruto')
      await ctx.reply(box(ctx, r[0].anime, r.slice(0, 150).map((x, i) => [i + 1, x.nama || x.karakter || x.name])))
    }
  }),
  {
    name: 'gameinfo', desc: 'Daftar dan cara main game',
    async run(ctx) {
      await ctx.reply(box(ctx, 'Info Game', [['Tebak', `${ctx.prefix}menu game`], ['Jawab', `${ctx.prefix}jawab <jawaban>`], ['Menyerah', `${ctx.prefix}nyerah`], ['Spy', `${ctx.prefix}spy`], ['Kuis web', `${ctx.prefix}kuisweb`]]))
    }
  }
]
