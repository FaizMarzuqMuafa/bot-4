// Lucius MD - zammsdev | Menu komik: fitur pindahan Mora MD (tampilan Lucius)
import { portMora } from '../../lib/fitur/moraport.js'

export default [
  ...await portMora('Komik/komik.js', ['komik'], { category: 'komik' }),
  ...await portMora('Komik/komikaz.js', ['komikaz'], { category: 'komik' }),
  ...await portMora('Komik/komikbaca.js', ['komikbaca'], { category: 'komik' }),
  ...await portMora('Komik/komikch.js', ['komikch'], { category: 'komik' }),
  ...await portMora('Komik/komikchapter.js', ['komikchapter'], { category: 'komik' }),
  ...await portMora('Komik/komikchhal.js', ['komikchhal'], { category: 'komik' }),
  ...await portMora('Komik/komikgambar.js', ['komikgambar'], { category: 'komik' }),
  ...await portMora('Komik/komikgenre.js', ['komikgenre', 'komikgenrehal'], { category: 'komik' }),
  ...await portMora('Komik/komikhal.js', ['komikhal'], { category: 'komik' }),
  ...await portMora('Komik/komikinfo.js', ['komikinfo'], { category: 'komik' }),
  ...await portMora('Komik/komikmanga.js', ['komikmanga'], { category: 'komik' }),
  ...await portMora('Komik/komikmanhua.js', ['komikmanhua'], { category: 'komik' }),
  ...await portMora('Komik/komikmanhwa.js', ['komikmanhwa'], { category: 'komik' }),
  ...await portMora('Komik/komikongoing.js', ['komikongoing'], { category: 'komik' }),
  ...await portMora('Komik/komikpdf.js', ['komikpdf'], { category: 'komik' }),
  ...await portMora('Komik/komikpilih.js', ['komikpilih'], { category: 'komik' }),
  ...await portMora('Komik/komikpopuler.js', ['komikpopuler'], { category: 'komik' }),
  ...await portMora('Komik/komikproject.js', ['komikproject'], { category: 'komik' }),
  ...await portMora('Komik/komikrandom.js', ['komikrandom'], { category: 'komik' }),
  ...await portMora('Komik/komikrating.js', ['komikrating'], { category: 'komik' }),
  ...await portMora('Komik/komiktamat.js', ['komiktamat'], { category: 'komik' }),
  ...await portMora('Komik/komikterbaru.js', ['komikterbaru'], { category: 'komik' }),
  ...await portMora('Komik/komikunggulan.js', ['komikunggulan'], { category: 'komik' }),
  ...await portMora('Komik/komikupdate.js', ['komikupdate'], { category: 'komik' })
]
