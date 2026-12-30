// Lucius MD - zammsdev | Menu search: fitur pindahan Mora MD (tampilan Lucius)
import { portMora } from '../../lib/fitur/moraport.js'

export default [
  ...await portMora('Cari/donghua.js', ['donghuasearch'], { category: 'search' }),
  ...await portMora('Cari/igreels.js', ['igreels'], { category: 'search' }),
  ...await portMora('Cari/loker.js', ['cariloker'], { category: 'search' }),
  ...await portMora('Cari/moj.js', ['mojsearch', 'moj'], { category: 'search' }),
  ...await portMora('Cari/pinrich.js', ['pinrich', 'pinsave'], { category: 'search' }),
  ...await portMora('Cari/pixiv.js', ['pixiv', 'pixivdl'], { category: 'search' })
]
