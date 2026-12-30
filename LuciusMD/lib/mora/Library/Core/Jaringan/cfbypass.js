// Mora/Library/Core/Jaringan/cfbypass.js (v3: Stealth + Interactive Actions + Queue + CAPTCHA Detection + Media Capture + Embedded JSON + networkidle fallback)
import { findChrome } from '../chrome-setup.js';

const UA_DEFAULT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const TTL_MS = 25 * 60 * 1000;
const IDLE_CLOSE_MS = 45 * 1000;
const MAX_CONCURRENT = 1; // Aman untuk Pterodactyl RAM terbatas

const MEDIA_EXT_RE = /\.(mp4|m3u8|webm|mp3|m4a|ogg|wav|pdf|zip|rar|7z|apk)(\?|#|$)/i;
const cfCache = new Map();
let browserInstance = null;
let idleTimer = null;

// Sistem antrean sederhana agar Chromium tidak crash kehabisan RAM
let running = 0;
const queue = [];
const acquire = () => new Promise((resolve) => {
  if (running < MAX_CONCURRENT) { running++; resolve(); }
  else queue.push(resolve);
});
const release = () => {
  running--;
  if (queue.length > 0) { running++; queue.shift()(); }
};

export function isCloudflareChallenge(status, text = '', headers = {}) {
  const head = String(text).slice(0, 5000);
  const server = String(headers?.server || headers?.Server || '').toLowerCase();
  if ([403, 429, 503].includes(status)) {
    if (/just a moment|cf-chl|_cf_chl|challenge-platform|attention required|checking your browser/i.test(head)) return true;
    if (server.includes('cloudflare') && /enable javascript|ray id/i.test(head)) return true;
  }
  return false;
}

/** Deteksi apakah halaman mengandung reCAPTCHA / hCaptcha / Turnstile yang butuh verifikasi manual */
export function detectCaptcha(html = '') {
  const s = String(html);
  if (/google\.com\/recaptcha|g-recaptcha|recaptcha\/api\.js|data-sitekey/i.test(s) && /recaptcha/i.test(s)) {
    return { found: true, type: 'reCAPTCHA' };
  }
  if (/hcaptcha\.com|h-captcha/i.test(s)) {
    return { found: true, type: 'hCaptcha' };
  }
  if (/challenges\.cloudflare\.com\/turnstile|cf-turnstile/i.test(s)) {
    return { found: true, type: 'Cloudflare Turnstile' };
  }
  return { found: false, type: null };
}

export function statusAkhir(status, kenaChallenge, html) {
  const masihDitahan = /<title>[^<]*(just a moment|checking your browser|attention required)|_cf_chl_opt|cf-chl-bypass/i.test(String(html).slice(0, 5000));
  return kenaChallenge && !masihDitahan && [403, 429, 503].includes(status) ? 200 : status;
}

export function getCachedCf(url) {
  try {
    const host = new URL(url).host;
    const item = cfCache.get(host);
    if (item && Date.now() - item.at < TTL_MS) return item;
    if (item) cfCache.delete(host);
  } catch { /* ignore */ }
  return null;
}

export function clearCfCache(url) {
  try { cfCache.delete(new URL(url).host); } catch { cfCache.clear(); }
}

async function getBrowser() {
  clearTimeout(idleTimer);
  if (browserInstance && browserInstance.isConnected()) return browserInstance;

  const puppeteerExtra = (await import('puppeteer-extra')).default;
  const StealthPlugin = (await import('puppeteer-extra-plugin-stealth')).default;
  puppeteerExtra.use(StealthPlugin());

  let executablePath = findChrome();
  let extraArgs = [];
  if (!executablePath) {
    const chromium = (await import('@sparticuz/chromium')).default;
    executablePath = await chromium.executablePath();
    extraArgs = chromium.args;
  }
  console.log('[CFBYPASS] Launch browser, exec:', executablePath);

  browserInstance = await puppeteerExtra.launch({
    headless: extraArgs.length ? 'shell' : 'new',
    executablePath,
    args: [
      ...extraArgs,
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--no-zygote',
      '--disable-blink-features=AutomationControlled',
      '--window-size=1280,720',
      '--lang=id-ID,id',
    ],
  });
  return browserInstance;
}

function scheduleClose() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(async () => {
    if (browserInstance && running === 0) {
      try { await browserInstance.close(); } catch { /* ignore */ }
      browserInstance = null;
    }
  }, IDLE_CLOSE_MS);
}

