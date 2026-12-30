/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/AI/gemini.js — Gemini lewat scrape web (TANPA API key). Dipakai .mora (ngobrol sehari-hari + auto AI).
// Sumber logika: plugin ".g" dari Elysia / Kaguya (sesi tersimpan, lanjut percakapan). Diubah ke gaya Mora.
// Satu "sesi" = string base64 { cookie, resumeArray } — disimpan per chat/orang di Database/ai.db (tabel mora).
import https from 'https';
import zlib from 'zlib';
import { FriendlyError } from '../../modul/Core/Jaringan/netutil.js';
import S from '../../modul/Core/setting.js';

export const hooks = { http: null };   // hanya untuk tes offline
const HOME_URL = () => `${S.url('layanan.gemini.base')}/`;
const API_URL = () => `${S.url('layanan.gemini.base')}/_/BardChatUi/data/assistant.lamda.BardFrontendService/StreamGenerate?bl=boq_assistant-bard-web-server_20260917.13_p0&f.sid=1147530711385426743&hl=en-US&_reqid=2011320&rt=c`;
export const MAX_SESI = 1024 * 1024;   // sesi >= 1 MB diganti baru
export const ukuranSesi = (s) => Buffer.byteLength(String(s || ''), 'utf8');

function http(url, { method = 'GET', headers = {}, body } = {}) {
  if (hooks.http) return hooks.http(url, { method, headers, body });
  return new Promise((resolve, reject) => {
    const req = https.request(url, { method, headers: { 'accept-encoding': 'gzip, deflate, br', ...headers }, maxHeaderSize: 262144, timeout: 60_000 }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => {
        let buf = Buffer.concat(parts);
        try {
          const enc = res.headers['content-encoding'];
          if (enc === 'gzip') buf = zlib.gunzipSync(buf); else if (enc === 'br') buf = zlib.brotliDecompressSync(buf); else if (enc === 'deflate') buf = zlib.inflateSync(buf);
        } catch { /* biarkan apa adanya */ }
        resolve({ status: res.statusCode, headers: res.headers, text: buf.toString('utf8') });
      });
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function ambilCookie() {
  const res = await http(HOME_URL(), { method: 'HEAD' });
  const cookie = res.headers['set-cookie']?.[0]?.split('; ')?.[0];
  if (!cookie) throw new Error('gagal mendapatkan cookie');
  return cookie;
}

class FormatTidakDikenali extends Error {}

/** Respons Gemini = beberapa baris JSON bersarang; ambil kandidat jawaban terakhir yang berisi teks */
export function bacaRespons(mentah) {
  const bersih = String(mentah).replace(/^\)\]\}'\s*/, '').trim();
  let temuan = null, adaError = false;
  for (const baris of bersih.split('\n')) {
    let arr; try { arr = JSON.parse(baris); } catch { continue; }
    if (!Array.isArray(arr)) continue;
    for (const item of arr) {
      if (!Array.isArray(item)) continue;
      if (item[0] === 'er') adaError = true;
      if (typeof item[2] !== 'string') continue;
      try {
        const isi = JSON.parse(item[2]);
        const kandidat = isi?.[4];
        if (!Array.isArray(kandidat)) continue;
        const pilih = kandidat.find((k) => typeof k?.[1]?.[0] === 'string' && k[1][0]);
        if (pilih) temuan = { isi, pilih };
      } catch { /* baris lain */ }
    }
  }
  if (!temuan) throw new FormatTidakDikenali(adaError ? 'Gemini menolak request (sesi/limit/cookie)' : 'format respons tidak dikenali');
  const { isi, pilih } = temuan;
  return { jawaban: pilih[1][0], lanjutan: [isi?.[1]?.[0], isi?.[1]?.[1], pilih[0]] };
}

const encodeSesi = (o) => Buffer.from(JSON.stringify(o)).toString('base64');
const decodeSesi = (s) => JSON.parse(Buffer.from(String(s), 'base64').toString('utf8'));

async function tanyaSekali(prompt, sesiLama = '') {
  let resumeArray = [], cookie;
  try {
    if (!sesiLama) throw 0;
    ({ resumeArray, cookie } = decodeSesi(sesiLama));
    if (!cookie) throw 0;
  } catch { resumeArray = []; cookie = await ambilCookie(); }
  const body = new URLSearchParams({ 'f.req': JSON.stringify([null, JSON.stringify([[prompt], ['en-US'], resumeArray])]) }).toString();
  const res = await http(API_URL(), { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8', 'content-length': Buffer.byteLength(body), cookie }, body });
  if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
  const r = bacaRespons(res.text);
  return { jawaban: r.jawaban, sesi: encodeSesi({ cookie, resumeArray: r.lanjutan }) };
}

/** Tanya Gemini. Sesi basi otomatis diulang dengan sesi baru. return { jawaban, sesi } */
export async function tanyaGemini(prompt, sesiLama = '') {
  try {
    return await tanyaSekali(prompt, sesiLama);
  } catch (e) {
    if (sesiLama && (e instanceof FormatTidakDikenali || /^HTTP (4|5)/.test(e.message))) return tanyaGemini2(prompt);
    throw e instanceof FormatTidakDikenali || /^HTTP|timeout|cookie|ECONN|ENOTFOUND|EAI_AGAIN/i.test(e.message)
      ? new FriendlyError(`Server Gemini lagi bermasalah (${e.message}). Coba lagi sebentar.`) : e;
  }
}
async function tanyaGemini2(prompt) {
  try { return await tanyaSekali(prompt, ''); } catch (e) { throw new FriendlyError(`Server Gemini lagi bermasalah (${e.message}). Coba lagi sebentar.`); }
}

/** Percakapan BARU tanpa riwayat (cookie dipakai ulang, jadi tidak perlu HEAD tiap kali). Dipakai Mora: konteksnya dari database percakapan, bukan dari sesi Gemini. */
export const sesiKosong = (sesi) => { try { const { cookie } = decodeSesi(sesi); return cookie ? encodeSesi({ cookie, resumeArray: [] }) : ''; } catch { return ''; } };
let cookieSesi = '';
export async function tanyaBaru(prompt) {
  const r = await tanyaGemini(prompt, cookieSesi);
  cookieSesi = sesiKosong(r.sesi);
  return r.jawaban;
}

/** Markdown Gemini -> format teks WhatsApp */
export const rapikan = (t) => String(t)
  .replace(/https?:\/\/(?:[\w-]+\.)?googleusercontent\.com\/\S*/gi, '')
  .replace(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/gm, '━━━━━━━━━━━━━━')
  .replace(/^#{1,6}\s*(.+)$/gm, (_, h) => `*${h.replace(/\*/g, '').trim()}*`)
  .replace(/^( {4,}|\t+)[*-]\s+/gm, '    ◦ ')
  .replace(/^\s{0,3}[*-]\s+/gm, '• ')
  .replace(/\*\*(.+?)\*\*/g, '*$1*')
  .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1 ($2)')
  .replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
