// Paket npm menu fake: dimuat dari node_modules. Kalau belum ada, dipasang otomatis sekali.
import path from 'path'
import { createRequire } from 'module'
import { execFile } from 'child_process'
import { PATHS } from '../../inti/paths.js'

export const require = createRequire(path.join(PATHS.root, 'package.json'))
const antrean = new Map()
let giliran = Promise.resolve() // npm tidak boleh jalan dobel di folder yang sama

function muat(nama) {
  try { return require(nama) } catch (e) { console.log(`[FAKE] ${nama} gagal dimuat:`, String(e?.message || e).split('\n')[0]); return null }
}

function pasang(nama) {
  const args = ['install', `${nama}@latest`, '--no-audit', '--no-fund', '--legacy-peer-deps', '--cache', path.join(PATHS.deps, 'npm')]
  return new Promise((selesai) => {
    execFile('npm', args, { cwd: PATHS.root, timeout: 240_000, maxBuffer: 8 * 1024 * 1024, shell: process.platform === 'win32' }, (e, _o, err) => {
      if (e) console.log(`[FAKE] npm install ${nama} gagal:`, String(err || e.message).slice(0, 300))
      selesai(muat(nama))
    })
  })
}

export async function paket(ctx, nama) {
  const ada = muat(nama)
  if (ada) return ada
  if (!antrean.has(nama)) {
    await ctx.sock.sendMessage(ctx.from, { text: `⏳ Paket ${nama} belum ada, dipasang otomatis dulu (sekali saja, ±1 menit)...` }, { quoted: ctx.quoted })
    const janji = giliran.then(() => pasang(nama)).finally(() => antrean.delete(nama))
    giliran = janji.catch(() => {})
    antrean.set(nama, janji)
  }
  return antrean.get(nama)
}