/** Tunggu tantangan Cloudflare selesai */
async function waitForChallenge(page, maxMs = 25_000) {
  let kenaChallenge = false;
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    const title = await page.title().catch(() => '');
    const htmlHead = (await page.content().catch(() => '')).slice(0, 3000);
    if (!/just a moment|checking your browser|attention required/i.test(title) && !/_cf_chl_opt|cf-chl-bypass/i.test(htmlHead)) {
      break;
    }
    kenaChallenge = true;
    await new Promise((r) => setTimeout(r, 1500));
  }
  return kenaChallenge;
}

/** Jalankan aksi interaktif (ketik, klik, select, scroll, tunggu, eval) */
async function runActions(page, actions = []) {
  const results = [];
  for (const act of actions) {
    if (!act || !act.type) continue;
    const t = act.timeout || 15_000;
    try {
      switch (act.type) {
        case 'wait':
          if (act.selector) await page.waitForSelector(act.selector, { visible: act.visible ?? true, timeout: t });
          else await new Promise((r) => setTimeout(r, act.ms || 2000));
          break;
        case 'type':
          await page.waitForSelector(act.selector, { timeout: t });
          if (act.clear) {
            await page.click(act.selector, { clickCount: 3 });
            await page.keyboard.press('Backspace');
          }
          await page.type(act.selector, String(act.value ?? ''), { delay: act.delay || 35 });
          break;
        case 'click':
          await page.waitForSelector(act.selector, { timeout: t });
          await Promise.all([
            act.waitNav ? page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: t }).catch(() => {}) : Promise.resolve(),
            page.click(act.selector),
          ]);
          if (act.waitAfter) await new Promise((r) => setTimeout(r, act.waitAfter));
          break;
        case 'press':
          await Promise.all([
            act.waitNav ? page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: t }).catch(() => {}) : Promise.resolve(),
            page.keyboard.press(act.key || 'Enter'),
          ]);
          break;
        case 'select':
          await page.waitForSelector(act.selector, { timeout: t });
          await page.select(act.selector, String(act.value ?? ''));
          break;
        case 'scroll': {
          const times = act.times || 3;
          for (let i = 0; i < times; i++) {
            await page.evaluate(() => window.scrollBy(0, window.innerHeight * 0.85));
            await new Promise((r) => setTimeout(r, act.delay || 1000));
          }
          break;
        }
        case 'eval': {
          const res = await page.evaluate(act.script);
          results.push({ type: 'eval', value: res });
          break;
        }
      }
    } catch (e) {
      results.push({ type: act.type, selector: act.selector, error: e?.message || String(e) });
      if (act.required) throw e;
    }
  }
  return results;
}

/** Ekstrak data JSON tersembunyi (__NEXT_DATA__, __NUXT__, JSON-LD) langsung dari konteks browser */
async function extractEmbeddedJson(page) {
  return page.evaluate(() => {
    const out = {};
    try {
      const nextEl = document.querySelector('#__NEXT_DATA__');
      if (nextEl && nextEl.textContent) out.nextData = JSON.parse(nextEl.textContent);
    } catch { /* ignore */ }
    try {
      if (window.__NUXT__ && typeof window.__NUXT__ === 'object') out.nuxtData = window.__NUXT__;
    } catch { /* ignore */ }
    try {
      const ld = [];
      for (const el of document.querySelectorAll('script[type="application/ld+json"]')) {
        try { ld.push(JSON.parse(el.textContent || '')); } catch { /* ignore */ }
      }
      if (ld.length) out.jsonLd = ld;
    } catch { /* ignore */ }
    return out;
  }).catch(() => ({}));
}

/** Resolve URL redirect (301/302) menggunakan HEAD tanpa mengunduh isi file */
export async function resolveRedirect(url, { timeout = 10_000, headers = {} } = {}) {
  try {
    const r = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      headers: { 'user-agent': UA_DEFAULT, ...headers },
      signal: AbortSignal.timeout(timeout),
    });
    return r.url || url;
  } catch {
    return url;
  }
}

/**
 * Buka URL dengan Cloudflare bypass + opsi aksi interaktif + deteksi CAPTCHA + capture media/API + fallback networkidle2.
 */
