import S from '../Core/setting.js';
/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/AI/gptweb.js — scrape ChatGPT lewat situs WP-AI-chat + talkai (dari bot Mora lama). Tanpa API key; cadangan terakhir rantai AI.
// Scrape ChatGPT lewat situs "WP AI chat" (ZammsDev: wpaiScrape + talkai).
// Tanpa API key. Dipakai sebagai CADANGAN kalau API Theresav gagal. Situs publik sering berubah/mati,
// jadi tiap situs dicoba bergantian dan yang gagal di-skip sementara.

const UAS = [
  'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
];
const pickUA = () => UAS[Math.floor(Math.random() * UAS.length)];
const clientId = () => Array.from({ length: 10 }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 62)]).join('');

export const SITES = () => S('layanan.gptweb.situs', []).map((s) => ({ name: s.nama, url: s.url, postId: s.postId }));   // Setting/baseapi.js -> layanan.gptweb.situs

const NONCE_RE = [
  /id=["']wpaicg-chatbot-nonce["'][^>]*value=["']([^"']+)["']/i,
  /name=["']_wpnonce["'][^>]*value=["']([^"']+)["']/i,
  /value=["']([a-z0-9]{8,12})["'][^>]*name=["']_wpnonce["']/i,
  /["']wpaicg_nonce["']\s*:\s*["']([^"']+)["']/,
  /var\s+wpaicg_nonce\s*=\s*["']([^"']+)["']/,
  /["']nonce["']\s*:\s*["']([a-z0-9]{6,})["']/i,
  /data-nonce=["']([^"']+)["']/i,
];
export const findNonce = (html) => {
  for (const re of NONCE_RE) {
    const m = String(html).match(re);
    if (m?.[1] && m[1].length >= 6) return m[1];
  }
  return '';
};

/** Ambil teks jawaban dari berbagai bentuk respons */
export const isBlockedPage = (s) => typeof s === 'string' && (/^\s*<(!doctype|html)/i.test(s) || /just a moment|checking your browser|enable javascript and cookies|_cf_chl|cf-chl|cf_chl_opt|hc_js_gate|attention required/i.test(s));

export function extractResponse(data) {
  if (!data) return null;
  if (isBlockedPage(typeof data === 'string' ? data : JSON.stringify(data))) return null;
  let t = null;
  if (typeof data === 'string') t = data;
  else if (data.success === true && data.data) {
    t = typeof data.data === 'string' ? data.data : data.data.response || data.data.message || data.data.content || data.data.text || data.data.reply || data.data.answer;
  } else if (typeof data.data === 'string' && data.data.length > 5) t = data.data;
  else if (data.data && typeof data.data === 'object') t = data.data.response || data.data.message || data.data.content || data.data.text;
  t ||= data.response || (typeof data.message === 'string' && data.message.length > 10 ? data.message : null) || data.result || data.content || data.answer || data.text || data.reply;
  if (!t && data.choices?.[0]) t = data.choices[0].message?.content || data.choices[0].text;
  if (typeof t !== 'string') return null;
  t = t.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/<[^>]*>/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (isBlockedPage(t)) return null;
  return t.length > 5 ? t : null;
}

async function http(url, init = {}, timeout = 12_000) {
  const res = await fetch(url, { redirect: 'follow', ...init, signal: AbortSignal.timeout(timeout) });
  const text = await res.text();
  const sc = res.headers.getSetCookie?.() || [];
  return { ok: res.ok, status: res.status, text, cookies: sc.map((c) => c.split(';')[0]).join('; ') };
}
const parseJson = (s) => { try { return JSON.parse(s); } catch { return s; } };

/** Satu situs WP-AI-chat */
export async function wpai(site, message) {
  const ua = pickUA();
  let nonce = '';
  let cookies = '';
  for (const p of ['', '/chat/']) {
    try {
      const r = await http(site.url + p, { headers: { 'User-Agent': ua, Accept: 'text/html,*/*' } });
      cookies = [cookies, r.cookies].filter(Boolean).join('; ');
      nonce = findNonce(r.text);
      if (nonce) break;
    } catch {}
  }
  const actions = ['wpaicg_chat_shortcode_message', 'ai_chat'];
  let lastErr = '';
  for (const action of actions) {
    for (const postId of [site.postId, '2']) {
      const f = new URLSearchParams({ _wpnonce: nonce || String(Date.now()), post_id: postId, url: site.url, action, message, bot_id: '0', chatbot_identity: 'shortcode', wpaicg_chat_client_id: clientId() });
      try {
        const r = await http(`${site.url}/wp-admin/admin-ajax.php`, {
          method: 'POST',
          body: f.toString(),
          headers: { 'User-Agent': ua, 'Content-Type': 'application/x-www-form-urlencoded', Origin: site.url, Referer: site.url + '/', 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json, text/javascript, */*; q=0.01', ...(cookies ? { Cookie: cookies } : {}) },
        }, 20_000);
        const ans = extractResponse(parseJson(r.text));
        if (ans) return ans;
        lastErr = `HTTP ${r.status}`;
      } catch (e) { lastErr = e.message; }
    }
  }
  throw new Error(lastErr || 'tidak ada respons');
}

/** TalkAI (JSON) */
export async function talkai(message) {
  const ua = pickUA();
  const tries = [
    [`${S.url('layanan.gptweb.talkai')}/chat/send/`, JSON.stringify({ type: 'chat', messagesHistory: [{ id: clientId(), from: 'you', content: message }], temperature: 0.7 })],
    [`${S.url('layanan.gptweb.talkai')}/chat/send/`, JSON.stringify({ message, model: 'gpt-4o-mini', stream: false })],
  ];
  let last = '';
  for (const [url, body] of tries) {
    try {
      const r = await http(url, { method: 'POST', body, headers: { 'User-Agent': ua, 'Content-Type': 'application/json', Accept: 'application/json, text/plain, */*', Origin: S.url('layanan.gptweb.talkai'), Referer: `${S.url('layanan.gptweb.talkai')}/chat/` } }, 20_000);
      const j = parseJson(r.text);
      const ans = extractResponse(j) || (typeof r.text === 'string' && !/^\s*[<{]/.test(r.text) ? extractResponse(r.text.replace(/^data:\s*/gm, '')) : null);
      if (ans) return ans;
      last = `HTTP ${r.status}`;
    } catch (e) { last = e.message; }
  }
  throw new Error(last || 'tidak ada respons');
}

const cooldown = new Map(); // nama situs -> waktu boleh dicoba lagi
const COOL_MS = 10 * 60_000;

/** Coba beberapa situs bergantian (maks `limit`), kembalikan {text, source} */
export async function scrapeChat(message, { limit = 4, budgetMs = 45_000 } = {}) {
  if (!message) throw new Error('Pesan kosong');
  const now = Date.now();
  const start = Date.now();
  const pool = [...SITES().map((s) => ({ name: s.name, run: () => wpai(s, message) })), { name: 'talkai', run: () => talkai(message) }]
    .filter((s) => (cooldown.get(s.name) || 0) <= now)
    .sort(() => Math.random() - 0.5);
  const errors = [];
  for (const s of pool.slice(0, limit)) {
    if (Date.now() - start > budgetMs) break;
    try {
      return { text: await s.run(), source: s.name };
    } catch (e) {
      cooldown.set(s.name, Date.now() + COOL_MS);
      errors.push(`${s.name}: ${String(e.message).slice(0, 40)}`);
    }
  }
  throw new Error(`Semua scrape gagal (${errors.join('; ') || 'tidak ada situs tersedia'})`);
}
