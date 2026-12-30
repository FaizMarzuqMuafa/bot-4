// Lucius MD - zammsdev | jembatan modul Mora
// TAMPILAN LUCIUS untuk semua fitur pindahan Mora
import { q, card, ok, err, info, row } from '../../../modul/Menu/ui.js'
export { q, card, ok, err, info, row }
export const FOOTER = []
export const num = (n) => new Intl.NumberFormat('id-ID').format(n)
export const polos = (t) => String(t ?? '').replace(/^[ \t]*>[ \t]?/gm, '').trim()
export const splitQuote = (t) => [String(t)]