export async function runBrowserActions(url, {
  timeout = 45_000,
  waitSelector = '',
  waitIdleFallback = true,
  headers = {},
  actions = [],
  captureApi = null,
  captureMedia = true,
  extractJson = true,
  screenshot = false,
  blockMedia = false,
  cookies = '',
} = {}) {
  await acquire();
  const host = new URL(url).host;
  let page = null;
  const captured = [];
  const mediaUrls = new Set();

  try {
    const browser = await getBrowser();
    page = await browser.newPage();

    await page.setViewport({ width: 1280, height: 720 });
    const ua = headers['user-agent'] || UA_DEFAULT;
    await page.setUserAgent(ua);
    await page.setExtraHTTPHeaders({ 'accept-language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7', ...headers });

    const cookieHeader = cookies || getCachedCf(url)?.cookie || '';
    if (cookieHeader) {
      const parsed = cookieHeader.split(';').map((c) => {
        const [name, ...rest] = c.trim().split('=');
        return name ? { name, value: rest.join('='), domain: host, path: '/' } : null;
      }).filter(Boolean);
      if (parsed.length) await page.setCookie(...parsed).catch(() => {});
    }

    if (blockMedia && !screenshot) {
      await page.setRequestInterception(true);
      page.on('request', (req) => {
        const rType = req.resourceType();
        if (['image', 'font', 'media', 'stylesheet'].includes(rType)) {
          if (captureMedia && MEDIA_EXT_RE.test(req.url())) mediaUrls.add(req.url());
          req.abort();
        } else {
          req.continue();
        }
      });
    }

    let akhir = 0;
    const apiRe = captureApi ? (captureApi instanceof RegExp ? captureApi : new RegExp(captureApi, 'i')) : null;
    page.on('response', async (r) => {
      const rUrl = r.url();
      if (r.request().isNavigationRequest() && r.frame() === page.mainFrame()) akhir = r.status();
      if (captureMedia) {
        const ct = String(r.headers()['content-type'] || '').toLowerCase();
        if (MEDIA_EXT_RE.test(rUrl) || /^(video|audio)\/|mpegurl|application\/pdf/i.test(ct)) {
          mediaUrls.add(rUrl);
        }
      }
      if (apiRe && apiRe.test(rUrl)) {
        try {
          const ct = r.headers()['content-type'] || '';
          if (ct.includes('json') || ct.includes('text')) {
            const text = await r.text();
            captured.push({ url: rUrl, status: r.status(), mime: ct, text: text.slice(0, 500_000) });
          }
        } catch { /* body sudah di-discard */ }
      }
    });

    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout });
    const kenaChallenge = await waitForChallenge(page, 25_000);

    // Fallback networkidle2 untuk SPA jika teks awal masih minim
    if (waitIdleFallback) {
      const textLen = await page.evaluate(() => (document.body?.innerText || '').trim().length).catch(() => 0);
      if (textLen < 250) {
        await page.waitForNetworkIdle({ idleTime: 800, timeout: 7000 }).catch(() => {});
      }
    }

    const actionResults = actions.length ? await runActions(page, actions) : [];

    if (waitSelector) {
      await page.waitForSelector(waitSelector, { timeout: 8000 }).catch(() => {});
    }

    const pageCookies = await page.cookies(url);
    const cookieStr = pageCookies.map((c) => `${c.name}=${c.value}`).join('; ');
    const html = await page.content();
    const finalUrl = page.url();
    const status = statusAkhir(akhir || resp?.status() || 200, kenaChallenge, html);
    const captcha = detectCaptcha(html);
    const dataJson = extractJson ? await extractEmbeddedJson(page) : {};
    const imgBuffer = screenshot ? await page.screenshot({ fullPage: false, type: 'jpeg', quality: 80 }) : null;

    console.log(`[CFBYPASS] ${host} -> status=${status}, captcha=${captcha.type || 'none'}, captured=${captured.length}, media=${mediaUrls.size}`);

    if (cookieStr && !captcha.found) {
      cfCache.set(host, { cookie: cookieStr, ua, at: Date.now() });
    }

    return {
      status,
      url: finalUrl,
      mime: 'text/html; charset=utf-8',
      text: html,
      cookie: cookieStr,
      ua,
      captured,
      mediaUrls: [...mediaUrls],
      dataJson,
      actionResults,
      captcha,
      screenshot: imgBuffer,
    };
  } catch (e) {
    console.log('[CFBYPASS] ERROR:', e?.message || e);
    throw e;
  } finally {
    if (page) await page.close().catch(() => {});
    release();
    scheduleClose();
  }
}

/** Wrapper kompatibel dengan kode lama */
export async function fetchWithCfBypass(url, opts = {}) {
  return runBrowserActions(url, opts);
}
