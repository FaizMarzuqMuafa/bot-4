// Lucius MD - zammsdev | .hd / .remini / .rbg (dari Mora MD, lengkap dengan mesin cadangannya)
import { portMora } from '../../lib/fitur/moraport.js'

// slow: true -> pakai kartu proses (kategori tools bawaannya tanpa kartu)
export default [
  ...await portMora('Tools/upscale.js', ['upscale'], { category: 'tools' }),
  ...await portMora('Tools/enhance.js', ['enhance'], { category: 'tools' }),
  ...await portMora('Tools/removebg.js', ['removebg'], { category: 'tools' })
].map((c) => ({ ...c, slow: true }))
