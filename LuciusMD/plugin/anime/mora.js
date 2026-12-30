// Lucius MD - zammsdev | Menu anime: fitur pindahan Mora MD (tampilan Lucius)
import { portMora } from '../../lib/fitur/moraport.js'

export default [
  ...await portMora('Anime/animeinfo.js', ['animeinfo', 'charinfo', 'animechar'], { category: 'anime' })
]
