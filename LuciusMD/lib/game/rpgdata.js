// Lucius MD - zammsdev | Data & rumus untuk menu RPG
import { profile, levelOf, rand } from '../inti/kit.js'

// ---- harga jual barang (Rp / buah) ----
export const ITEMS = {
  // hasil kegiatan
  ikan: 90, 'ikan besar': 300, 'sepatu butut': 5, kayu: 60, 'kayu jati': 220, batu: 70, besi: 180, emas: 450, berlian: 1500,
  daging: 140, kulit: 200, tanduk: 380, apel: 40, jamur: 60, 'harta karun': 1200, mutiara: 700, madu: 160,
  // hasil ladang & ternak
  padi: 45, jagung: 50, tomat: 35, wortel: 30, semangka: 200, 'biji kopi': 180, telur: 25, susu: 200, wol: 150
}
// makanan & ramuan: bisa dijual lewat nama, tapi TIDAK ikut ".jual semua"
export const FOODS = {
  'ikan bakar': { heal: 30, harga: 250 }, 'sup daging': { heal: 40, harga: 300 }, 'jus apel': { heal: 15, harga: 110 },
  'nasi goreng': { heal: 35, harga: 220 }, roti: { heal: 25, harga: 160 }, 'kopi susu': { heal: 20, harga: 300 },
  omelet: { heal: 28, harga: 140 }, salad: { heal: 18, harga: 100 }
}
export const SELL_PRICE = { ...ITEMS, ...Object.fromEntries(Object.entries(FOODS).map(([k, v]) => [k, v.harga])) }

// ---- toko ----
export const SHOP = {
  pancing: { harga: 1500, desc: 'mancing lebih hasil (×1.5)' },
  kapak: { harga: 2000, desc: 'menebang lebih hasil (×1.5)' },
  beliung: { harga: 3500, desc: 'menambang lebih hasil (×1.5)' },
  pedang: { harga: 5000, desc: 'senjata dasar (+5 serangan)' },
  zirah: { harga: 6000, desc: 'pelindung dasar (+4 pertahanan)' },
  ramuan: { harga: 400, desc: 'pulihkan 50 HP', consum: true },
  umpan: { harga: 100, desc: 'umpan (cadangan)', consum: true }
}

// ---- perlengkapan ----
export const WEAPONS = [['pedangberlian', 40], ['pedangbaja', 22], ['pedangbesi', 12], ['pedang', 5]]
export const ARMORS = [['zirahberlian', 30], ['zirahbesi', 16], ['zirahkulit', 8], ['zirah', 4]]
// alat kerja: kegiatan -> daftar alat dari yang terbaik (pengali hasil)
export const TOOLS = {
  pancing: [['pancingemas', 2], ['pancing', 1.5]],
  kapak: [['kapakbesi', 2], ['kapak', 1.5]],
  beliung: [['beliungbesi', 2], ['beliung', 1.5]],
  pedang: [['pedangberlian', 2.2], ['pedangbaja', 2], ['pedangbesi', 1.8], ['pedang', 1.5]]
}
// resep tempa: hasil -> bahan
export const FORGE = {
  pedangbesi: { besi: 5, kayu: 3 }, pedangbaja: { besi: 10, emas: 2, batu: 5 }, pedangberlian: { berlian: 3, emas: 5, besi: 10 },
  zirahkulit: { kulit: 6, daging: 2 }, zirahbesi: { besi: 12, kulit: 4 }, zirahberlian: { berlian: 3, besi: 15, kulit: 6 },
  kapakbesi: { besi: 6, kayu: 4 }, beliungbesi: { besi: 8, kayu: 4, batu: 4 }, pancingemas: { emas: 3, kayu: 2, besi: 2 }
}
export const COOK = {
  'ikan bakar': { ikan: 2, kayu: 1 }, 'sup daging': { daging: 1, wortel: 1 }, 'jus apel': { apel: 2 }, 'nasi goreng': { padi: 2, telur: 1 },
  roti: { padi: 1, susu: 1 }, 'kopi susu': { 'biji kopi': 1, susu: 1 }, omelet: { telur: 2, tomat: 1 }, salad: { tomat: 1, wortel: 1 }
}
export const POTIONS = { ramuan: { jamur: 2, apel: 1 }, ramuanbesar: { jamur: 4, madu: 1, apel: 2 } }

// ---- kelas ----
export const CLASSES = {
  petarung: { desc: 'serangan +15%, pertahanan +10%', atk: 1.15, def: 1.1, hp: 1, gold: 1 },
  penyihir: { desc: 'serangan +30%, HP -10%', atk: 1.3, def: 1, hp: 0.9, gold: 1 },
  pemanah: { desc: 'serangan +20%, peluang drop +', atk: 1.2, def: 1, hp: 1, gold: 1.05 },
  pencuri: { desc: 'upah kegiatan +20%', atk: 1, def: 1, hp: 1, gold: 1.2 },
  penyembuh: { desc: 'HP +25%, pertahanan +15%', atk: 1, def: 1.15, hp: 1.25, gold: 1 }
}

