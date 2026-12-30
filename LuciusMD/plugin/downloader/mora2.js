// Lucius MD - zammsdev | Menu downloader: fitur pindahan Mora MD (tampilan Lucius)
import { portMora } from '../../lib/fitur/moraport.js'

export default [
  ...await portMora('Downloader/ttrich.js', ['ttrich'], { category: 'downloader' })
]
