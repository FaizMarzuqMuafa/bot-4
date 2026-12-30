// Lucius MD - zammsdev | Downloader warisan Mora MD (tanpa Spotify): tt, aio, ig, fb, yt, x, threads, dll.
import { fromMora } from '../../lib/fitur/mora.js'
import { portMora } from '../../lib/fitur/moraport.js'
import tiktok from '../../lib/modul/plugins/Downloader/tiktok.js'
import aio from '../../lib/modul/plugins/Downloader/aio.js'
import unduh from '../../lib/modul/plugins/Downloader/unduh.js'

// alias tambahan supaya nama command lama Lucius tetap jalan
const EXTRA = { x: ['xdl', 'tw'], gitclone: ['ghdl', 'unduhrepo'] }


const tambahan = [
  ...await portMora('Downloader/vidgap.js', ['vidgap'], { category: 'downloader' })
]

export default [...[...tiktok, aio, ...unduh].map((c) => {
  if (c.name === 'cc') c = { ...c, alias: [] } // nama .capcut dipakai menu CapCut
  const cmd = fromMora({ ...c, alias: [...(c.alias || []), ...(EXTRA[c.name] || [])] }, { category: 'downloader' })
  if (c.owner) cmd.ownerOnly = true
  return cmd
}), ...tambahan]
