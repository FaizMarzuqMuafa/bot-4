/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Alat audio untuk proteksi (antiloud / antidesah). Butuh ffmpeg di server. Transkripsi butuh API (Setting/baseapi.js -> layanan.transkrip).
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn, spawnSync } from 'child_process';
import config from '../Core/config.js';
import S from '../Core/setting.js';
import { service } from '../Core/Jaringan/api.js';

let _ff;
export const hasFfmpeg = () => (_ff ??= (() => { try { return spawnSync('ffmpeg', ['-version']).status === 0; } catch { return false; } })());

// Semua dari Setting/baseapi.js -> layanan.transkrip (provider, key, url, model, language, endpoint bawaan per provider)
export function transcribeConf() {
  const provider = S.str('layanan.transkrip.provider', 'groq').toLowerCase();
  const ep = S('layanan.transkrip.endpoint', {}), md = S('layanan.transkrip.modelBawaan', {});
  const url = S.str('layanan.transkrip.url') || ep[provider] || ep.groq || '';
  return { provider, apiKey: service('transkrip').key, url, model: S.str('layanan.transkrip.model') || md[provider] || md.groq || '', language: S.str('layanan.transkrip.language', 'id') };
}
// ffmpeg TIDAK wajib: API whisper menerima langsung ogg/opus (format voice note WhatsApp).
export const canTranscribe = () => !!transcribeConf().apiKey;

// Maksimal N pekerjaan berat sekaligus, sisanya antri.
let running = 0; const waiting = [];
export function heavy(fn, limit = 10) {
  return new Promise((resolve, reject) => {
    const go = () => { running++; Promise.resolve().then(fn).then(resolve, reject).finally(() => { running--; waiting.shift()?.(); }); };
    running < limit ? go() : waiting.push(go);
  });
}

function ff(args) {
  return new Promise((res) => {
    const p = spawn('ffmpeg', ['-hide_banner', '-nostdin', ...args]);
    let err = ''; const out = [];
    p.stderr.on('data', (d) => { err += d; });
    p.stdout.on('data', (d) => out.push(d));
    p.on('error', () => res({ code: -1, err, out: Buffer.alloc(0) }));
    p.on('close', (code) => res({ code, err, out: Buffer.concat(out) }));
  });
}
async function withTemp(buf, fn) {
  const f = path.join(os.tmpdir(), `mora-${Date.now()}-${Math.random().toString(36).slice(2)}.bin`);
  fs.writeFileSync(f, buf);
  try { return await fn(f); } finally { fs.rmSync(f, { force: true }); }
}

/** { mean, max } dalam dB, atau null */
export async function volume(buf) {
  if (!hasFfmpeg()) return null;
  return withTemp(buf, async (f) => {
    const r = await ff(['-i', f, '-vn', '-t', '90', '-af', 'volumedetect', '-f', 'null', '-']);
    const mean = r.err.match(/mean_volume:\s*(-?[\d.]+) dB/), max = r.err.match(/max_volume:\s*(-?[\d.]+) dB/);
    return mean ? { mean: Number(mean[1]), max: max ? Number(max[1]) : 0 } : null;
  });
}

/** Kalimat karangan khas Whisper saat audionya hening / cuma bising. */
const HALU = /^\W*(?:terima kasih (?:telah|sudah) (?:menonton|nonton)|jangan lupa (?:like|subscribe)|subtitle[sd]? (?:by|oleh)|sampai jumpa di video|thanks for watching)/i;

/** Buang potongan yang menurut Whisper bukan ucapan (hening / bising). */
export function teksBersih(j) {
  const seg = Array.isArray(j?.segments) ? j.segments : [];
  const t = seg.length ? seg.filter((x) => !(x.no_speech_prob > 0.8 && x.avg_logprob < -0.8)).map((x) => x.text).join('') : String(j?.text || '');
  return HALU.test(t.trim()) ? '' : t.replace(/\s+/g, ' ').trim();
}

/** Suara -> teks lewat API kompatibel OpenAI (/v1/audio/transcriptions). null kalau belum diatur.
 *  akurat = dipakai Mora: model besar, volume diratakan, sampai 5 menit, dibantu kata kunci nama. */
export async function transcribe(buf, mimetype = 'audio/ogg', { akurat = false, petunjuk = '' } = {}) {
  const t = transcribeConf();
  if (!t.apiKey) return null;
  let data = buf, mime = mimetype || 'audio/ogg', name = `audio.${/mp4|video/.test(mime) ? 'mp4' : /mpeg|mp3/.test(mime) ? 'mp3' : /wav/.test(mime) ? 'wav' : /webm/.test(mime) ? 'webm' : 'ogg'}`;
  if (hasFfmpeg()) {   // dengan ffmpeg: dikecilkan jadi mp3 mono 16 kHz (lebih cepat & hemat)
    const jelas = akurat ? ['-af', 'highpass=f=80,dynaudnorm=f=200:g=15'] : [];
    const mp3 = await withTemp(buf, async (f) => (await ff(['-i', f, '-vn', '-t', akurat ? '300' : '60', ...jelas, '-ac', '1', '-ar', '16000', '-b:a', akurat ? '64k' : '48k', '-f', 'mp3', 'pipe:1'])).out);
    if (mp3.length) { data = mp3; mime = 'audio/mpeg'; name = 'audio.mp3'; }
  }
  if (data.length > 24_000_000) return null;
  // model besar lebih teliti dari turbo (hanya bila model tidak diisi manual di Setting/); gagal -> turbo
  const models = akurat && t.provider === 'groq' && !S.str('layanan.transkrip.model') ? ['whisper-large-v3', t.model] : [t.model, t.model];
  let status = 0;
  for (const model of models) {
    const fd = new FormData();
    fd.append('file', new Blob([data], { type: mime.split(';')[0] }), name);
    fd.append('model', model);
    fd.append('language', t.language);
    if (akurat) { fd.append('temperature', '0'); fd.append('response_format', 'verbose_json'); }
    if (petunjuk) fd.append('prompt', petunjuk);
    const r = await fetch(t.url, { method: 'POST', headers: service('transkrip').headers(), body: fd, signal: AbortSignal.timeout(90_000) });
    if (r.ok) { const j = await r.json(); return akurat ? teksBersih(j) : String(j.text || ''); }
    status = r.status;
    if (!akurat || status === 401) break;
  }
  throw new Error(`transkripsi HTTP ${status}`);
}

/** WAV hening 1 detik (untuk tes API) */
export function silentWav(sec = 1, rate = 8000) {
  const n = sec * rate, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  return b;
}

/** Audio apa pun -> ogg/opus mono (format voice note WhatsApp). null kalau ffmpeg tidak ada / gagal. */
export async function toVoiceNote(buf) {
  if (!hasFfmpeg()) return null;
  return withTemp(buf, async (f) => {
    const r = await ff(['-i', f, '-vn', '-c:a', 'libopus', '-b:a', '32k', '-ar', '48000', '-ac', '1', '-application', 'voip', '-f', 'ogg', 'pipe:1']);
    return r.code === 0 && r.out.length ? r.out : null;
  });
}
