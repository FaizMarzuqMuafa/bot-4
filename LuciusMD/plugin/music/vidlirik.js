// Lucius MD - .vidlirik : video lirik (dari Mora MD)
import vidlirik from '../../lib/modul/plugins/Musik/vidlirik.js'
import { fromMora } from '../../lib/fitur/mora.js'

export default fromMora(vidlirik, { category: 'music', needProgress: true })