// ---- hewan peliharaan ----
export const PETS = { kucing: { harga: 1500, atk: 2, emoji: '🐱' }, anjing: { harga: 3000, atk: 4, emoji: '🐶' }, rubah: { harga: 6000, atk: 6, emoji: '🦊' }, 'burung hantu': { harga: 10000, atk: 8, emoji: '🦉' }, 'naga mini': { harga: 50000, atk: 16, emoji: '🐲' } }

// ---- ladang & ternak ----
export const CROPS = { padi: { menit: 30, bibit: 100, item: 'padi', qty: [3, 5] }, jagung: { menit: 20, bibit: 80, item: 'jagung', qty: [2, 4] }, tomat: { menit: 15, bibit: 60, item: 'tomat', qty: [2, 4] }, wortel: { menit: 10, bibit: 40, item: 'wortel', qty: [2, 3] }, semangka: { menit: 60, bibit: 250, item: 'semangka', qty: [1, 2] }, kopi: { menit: 90, bibit: 300, item: 'biji kopi', qty: [2, 3] } }
export const ANIMALS = { ayam: { harga: 800, jam: 1, item: 'telur' }, kambing: { harga: 3000, jam: 4, item: 'wol' }, sapi: { harga: 5000, jam: 3, item: 'susu' } }

// ---- zona penjelajahan ----
export const ZONES = {
  hutan: { lv: 0, cd: 600, mon: [['Slime', 30, 6, [80, 160], null], ['Serigala', 45, 9, [100, 200], 'kulit'], ['Goblin', 60, 12, [140, 260], 'daging']] },
  goa: { lv: 2, cd: 900, mon: [['Kelelawar Raksasa', 70, 14, [200, 350], 'batu'], ['Laba-laba Gua', 90, 18, [260, 420], 'besi'], ['Troll Gua', 140, 24, [400, 650], 'emas']] },
  gunung: { lv: 5, cd: 1200, mon: [['Elang Petir', 120, 26, [450, 700], 'kulit'], ['Golem Batu', 200, 32, [600, 950], 'besi'], ['Naga Muda', 320, 45, [900, 1500], 'tanduk']] },
  rawa: { lv: 8, cd: 1500, mon: [['Buaya Rawa', 160, 28, [500, 800], 'kulit'], ['Penyihir Rawa', 220, 36, [700, 1100], 'jamur'], ['Hydra', 280, 40, [900, 1400], 'mutiara']] },
  kastil: { lv: 12, cd: 1800, mon: [['Ksatria Hantu', 300, 48, [1000, 1600], 'besi'], ['Vampir', 420, 60, [1400, 2200], 'emas'], ['Raja Lich', 600, 80, [2200, 3500], 'berlian']] }
}

// ---- helper data pengguna ----
export const inv = (u) => (u.tas ||= {})
export const add = (u, k, n = 1) => { inv(u)[k] = (inv(u)[k] || 0) + n }
export const has = (u, k, n = 1) => (inv(u)[k] || 0) >= n
export const take = (u, k, n = 1) => { inv(u)[k] = (inv(u)[k] || 0) - n; if (inv(u)[k] <= 0) delete inv(u)[k] }
export const lvl = (u) => levelOf(u.xp)
export const best = (u, list) => list.find(([n]) => has(u, n)) || [null, 0]
export function toolMult(u, name) { const t = TOOLS[name]?.find(([n]) => has(u, n)); return t ? t[1] : 1 }
export const skillLv = (u, k) => Math.floor(Math.sqrt((u.skill?.[k] || 0) / 4))
export const rebirth = (u) => u.rebirth || 0

export function pet(u) {
  if (!u.pet) return null
  const lv = Math.floor(Math.sqrt((u.pet.xp || 0) / 10))
  return { ...u.pet, lv, atk: (PETS[u.pet.jenis]?.atk || 0) + lv }
}
export function stats(u) {
  const c = CLASSES[u.kelas] || { atk: 1, def: 1, hp: 1, gold: 1 }, L = lvl(u), rb = 1 + 0.05 * rebirth(u)
  const atk = Math.round((5 + L * 2 + best(u, WEAPONS)[1] + (pet(u)?.atk || 0)) * c.atk * rb)
  const def = Math.round((2 + L + best(u, ARMORS)[1]) * c.def * rb)
  const maxhp = Math.round((100 + L * 10) * c.hp)
  return { atk, def, maxhp, gold: c.gold * (1 + 0.1 * rebirth(u)), power: atk * 2 + def * 3 + Math.round(maxhp / 5), lv: L }
}
export function hp(u) { const m = stats(u).maxhp; u.hp = Math.min(u.hp ?? m, m); return u.hp }

/** Simulasi bertarung. mon = [nama, hp, atk]. Kembalikan { win, hpLeft, rounds } */
export function fight(u, mon, extraAtk = 0) {
  const s = stats(u)
  let ph = hp(u), mh = mon[1], rounds = 0
  while (ph > 0 && mh > 0 && rounds < 14) {
    mh -= Math.round((s.atk + extraAtk) * rand(80, 120) / 100)
    if (mh <= 0) break
    ph -= Math.max(1, Math.round((mon[2] - s.def * 0.5) * rand(80, 120) / 100))
    rounds++
  }
  return { win: mh <= 0, hpLeft: Math.max(1, ph), rounds: rounds + 1 }
}
export const gem = (n, idr) => `Rp${idr(n)}`
export { profile }
