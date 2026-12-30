// Lucius MD - zammsdev | pindahan Mora MD (tampilan Lucius)
import { portMora } from '../../lib/fitur/moraport.js'

export default [
  ...await portMora('Game/spy.js', ['spy','spycreate','spyjoin','spystart','spyc','spyvote','spyroom','spybatal','spystop'], { category: 'game' }),
  ...await portMora('Game/kuisweb.js', ['kuisweb'], { category: 'game' }),
]
