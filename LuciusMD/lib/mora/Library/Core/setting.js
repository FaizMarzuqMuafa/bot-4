// Lucius MD - zammsdev | jembatan modul Mora
// nilai bawaan layanan (tanpa API key) ada di ./bawaan.js
import bawaan from './bawaan.js'
const telusur = (p) => String(p || '').split('.').reduce((o, k) => o?.[k], bawaan)
// kode Mora memanggil 'layanan.xxx', sedangkan bawaan.js menyimpan 'xxx' tanpa awalan
const cari = (p) => telusur(p) ?? telusur(String(p || '').replace(/^layanan\./, ''))
export function S(p, fallback) {
  const v = cari(p)
  return v === undefined ? fallback : v
}
S.str = (p, d = '') => String(S(p, d) ?? d)
S.url = (p, d = '') => S.str(p, d).replace(/\/+$/, '')
S.num = (p, d = 0) => { const n = Number(S(p, d)); return Number.isFinite(n) ? n : d }
S.bool = (p, d = false) => Boolean(S(p, d))
S.list = (p, d = []) => { const v = S(p, d); return Array.isArray(v) ? v : d }
export const scrub = (t) => String(t ?? '')
export default S
