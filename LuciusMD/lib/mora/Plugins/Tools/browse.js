// Mora/Plugins/Tools/browse.js — Plugin uji cepat browser interaktif, bypass CF, deteksi CAPTCHA, media & JSON tersembunyi
import * as cheerio from 'cheerio';
import { runBrowserActions } from '../../Library/Core/Jaringan/cfbypass.js';
import { extractRichLinks } from '../../Library/AI/scrape-extract.js';

export default {
  name: 'browse',
  desc: 'Buka web pakai Chromium Stealth (support bypass CF, deteksi CAPTCHA, media/embed, JSON SPA, screenshot)',
  usage: '<url> [| ss]',
  card: false,
  slow: true,
  cooldown: 5,
  async run(ctx) {
    const raw = (ctx.text || '').trim();
    if (!raw) return ctx.reply('Contoh: .browse https://contoh.com | ss');
    const [urlPart, optPart = ''] = raw.split('|').map((s) => s.trim());
    if (!/^https?:\/\//i.test(urlPart)) return ctx.reply('URL harus diawali http:// atau https://');

    const wantSs = /\bss|screenshot|img\b/i.test(optPart);
    await ctx.reply('Membuka halaman dengan stealth browser v3...');
    try {
      const res = await runBrowserActions(urlPart, {
        screenshot: wantSs,
        blockMedia: !wantSs,
        captureMedia: true,
        extractJson: true,
        waitIdleFallback: true,
        timeout: 45_000,
      });
      const $ = cheerio.load(res.text);
      const title = $('title').first().text().trim() || '(tanpa judul)';
      const snippet = $('body').text().replace(/\s+/g, ' ').trim().slice(0, 450);
      const rich = extractRichLinks(res.text, res.url);
      const captchaNote = res.captcha?.found
        ? `\n*Peringatan:* Terdeteksi *${res.captcha.type}* (memerlukan verifikasi manual).`
        : '';
      const infoExtra = [
        res.mediaUrls?.length ? `Media terdeteksi: ${res.mediaUrls.length} URL` : '',
        rich.embeds.length ? `Embed/Iframe: ${rich.embeds.length}` : '',
        Object.keys(res.dataJson || {}).length ? `JSON tertanam: ${Object.keys(res.dataJson).join(', ')}` : '',
      ].filter(Boolean).join('\n');

      const caption = `URL: ${res.url}\nStatus: ${res.status}\nJudul: ${title}${captchaNote}${infoExtra ? `\n${infoExtra}` : ''}\n\n${snippet}...`;

      if (wantSs && res.screenshot) {
        await ctx.sock.sendMessage(ctx.jid, { image: res.screenshot, caption }, { quoted: ctx.m });
      } else {
        await ctx.reply(caption);
      }
    } catch (e) {
      await ctx.reply(`Gagal: ${e?.message || e}`);
    }
  },
};
