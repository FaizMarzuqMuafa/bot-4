// Mora/Plugins/Musik/chord.js — .chord <judul> : cari di ChordTela lalu langsung kirim chord lagu yang paling cocok.
import * as cheerio from 'cheerio';
import { safeFetch } from '../../Library/Core/Jaringan/safefetch.js';
import { isCloudflareChallenge, fetchWithCfBypass } from '../../Library/Core/Jaringan/cfbypass.js';
import { err, info } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { cariLink, bacaChord, pecah } from '../../Library/Musik/chordparse.js';

const TARGET = 'https://www.chordtela.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function buka(url, waitSelector = '') {
  try {
    const r = await safeFetch(url, { timeout: 15_000, maxBytes: 5 * 1024 * 1024, headers: { 'user-agent': UA, 'accept-language': 'id,en;q=0.8' } });
    const text = r.buffer.toString('utf8');
    // halaman CSE butuh JavaScript, jadi tetap lewat browser
    if (!waitSelector && !isCloudflareChallenge(r.status, text, r.headers)) return { status: r.status, text };
  } catch (e) { console.log('[CHORD] fetch', e?.message || e); }
  return fetchWithCfBypass(url, { waitSelector });
}

/** Tiga jalur pencarian, berhenti di yang pertama ada hasil. */
async function cari(q) {
  const jalur = [
    [`https://html.duckduckgo.com/html/?q=${encodeURIComponent(`site:chordtela.com ${q}`)}`],
    [`https://www.bing.com/search?q=${encodeURIComponent(`site:chordtela.com ${q}`)}`],
    [`${TARGET}/search?q=${encodeURIComponent(q)}`, '.gsc-webResult, a.gs-title'],
  ];
  for (const [url, tunggu] of jalur) {
    try {
      const r = await buka(url, tunggu);
      if (r.status >= 400) continue;
      const hasil = cariLink(cheerio.load(r.text), q);
      if (hasil.length) return hasil;
    } catch (e) { console.log('[CHORD] cari', e?.message || e); }
  }
  return [];
}

export default {
  name: 'chord',
  desc: 'Cari chord gitar lagu',
  usage: '<judul lagu>',
  card: false,
  slow: true,
  cooldown: 5,
  async run(ctx) {
    const q = String(ctx.text || ctx.quoted?.text || '').trim().slice(0, 100);
    if (!q) return ctx.reply(info(`Ketik judul lagunya.\n> Contoh: ${mainPrefix()}chord <judul lagu>`));
    ctx.react?.('🕐');
    try {
      for (const h of (await cari(q)).slice(0, 4)) {
        let lagu = null;
        try {
          const r = await buka(h.link);
          if (r.status < 400) lagu = bacaChord(cheerio.load(r.text));
        } catch (e) { console.log('[CHORD] buka', e?.message || e); }
        if (!lagu) continue;   // halaman kosong / bukan chord -> coba hasil berikutnya
        const bagian = pecah(lagu.chord);
        for (const [i, t] of bagian.entries()) {
          const atas = i ? '' : `*${lagu.judul || h.nama}*\nKunci: ${lagu.kunci.join(' ')}\n\n`;
          const bawah = i === bagian.length - 1 ? `\n${h.link}` : '';
          await ctx.reply(`${atas}\`\`\`\n${t}\n\`\`\`${bawah}`);
        }
        return ctx.react?.('✅');
      }
      ctx.react?.('❌');
      return ctx.reply(err(`Chord "${q}" tidak ketemu. Coba tambah nama penyanyinya.`));
    } catch (e) {
      console.log('[CHORD]', e?.stack || e);
      ctx.react?.('❌');
      return ctx.reply(err(`Gagal ambil chord: ${String(e?.message || e).slice(0, 150)}`));
    }
  },
};
