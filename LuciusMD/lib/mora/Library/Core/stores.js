// Lucius MD - zammsdev | jembatan modul Mora
import { db } from '../../../inti/database.js'
import lucius from '../../../modul/Core/config.js'
import { digits } from '../../../inti/utils.js'
export const owners = () => [...(lucius.owner || []), ...(db.settings.owners || [])].map(digits).filter(Boolean)
export const mainOwnerNumbers = () => (lucius.owner || []).map(digits).filter(Boolean)
export const expandIds = (ids = []) => [...new Set([ids].flat().filter(Boolean))]
export const isOwnerIds = (ids = []) => [ids].flat().some((i) => owners().includes(digits(i)))
export const banOf = (ids = []) => ([ids].flat().some((i) => (db.settings.banned || []).map(digits).includes(digits(i))) ? { reason: '' } : null)
export const knownName = () => ''
