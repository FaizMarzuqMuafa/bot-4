// Lucius MD - zammsdev | jembatan modul Mora
import { userPart, numberOf } from '../Core/identity.js'
export const uKey = (ids) => numberOf(ids) || `lid:${userPart(ids.find(Boolean) || '0')}`
