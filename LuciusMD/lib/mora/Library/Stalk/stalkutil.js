/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 */
// Library/Stalk/stalkutil.js — alat bersama semua stalk publik (tanpa API key): http, parser meta, angka, error.
import { FriendlyError } from '../Core/Jaringan/netutil.js';

export class Blocked extends Error { constructor(m) { super(m); this.name = 'Blocked'; } }
export const UA_WEB = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36';
export const dec = (s) => String(s ?? '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
export const meta = (html, prop) => dec(new RegExp(`<meta[^>]+(?:property|name)="${prop}"[^>]+content="([^"]*)"`, 'i').exec(html)?.[1] || new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:property|name)="${prop}"`, 'i').exec(html)?.[1] || '');
export const num = (t) => { const m = /([\d.,]+)\s*([KMB])?/i.exec(String(t || '').replace(/\u00a0|\s(?=\d{3}\b)/g, '').trim()); if (!m) return null; let n = parseFloat(m[1].replace(/,(?=\d{3}\b)/g, '').replace(',', '.')); if (!Number.isFinite(n)) return null; n *= { K: 1e3, M: 1e6, B: 1e9 }[String(m[2] || '').toUpperCase()] || 1; return Math.round(n); };

export async function http(url, { headers = {}, json = false, ua = UA_WEB, timeout = 20000 } = {}) {
  let res;
  try { res = await fetch(url, { headers: { 'user-agent': ua, 'accept-language': 'en-US,en;q=0.9', accept: json ? 'application/json' : 'text/html,*/*;q=0.8', ...headers }, redirect: 'follow', signal: AbortSignal.timeout(timeout) }); }
  catch (e) { throw new Blocked(`jaringan: ${e?.cause?.code || e?.message}`); }
  const text = await res.text();
  return { status: res.status, text, json: json ? (() => { try { return JSON.parse(text); } catch { return null; } })() : null };
}
export const nf = (what) => new FriendlyError(`${what} tidak ditemukan. Cek lagi tulisannya.`);
export const user = (p) => String(p.username ?? p.name ?? '').trim().replace(/^@/, '');
