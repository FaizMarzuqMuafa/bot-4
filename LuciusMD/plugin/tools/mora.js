// Lucius MD - zammsdev | pindahan Mora MD (tampilan Lucius)
import { portMora } from '../../lib/fitur/moraport.js'

export default [
  ...await portMora('Tools/Canggih/info.js', ['cariweb'], { category: 'tools' }),
  ...await portMora('Tools/Canggih/bikin.js', ['excel','diagram','rumus'], { category: 'tools' }),
  ...await portMora('Tools/Canggih/waktu.js', ['adzan','rss'], { category: 'tools' }),
  ...await portMora('Tools/browse.js', ['browse'], { category: 'tools' }),
  ...await portMora('Tools/lokasi.js', ['lokasi'], { category: 'tools' }),
  ...await portMora('Tools/jarak.js', ['hitungjarak'], { category: 'tools' }),
  ...await portMora('Tools/jadian.js', ['hitungjadian'], { category: 'tools' }),
]
