// Lucius MD - zammsdev | Menu music: fitur pindahan Mora MD (tampilan Lucius)
import { portMora } from '../../lib/fitur/moraport.js'

export default [
  ...await portMora('Musik/auralys.js', ['auralys', 'auralyspick', 'auralysdl', 'auralyslirik'], { category: 'music' }),
  ...await portMora('Musik/play2.js', ['play2', 'play2pick'], { category: 'music' }),
  ...await portMora('Musik/soundcloud.js', ['scs', 'playsc', 'scdl'], { category: 'music' }),
  ...await portMora('Musik/chord.js', ['chord'], { category: 'music' }),
  ...await portMora('Musik/efekaudio.js', ['efekaudio', 'helium', 'alien', 'demon', 'reverb', 'fast', 'slow', 'vibrato', 'flanger', 'chorus', 'phaser', 'distortion', 'blown', 'earrape', 'karaoke', 'normalize', 'radio', 'telephone', 'underwater'], { category: 'music' }),
  ...await portMora('Musik/lirikbrat.js', ['lirikbrat'], { category: 'music' }),
  ...await portMora('Musik/audiotools.js', ['audioconv', 'audioviz'], { category: 'music' }),
  ...await portMora('Musik/videoaudio.js', ['gantiaudiovid'], { category: 'music' }),
  ...await portMora('Musik/bikinlagu.js', ['bikinlagu'], { category: 'music' })
]
