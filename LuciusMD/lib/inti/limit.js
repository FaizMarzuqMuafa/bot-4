// Limit harian: free 50, premium 300, owner tanpa batas. Reset otomatis tiap 00.00 WIB.
export const BATAS = { free: 50, premium: 300 }
const hariIni = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
// kategori yang tidak memotong limit (menu, info, pengaturan owner, admin grup)
const BEBAS_KATEGORI = new Set(['umum', 'owner', 'group'])
const BEBAS_NAMA = new Set(['limit', 'daftar', 'me', 'setprofil'])
export const bebasLimit = (cmd) => BEBAS_KATEGORI.has(cmd.category) || BEBAS_NAMA.has(cmd.name)

function catatan(user) {
  if (user.limit?.tanggal !== hariIni()) user.limit = { tanggal: hariIni(), pakai: 0 }
  return user.limit
}
export function cekLimit(user, isOwner, isPremium) {
  if (isOwner) return { batas: Infinity, pakai: 0, sisa: Infinity, teks: '∞ (Unlimited)' }
  const batas = isPremium ? BATAS.premium : BATAS.free
  const pakai = catatan(user).pakai
  const sisa = Math.max(0, batas - pakai)
  return { batas, pakai, sisa, teks: `${sisa}/${batas}` }
}
export const pakaiLimit = (user) => { catatan(user).pakai++ }
export const kembalikanLimit = (user) => { const c = catatan(user); if (c.pakai > 0) c.pakai-- }
