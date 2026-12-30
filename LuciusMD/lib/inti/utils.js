// Ambil angka doang dari JID / nomor: "62812xxx:1@s.whatsapp.net" -> "62812xxx"
export const digits = (v) => String(v || '').split('@')[0].split(':')[0].replace(/\D/g, '')

export const kapital = (t) => String(t || '').charAt(0).toUpperCase() + String(t || '').slice(1)

export function runtime(seconds) {
  seconds = Math.floor(seconds)
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  return [d && `${d} hari`, h && `${h} jam`, m && `${m} mnt`, `${s} dtk`].filter(Boolean).join(' ')
}

export const waktuWIB = () =>
  new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false })
    .format(new Date())
    .replace(':', '.') + ' WIB'
