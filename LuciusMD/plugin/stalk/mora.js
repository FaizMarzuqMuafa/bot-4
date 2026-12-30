// Lucius MD - zammsdev | Menu stalk: fitur pindahan Mora MD (tampilan Lucius)
import { portMora } from '../../lib/fitur/moraport.js'

export default [
  ...await portMora('Stalk/stalk.js', ['stalkig', 'stalktw', 'stalkyt', 'stalkpin', 'stalktg', 'stalknft'], { category: 'stalk' }),
  ...await portMora('Stalk/stalktt.js', ['stalktt', 'stalkttvid'], { category: 'stalk' }),
  ...await portMora('Stalk/roblox.js', ['stalkrb'], { category: 'stalk' }),
  ...await portMora('Stalk/stalkbs.js', ['stalkbs'], { category: 'stalk' }),
  ...await portMora('Stalk/stalkhok.js', ['stalkhok'], { category: 'stalk' }),
  ...await portMora('Stalk/stalksus.js', ['stalksus'], { category: 'stalk' }),
  ...await portMora('Stalk/stalkgng.js', ['stalkgng'], { category: 'stalk' })
]
