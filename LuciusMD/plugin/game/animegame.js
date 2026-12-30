// Game anime dari Mora MD: .budgetanime (lelang karakter) & .buatanime (rakit karakter)
import { animeList, resolveAnime, charactersOf, underscored, defaultRounds, findCharacter, setCharacterPhoto } from '../../lib/game/anime/aduanime.js'
import { createRoom, cancelGame as batalLelang } from '../../lib/game/anime/budgetAnime.js'
import { createGame, cancelGame as batalBuat } from '../../lib/game/anime/buatAnime.js'
import { animeCtx } from '../../lib/game/anime/index.js'
import { mediaOf, downloadMedia } from '../../lib/inti/kit.js'
import { kartu, daftar } from '../../lib/pesan/tombol.js'

const grup = (name, desc, fn, aliases = []) => ({ name, aliases, desc, groupOnly: true, async run(ctx) { await fn(await animeCtx(ctx)) } })

export default [
  ...[2, 3, 4, 5, 6].map((n) => grup(n === 2 ? 'budgetanime' : `budgetanime${n}`, `Lelang karakter anime ${n} pemain (${defaultRounds(n)} ronde)`, (c) => createRoom(c, n))),
  grup('batalanime', 'Batalkan room lelang anime', batalLelang),
  grup('buatanime', 'Rakit karakter anime lalu adu (tag lawan / kosong = room)', createGame),
  grup('batalbuatanime', 'Batalkan game Buat Anime', batalBuat),
  {
    name: 'listaduanime', aliases: ['listanime'], desc: 'Daftar anime untuk Budget Anime & Buat Anime',
    async run(ctx) {
      const list = animeList()
      const rows = list.map((a) => ({ header: '', title: `${a.no}. ${a.name}`.slice(0, 24), description: `${a.count} karakter`, id: `cmd:listchar ${a.name}` }))
      await kartu(ctx, `♛ DAFTAR ANIME ♛\n${list.map((a) => `⛧ ${a.no}. ${a.name} (${a.count})`).join('\n')}`, [daftar('Pilih Anime', rows)])
    }
  },
  {
    name: 'listchar', desc: 'Daftar karakter per anime (Budget Anime & Buat Anime)',
    async run(ctx) {
      const a = resolveAnime(ctx.text)
      if (!ctx.text || !a.ok || !a.anime) return ctx.fail(`♛ Contoh: ${ctx.prefix}listchar Jujutsu Kaisen`)
      await ctx.reply(`♛ ${a.anime} ♛\n${charactersOf(a.anime).map((c, i) => `${i + 1}. ${underscored(c.name)}`).join('\n')}`)
    }
  },
  {
    name: 'gantippanime', desc: 'Ganti foto karakter: reply foto + nama', ownerOnly: true,
    async run(ctx) {
      const f = findCharacter(ctx.text)
      const foto = mediaOf(ctx.m, ['imageMessage'])
      if (!f.ok || !foto) return ctx.fail(`♛ Reply foto dengan ${ctx.prefix}gantippanime Nama_Karakter`)
      await setCharacterPhoto(f.char.id, await downloadMedia(ctx.sock, foto))
      await ctx.reply(`♛ Foto ${underscored(f.char.name)} diganti.`)
    }
  }
]
