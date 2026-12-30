// .vidgap <link> : unduh video lewat vidgap.com (Chrome headless milik Mora, tanpa API key, tanpa Playwright).
// Alur VidGap memakai puppeteer.
import fs from 'fs';
import path from 'path';
import os from 'os';
import { safe, FriendlyError, sleep } from '../../Library/Core/Jaringan/netutil.js';
import { safeFetch, assertPublicUrl } from '../../Library/Core/Jaringan/safefetch.js';
import { card, q } from '../../Library/Menu/ui.js';
import { mainPrefix } from '../../Library/Core/settings.js';
import { ROOT } from '../../Library/Core/paths.js';

let busy = false;

async function grab(link) {
  if (os.arch() !== 'x64') throw new FriendlyError('.vidgap butuh server x64 (Chrome). Pakai .tiktok sebagai gantinya.');
  const tmp = path.join(ROOT, 'cache', 'chrome'); fs.mkdirSync(tmp, { recursive: true });
  process.env.AWS_LAMBDA_JS_RUNTIME ||= 'nodejs22.x';
  const lama = process.env.TMPDIR; process.env.TMPDIR = tmp;
  let browser;
  try {
    const chromium = (await import('@sparticuz/chromium')).default;
    const puppeteer = (await import('puppeteer-core')).default;
    browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: 'shell', timeout: 90_000 });
    const page = await browser.newPage();
    const cdp = await browser.target().createCDPSession();
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'deny', eventsEnabled: true });
    let found = '';
    cdp.on('Browser.downloadWillBegin', (e) => { found = e.url; });
    await page.goto('https://vidgap.com', { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await sleep(2000);
    const input = await page.waitForSelector('input[type="url"], input[type="text"], input', { timeout: 15_000 });
    await input.type(link);
    await page.keyboard.press('Enter');
    const btn = await page.waitForSelector('::-p-xpath(//button[contains(., "Download Video")])', { visible: true, timeout: 30_000 });
    const title = await page.evaluate(() => document.querySelector('h1, h2, h3, [class*="title"]')?.textContent?.trim() || '');
    await btn.click();
    for (let i = 0; i < 40 && !found; i++) await sleep(500);
    if (!/^https?:/.test(found)) throw new Error('link unduhan tidak muncul');
    return { url: found, title };
  } finally {
    await browser?.close().catch(() => {});
    if (lama === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = lama;
  }
}

export default {
  sec: 'TikTok', slow: true, cooldown: 20, name: 'vidgap', desc: 'Unduh video lewat VidGap', usage: '<link>',
  run: safe(async (ctx) => {
    const raw = `${ctx.text || ''} ${ctx.quoted?.text || ''}`.match(/https?:\/\/\S+/)?.[0];
    if (!raw) return ctx.reply(card('VIDGAP', [`◇ ${mainPrefix()}vidgap https://vt.tiktok.com/xxxx/`]));
    await assertPublicUrl(raw);
    if (busy) throw new FriendlyError('VidGap sedang dipakai, coba lagi sebentar.');
    busy = true;
    try {
      let r;
      try { r = await grab(raw); } catch (e) { if (e instanceof FriendlyError) throw e; throw new FriendlyError(`VidGap gagal: ${String(e.message || e).slice(0, 150)}\n> Coba .tiktok sebagai gantinya.`); }
      const f = await safeFetch(r.url, { timeout: 120_000, maxBytes: 90 * 1024 * 1024 });
      if (f.buffer.toString('latin1', 4, 8) !== 'ftyp') return ctx.reply(q(['✧ Hasilnya bukan MP4, ini link langsungnya:', r.url]));
      return ctx.send({ video: f.buffer, mimetype: 'video/mp4', caption: q([`✦ ${r.title || 'VidGap'}`]) }, { quoted: ctx.m });
    } finally { busy = false; }
  }),
};
