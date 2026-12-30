// Lucius MD - zammsdev | pindahan Mora MD (tampilan Lucius)
import { portMora } from '../../lib/fitur/moraport.js'

export default [
  ...await portMora('Grup/temagc.js', ['temagc'], { category: 'group' }),
]
