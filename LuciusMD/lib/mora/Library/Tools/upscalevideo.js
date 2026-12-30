/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Tools/upscalevideo.js — Upscale / enhance VIDEO AI, dipakai .hd / .upscale saat inputnya video. Tanpa apikey, tanpa dependency tambahan.
// Tiga penyedia (urut): A = unblurimage.ai (unwatermark.ai, hasil 2K) · B = Wink (wink.ai, Enhancer Ultra HD) · L = lokal (ffmpeg, bukan AI, selalu tersedia).
// A gagal / kelamaan -> otomatis B -> kalau B juga gagal baru L. Semua penyedia melaporkan progres 0-100 lewat onStep(persen, teks).
// Diadaptasi dari upscale-video.js & wink-upscale-video.js (axios -> fetch). Server pihak ketiga: bisa berubah / mati sewaktu-waktu.
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { safeFetch } from '../Core/Jaringan/safefetch.js';
import { ensureFfmpeg, ffmpegPath, withTmp, probeSeconds } from '../Stiker/stk-core.js';

export class VideoUpscaleError extends Error { constructor(msg, code = '') { super(msg); this.code = code; } }

export const hooks = { fetch: (...a) => fetch(...a), safe: safeFetch, sleep: (ms) => new Promise((r) => setTimeout(r, ms)), tries: null };   // bisa diganti saat tes
const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36';
const SEC_CH = { 'sec-ch-ua': '"Google Chrome";v="147", "Not.A/Brand";v="8", "Chromium";v="147"', 'sec-ch-ua-mobile': '?1', 'sec-ch-ua-platform': '"Android"' };
const MIME = { '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.mkv': 'video/x-matroska' };
export const extOf = (name = '') => { const e = (String(name).match(/\.[a-z0-9]{2,4}$/i) || [''])[0].toLowerCase(); return MIME[e] ? e : '.mp4'; };

/** fetch ke host penyedia (tetap) dengan batas waktu; mengembalikan { status, data (JSON bila bisa, kalau tidak teks) } */
async function call(url, init = {}, ms = 60_000, f = hooks.fetch) {
  let res;
  try { res = await f(url, { ...init, signal: AbortSignal.timeout(ms) }); } catch (e) {
    throw new VideoUpscaleError(e?.name === 'TimeoutError' ? 'Server upscale video terlalu lama merespons.' : `Tidak bisa menghubungi server upscale video (${String(e?.cause?.code || e?.message || e).slice(0, 60)}).`, 'jaringan');
  }
  const raw = await res.text();
  let data = raw; try { data = JSON.parse(raw); } catch { /* bukan JSON */ }
  return { status: res.status, data };
}
const short = (d) => String(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 160);

/* ════════ Penyedia A — unblurimage.ai ════════ */
const A_API = 'https://api.unwatermark.ai', A_WEB = 'https://unblurimage.ai';

