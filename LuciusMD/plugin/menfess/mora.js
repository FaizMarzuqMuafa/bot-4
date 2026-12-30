// Lucius MD - zammsdev | pindahan Mora MD (tampilan Lucius)
import { portMora } from '../../lib/fitur/moraport.js'

const daftar = [
  ...await portMora('Menfess/kirim.js', ['menfess'], { category: 'menfess' }),
  ...await portMora('Menfess/atur.js', ['tarik','ungkap','samaran','blok','tolak','mflapor'], { category: 'menfess' }),
  ...await portMora('Menfess/balas.js', ['balas'], { category: 'menfess' }),
  ...await portMora('Menfess/chat.js', ['mfterima','mftolak','mflanjut','mfstop'], { category: 'menfess' }),
  ...await portMora('Menfess/kotak.js', ['mfku','inbox','outbox'], { category: 'menfess' }),
  ...await portMora('Menfess/moderasi.js', ['mfcek','mfban','mfunban','mfbanlist','mfstat'], { category: 'menfess' }),
]

// nama lama Lucius tetap jalan; .tolak sudah dipakai fitur lain, jadi menfess memakai .tolakmenfess
const lama = { balas: ['balasmenfess'], mfcek: ['cekmenfess'], tolak: ['terimamenfess'] }
for (const c of daftar) c.aliases = [...new Set([...(c.aliases || []), ...(lama[c.name] || [])])].filter((a) => a !== c.name)
for (const c of daftar) if (c.name === 'tolak') { c.name = 'tolakmenfess'; c.aliases = c.aliases.filter((a) => a !== 'tolak' && a !== 'tolakmenfess') }

for (const c of daftar) if (c.name === 'mfterima') c.aliases = c.aliases.filter((a) => a !== 'terimamenfess')

export default daftar
