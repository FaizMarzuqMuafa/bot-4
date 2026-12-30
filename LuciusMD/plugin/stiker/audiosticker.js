// Lucius MD - .sa : stiker bersuara (dari Mora MD)
import { runAudioSticker, runSaAudio } from '../../lib/modul/Stiker/stk-audio.js'
import { fromMora } from '../../lib/fitur/mora.js'
import { portMora } from '../../lib/fitur/moraport.js'

const lirik = await portMora('Musik/lirikbrat.js', ['lirikbratstc'], { category: 'stiker' })

export default [...[
  { name: 'sa', alias: ['stickeraudio', 'stikeraudio', 'audiosticker', 'saudio'], desc: 'Stiker + suara (maks 60 detik)', run: runAudioSticker },
  { name: 'saaudio', alias: ['saa'], desc: 'Video jadi stiker + audio pilihanmu', run: runSaAudio }
].map((c) => fromMora(c, { category: 'stiker' })), ...lirik]
