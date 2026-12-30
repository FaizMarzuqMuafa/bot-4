// .play & .lirik persis Mora MD (tanpa Auralys)
import play from '../../lib/modul/plugins/Musik/play.js'
import lirik from '../../lib/modul/plugins/Musik/lirik.js'
import { fromMora } from '../../lib/fitur/mora.js'

export default [
  fromMora({ ...play, alias: [] }, { category: 'music' }),
  fromMora(lirik, { category: 'music' })
]
