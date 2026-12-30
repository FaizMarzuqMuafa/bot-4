// Lucius MD - zammsdev | jembatan modul Mora
import fs from 'node:fs'
export const readSoal = (n) => JSON.parse(fs.readFileSync(new URL(`../../../../assets/gamedata/${n}.json`, import.meta.url)))
