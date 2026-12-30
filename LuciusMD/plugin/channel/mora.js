// Lucius MD - zammsdev | Menu channel: fitur pindahan Mora MD (tampilan Lucius)
import { portMora } from '../../lib/fitur/moraport.js'

export default [
  ...await portMora('Channel/playch.js', ['playch'], { category: 'channel' }),
  ...await portMora('Channel/upsa.js', ['upsa'], { category: 'channel' }),
  ...await portMora('Channel/setch.js', ['setch'], { category: 'channel' }),
  ...await portMora('Channel/setsaluran.js', ['setsaluran'], { category: 'channel' }),
  ...await portMora('Channel/setsaluran2.js', ['setsaluran2'], { category: 'channel' })
]