export async function providerA(buffer, { name = 'video.mp4', resolution = '2k', tries = 50, delayMs = 5000, onStep = () => {} } = {}) {
  onStep(3, 'Menghubungi server AI (A)');
  const serial = Array.from({ length: 6 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[crypto.randomInt(36)]).join('');
  const hdr = () => ({ accept: '*/*', origin: A_WEB, referer: `${A_WEB}/`, 'user-agent': UA, 'product-code': '067003', 'product-serial': serial, 'x-request-id': crypto.randomUUID(), ...SEC_CH });
  const form = (fields) => { const f = new FormData(); for (const [k, v] of Object.entries(fields)) f.append(k, v); return f; };

  const up = await call(`${A_API}/api/web/common/upload/video`, { method: 'POST', headers: hdr(), body: form({ video_file_name: name }) });
  if (up.status >= 400 || up.data?.code !== 100000 || !up.data?.result?.url) throw new VideoUpscaleError(`A: minta alamat upload gagal ${short(up.data)}`, 'A');
  const signed = String(up.data.result.url);
  onStep(8, 'Mengunggah video (A)');

  const mime = MIME[extOf(name)];
  const put = await hooks.safe(signed, { method: 'PUT', headers: { 'content-type': mime }, body: buffer, timeout: 180_000, maxBytes: 5 * 1024 * 1024 }).catch((e) => { throw new VideoUpscaleError(`A: upload gagal (${e.message})`, 'A'); });
  if (put.status >= 400) throw new VideoUpscaleError(`A: upload gagal HTTP ${put.status}`, 'A');

  onStep(18, 'Membuat tugas upscale (A)');
  const job = await call(`${A_API}/api/web/unblurimage/v1/video-enhancer/create-job`, { method: 'POST', headers: hdr(), body: form({ original_video_url: signed.split('?')[0], resolution, is_preview: 'false' }) });
  const jobId = job.data?.result?.job_id;
  if (job.status >= 400 || !jobId) throw new VideoUpscaleError(`A: buat job gagal ${short(job.data)}`, 'A');

  let last = null;
  for (let i = 0; i < (hooks.tries || tries); i++) {
    onStep(Math.min(85, 22 + Math.round((i / (hooks.tries || tries)) * 63)), 'AI lagi memperjelas video (A)');
    const r = await call(`${A_API}/api/web/unblurimage/v1/video-enhancer/get-job/${encodeURIComponent(jobId)}`, { headers: { ...hdr(), 'content-type': 'application/json; charset=UTF-8' } });
    last = r.data;
    const out = r.data?.result?.output_url;
    if (Array.isArray(out) && out[0]) return String(out[0]);
    await hooks.sleep(delayMs);
  }
  throw new VideoUpscaleError(`A: job belum selesai ${short(last)}`, 'A');
}

/* ════════ Penyedia B — Wink (wink.ai) ════════ */
const B_BASE = 'https://wink.ai', B_STRATEGY = 'https://strategy.app.meitudata.com';

export async function providerB(buffer, { name = 'video.mp4', tries = 60, delayMs = 5000, onStep = () => {} } = {}) {
  onStep(3, 'Menghubungi server AI (B)');
  const gnum = crypto.randomUUID();
  const cookie = `_sm=${gnum}; meitustat=${encodeURIComponent(JSON.stringify({ wgid: gnum }))}`;
  const common = (extra = {}) => new URLSearchParams({ client_id: '1189857605', version: '5.1.2', country_code: 'ID', gnum, client_language: 'en_US', client_channel_id: '', client_timezone: 'Asia/Jakarta', ...extra });
  const trace = () => {
    const t = `${crypto.randomBytes(16).toString('hex')}-${crypto.randomBytes(8).toString('hex')}-1`;
    return { 'sentry-trace': t, baggage: ['sentry-environment=release', 'sentry-release=5.1.2%20(b60d25c477f43c6dfac4107810f26d442320f4f1)', 'sentry-public_key=e1bf914f3448d9bc8a10c7e499d17d54', `sentry-trace_id=${t.split('-')[0]}`, 'sentry-sampled=true', 'sentry-sample_rate=0.75'].join(',') };
  };
  const hdr = (extra = {}) => ({ accept: '*/*', origin: B_BASE, referer: `${B_BASE}/video-enhancer/upload`, 'user-agent': UA, cookie, ab_info: JSON.stringify({ ab_codes: [], version: '1.4.4' }), ...SEC_CH, ...trace(), ...extra });
  const get = (path, params) => call(`${B_BASE}${path}?${params}`, { headers: hdr() });
  const post = (path, params) => call(`${B_BASE}${path}`, { method: 'POST', headers: hdr({ 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' }), body: params.toString() });
  const need = (r, what) => { if (r.status >= 400 || r.data?.code !== 0) throw new VideoUpscaleError(`B: ${what} gagal ${short(r.data)}`, 'B'); return r.data.data; };

  const sign = need(await get('/api/file/get_maat_sign.json', common({ suffix: '.mp4', type: 'temp', count: '1' })), 'minta tanda tangan');
  const pol = await call(`${B_STRATEGY}/upload/policy?${new URLSearchParams({ app: sign.app, count: String(sign.count), sig: sign.sig, sigTime: sign.sig_time, sigVersion: sign.sig_version, suffix: sign.suffix, type: sign.type })}`, { headers: { accept: '*/*', origin: B_BASE, referer: `${B_BASE}/`, 'user-agent': UA, ...SEC_CH } });
  const qiniu = Array.isArray(pol.data) ? pol.data[0]?.qiniu : null;
  if (pol.status >= 400 || !qiniu?.url || !qiniu?.token || !qiniu?.key) throw new VideoUpscaleError(`B: kebijakan upload gagal ${short(pol.data)}`, 'B');

  onStep(8, 'Mengunggah video (B)');
  const fd = new FormData();
  fd.append('file', new Blob([buffer], { type: MIME[extOf(name)] }), name); fd.append('token', qiniu.token); fd.append('key', qiniu.key); fd.append('fname', name);
  const enc = new Response(fd); const body = Buffer.from(await enc.arrayBuffer());
  const up = await hooks.safe(qiniu.url, { method: 'POST', headers: { 'content-type': enc.headers.get('content-type'), origin: B_BASE, referer: `${B_BASE}/`, 'user-agent': UA, accept: '*/*' }, body, timeout: 180_000, maxBytes: 2 * 1024 * 1024 }).catch((e) => { throw new VideoUpscaleError(`B: upload gagal (${e.message})`, 'B'); });
  let upData = null; try { upData = JSON.parse(up.buffer.toString('utf8')); } catch { /* bukan JSON */ }
  if (up.status >= 400 || (!upData?.url && !upData?.data)) throw new VideoUpscaleError(`B: upload ditolak HTTP ${up.status}`, 'B');
  const fileKey = qiniu.key, sourceUrl = upData.url || upData.data || qiniu.data;

  onStep(16, 'Menyiapkan video (B)');
  need(await post('/api/file/video_cover_and_display_info_ext.json', common({ file_key: fileKey })), 'info video');
  const transId = need(await post('/api/file/video_trans_start.json', common({ file_key: fileKey })), 'mulai transcode')?.id;
  if (!transId) throw new VideoUpscaleError('B: transcode tidak memberi id', 'B');

  let src = sourceUrl, transcoded = sourceUrl;   // kalau transcode kelamaan, pakai berkas asli (sama seperti skrip asli)
  for (let i = 0; i < 40; i++) {
    const d = need(await get('/api/file/video_trans_query.json', common({ id: transId })), 'cek transcode');
    const t = d?.video_transcoded || d?.transcoded_video || d?.transcoded_url || d?.video_url || '';
    if (t) { src = d?.video || d?.url || d?.source_url || sourceUrl; transcoded = t; break; }
    await hooks.sleep(3000);
  }

  onStep(24, 'Membuat tugas upscale (B)');
  const TASK = '11';
  const delivery = need(await post('/api/meitu_ai/delivery.json', common({
    type: TASK, content_type: '2', source_url: src,
    type_params: JSON.stringify({ is_mirror: 0, orientation_tag: 1, j_420_trans: '1', return_ext: '2' }),
    right_detail: JSON.stringify({ source: '1', touch_type: '4', function_id: '630', material_id: '63011', url: `${B_BASE}/video-enhancer/upload` }),
    ext_params: JSON.stringify({ task_name: `Enhancer-Ultra HD-${name.replace(/\.[^.]+$/, '')}`, records: TASK, video_transcoded: transcoded }),
    with_prepare: '1',
  })), 'kirim tugas');
  let msgId = delivery?.msg_id || delivery?.prepare_msg_id || '';
  if (!msgId) throw new VideoUpscaleError(`B: tugas tidak memberi msg_id ${short(delivery)}`, 'B');

  let last = null;
  for (let i = 0; i < (hooks.tries || tries); i++) {
    onStep(Math.min(85, 28 + Math.round((i / (hooks.tries || tries)) * 57)), 'AI lagi memperjelas video (B)');
    const data = need(await get('/api/meitu_ai/query_batch.json', common({ msg_ids: msgId })), 'cek hasil');
    last = data;
    const item = data?.item_list?.[0];
    const rv = item?.result?.result || '', real = item?.result?.msg_id || item?.msg_id || '';
    const next = (rv && rv !== msgId && !/^https?:/i.test(rv)) ? rv : (real && real !== msgId && !real.startsWith('wpr_') ? real : '');
    if (next) { msgId = next; await hooks.sleep(1000); continue; }
    const url = item?.result?.media_info_list?.[0]?.media_data || item?.result?.result_url || item?.result?.url || item?.client_ext_params?.video_transcoded || '';
    const code = item?.result?.error_code;
    if (/^https?:/i.test(url) && code === 0) return url;
    if (code && code !== 29901 && code !== 0) throw new VideoUpscaleError(`B: tugas gagal ${code} ${item?.result?.error_msg || ''}`.trim(), 'B');
    await hooks.sleep(delayMs);
  }
  throw new VideoUpscaleError(`B: hasil belum selesai ${short(last)}`, 'B');
}

/* ════════ Penyedia L — lokal (ffmpeg), BUKAN AI ════════
 * Cadangan terakhir kalau server AI (A & B) sama-sama gagal. Video diperbesar 2x (sisi terpanjang maks 1920) dengan lanczos + penajaman.
 * Hasilnya lebih tajam dari aslinya, tapi tidak "menggambar ulang" detail seperti AI. Jujur diberi label di keterangan hasil. */
export async function providerL(buffer, { name = 'video.mp4', onStep = () => {} } = {}) {
  await ensureFfmpeg().catch((e) => { throw new VideoUpscaleError(`L: ffmpeg tidak tersedia (${String(e.message).slice(0, 80)})`, 'L'); });
  const detik = Math.max(1, Number(await probeSeconds(buffer).catch(() => 0)) || 0);
  return withTmp(async (dir) => {
    const inp = path.join(dir, `in${extOf(name)}`), out = path.join(dir, 'out.mp4');
    fs.writeFileSync(inp, buffer);
    onStep(10, 'Memperbesar video di server (L)');
    const vf = "scale=w='if(gt(iw,ih),min(iw*2,1920),-2)':h='if(gt(iw,ih),-2,min(ih*2,1920))':flags=lanczos,unsharp=5:5:0.9:5:5:0.0,format=yuv420p";
    await new Promise((resolve, reject) => {
      const p = spawn(ffmpegPath(), ['-hide_banner', '-nostdin', '-y', '-i', inp, '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-progress', 'pipe:1', '-nostats', out], { stdio: ['ignore', 'pipe', 'pipe'] });
      let err = '';
      const timer = setTimeout(() => p.kill('SIGKILL'), 8 * 60_000);
      p.stdout.on('data', (d) => {
        const m = String(d).match(/out_time_(?:us|ms)=(\d+)/g);
        if (!m) return;
        const us = Number(m[m.length - 1].split('=')[1]);
        if (Number.isFinite(us)) onStep(10 + Math.min(85, Math.round((us / 1e6 / detik) * 85)), 'Memperbesar video di server (L)');
      });
      p.stderr.on('data', (d) => { err = (err + d).slice(-400); });
      p.on('error', (e) => { clearTimeout(timer); reject(new VideoUpscaleError(`L: ${e.message}`, 'L')); });
      p.on('close', (code, sig) => { clearTimeout(timer); code === 0 ? resolve() : reject(new VideoUpscaleError(sig === 'SIGKILL' ? 'L: terlalu lama, dihentikan' : `L: ffmpeg gagal ${err.trim().split('\n').pop()}`, 'L')); });
    });
    const buf = fs.readFileSync(out);
    if (buf.length < 2048) throw new VideoUpscaleError('L: hasil kosong', 'L');
    return buf;
  });
}

export const PROVIDERS = [['A', providerA], ['B', providerB], ['L', providerL]];

/** Unduh hasil (alamat dari penyedia) sebagai Buffer MP4. */
export async function ambilHasil(url, maxBytes = 100 * 1024 * 1024) {
  const r = await hooks.safe(url, { timeout: 180_000, maxBytes }).catch((e) => { throw new VideoUpscaleError(`Hasil gagal diunduh (${e.message})`, 'unduh'); });
  const b = r.buffer;
  if (r.status >= 400 || !b?.length || b.length < 2048 || b.toString('latin1', 4, 8) !== 'ftyp') throw new VideoUpscaleError('Hasil dari server bukan video yang valid.', 'unduh');
  return b;
}

/** Coba penyedia satu per satu. onProvider(kode) dipanggil sebelum tiap percobaan; onStep(persen 0-100, teks) melaporkan progres.
 *  return { buffer, provider, ai }  — ai=false berarti hasil dari penyedia lokal (bukan AI). Semua gagal -> VideoUpscaleError. */
export async function upscaleVideo(buffer, { name = 'video.mp4', onProvider, onStep } = {}) {
  const errors = [];
  for (const [kode, fn] of PROVIDERS) {
    try {
      onProvider?.(kode);
      const r = await fn(buffer, { name, onStep: (p, t) => onStep?.(Math.max(0, Math.min(99, p)), t) });
      const hasil = Buffer.isBuffer(r) ? r : (onStep?.(92, `Mengunduh hasil (${kode})`), await ambilHasil(r));
      return { buffer: hasil, provider: kode, ai: kode !== 'L', gagalSebelumnya: errors };
    } catch (e) {
      console.log(`[UPSCALEVIDEO] penyedia ${kode} gagal:`, String(e?.message || e).slice(0, 200));
      errors.push(`${kode}: ${String(e?.message || e).replace(/^[ABL]: /, '').slice(0, 70)}`);
    }
  }
  throw new VideoUpscaleError(`Semua penyedia upscale video gagal (${errors.join(' · ')}). Coba lagi nanti.`, 'semua');
}
