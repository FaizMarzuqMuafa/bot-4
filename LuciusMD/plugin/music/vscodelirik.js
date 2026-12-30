// Lucius MD - .vscodelirik : video lirik gaya VS Code (dari Mora MD)
import vscodelirik from '../../lib/modul/plugins/Musik/vscodelirik.js'
import { fromMora } from '../../lib/fitur/mora.js'

export default fromMora(vscodelirik, { category: 'music', needProgress: true })
