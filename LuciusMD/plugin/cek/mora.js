// Lucius MD - zammsdev | Menu cek: fitur pindahan Mora MD (tampilan Lucius)
import { portMora } from '../../lib/fitur/moraport.js'

export default [
  ...await portMora('Cek/kodewilayah.js', ['cekkodewilayah'], { category: 'cek' }),
  ...await portMora('Cek/operator.js', ['cekoperator'], { category: 'cek' }),
  ...await portMora('Cek/plat.js', ['cekplat'], { category: 'cek' }),
  ...await portMora('Primbon/primbon.js', ['pasaran'], { category: 'cek' })
]
