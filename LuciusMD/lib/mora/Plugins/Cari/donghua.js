// .donghuasearch <judul> : info donghua dari AniList + tautan tonton RESMI (API publik, tanpa key).
import { card, row } from '../../Library/Menu/ui.js';
import { safe, FriendlyError } from '../../Library/Core/Jaringan/netutil.js';

const QUERY = 'query($s:String){Page(perPage:5){media(search:$s,type:ANIME,countryOfOrigin:CN,isAdult:false){title{romaji english native}status episodes averageScore seasonYear siteUrl externalLinks{site url type}}}}';

export default {
  name: 'donghuasearch', alias: ['donghuacari', 'dhsearch'], sec: 'Cari', slow: true, cooldown: 5,
  desc: 'Cari donghua + tautan tonton resmi', usage: '<judul>',
  run: safe(async (ctx) => {
    const s = String(ctx.text || '').trim().slice(0, 80);
    if (!s) return ctx.reply(card('DONGHUA', ['Contoh: .donghuasearch soul land']));
    const res = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ query: QUERY, variables: { s } }), signal: AbortSignal.timeout(20_000) });
    const list = res.ok ? (await res.json()).data?.Page?.media : null;
    if (!list) throw new FriendlyError('AniList sedang tidak bisa dihubungi.');
    if (!list.length) throw new FriendlyError('Donghua tidak ditemukan. Coba judul Inggris / pinyin.');
    const lines = [];
    list.forEach((m, i) => {
      lines.push(`${i + 1}. ${m.title.english || m.title.romaji}`, row('Status', m.status), row('Episode', m.episodes || '?'), row('Skor', m.averageScore || '-'));
      const watch = m.externalLinks.filter((l) => l.type === 'STREAMING').slice(0, 3);
      for (const l of watch) lines.push(`▶ ${l.site}: ${l.url}`);
      if (!watch.length) lines.push(`ℹ ${m.siteUrl}`);
      lines.push('');
    });
    return ctx.reply(card('DONGHUA', lines));
  }),
};
