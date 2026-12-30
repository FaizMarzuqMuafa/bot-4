/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Enhanzo: client proxy Replicate milik aplikasi foto enhancer (tanpa akun). Dipakai .enhance, .hd/.upscale, dan .rbg (mesin cadangan).
// PERINGATAN: endpoint TIDAK resmi (key dari APK). Bisa berubah / mati kapan saja, karena itu selalu dipakai bersama mesin lain.
// Setting/ (opsional): layanan.enhanzo.key / .base untuk mengganti key atau alamat proxy.
import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import { DATA_DIR } from '../Core/paths.js';
import S from '../Core/setting.js';

const BASE = 'https://replicate-proxy.itechcoderdev.workers.dev';
const APP_KEY = 'J68dkDXwAxtjRVeQ8BXOn1iB99aWNqW0gxJUAGCps8c=';
const MODELS = {
  esrgan: 'nightmareai/real-esrgan:b3ef194191d13140337468c916c2c5b96dd0cb06dffc032a022a31807f6a5ea8',
  background: '851-labs/background-remover:a029dff38972b5fda4ec5d75d7d1cd25aeff621d2cf4946a41055d7db66b80bc',
};
const DEVICE_FILE = path.join(DATA_DIR, 'enhanzo-device.json');
const MAX_OUT = 40 * 1024 * 1024;

export class EnhanzoError extends Error {}

let _device;
function deviceId() {
  if (_device) return _device;
  try { _device = JSON.parse(fs.readFileSync(DEVICE_FILE, 'utf8')).deviceId; } catch { /* belum ada */ }
  if (!_device) {
    _device = randomUUID();
    try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(DEVICE_FILE, `${JSON.stringify({ deviceId: _device })}\n`); } catch { /* tidak wajib tersimpan */ }
  }
  return _device;
}

const base = () => (S.str('layanan.enhanzo.base') || BASE).replace(/\/+$/, '');
const headers = (extra = {}) => ({ 'x-app-key': S.str('layanan.enhanzo.key') || APP_KEY, 'x-device-id': deviceId(), accept: 'application/json', ...extra });

async function call(pathname, { method = 'GET', body, form, timeout = 30_000 } = {}) {
  let res;
  try {
    res = await fetch(`${base()}${pathname}`, {
      method, headers: headers(body !== undefined ? { 'content-type': 'application/json' } : {}),
      body: form || (body !== undefined ? JSON.stringify(body) : undefined), signal: AbortSignal.timeout(timeout),
    });
  } catch (e) { throw new EnhanzoError(e?.name === 'TimeoutError' ? 'server Enhanzo terlalu lama merespons' : `tidak bisa menghubungi server Enhanzo (${String(e?.cause?.code || e?.message || e).slice(0, 60)})`); }
  const text = await res.text();
  let data = text; try { data = JSON.parse(text); } catch { /* bukan JSON */ }
  if (!res.ok) throw new EnhanzoError(`Enhanzo HTTP ${res.status}${typeof data === 'object' && data?.detail ? `: ${String(data.detail).slice(0, 80)}` : ''}`);
  return data;
}

async function upload(buf, mime = 'image/png', name = 'image.png') {
  const form = new FormData();
  form.set('content', new Blob([buf], { type: mime }), name);
  const r = await call('/v1/files', { method: 'POST', form, timeout: 60_000 });
  const url = r?.urls?.get;
  if (!url) throw new EnhanzoError('Enhanzo tidak mengembalikan link unggahan');
  return url;
}

async function run(version, input, { wait = 150_000, interval = 2500 } = {}) {
  const created = await call('/v1/predictions', { method: 'POST', body: { version, input } });
  const started = Date.now();
  let cur = created;
  while (!['succeeded', 'failed', 'canceled'].includes(cur?.status)) {
    if (Date.now() - started > wait) { call(`/v1/predictions/${encodeURIComponent(created.id)}/cancel`, { method: 'POST', body: {} }).catch(() => {}); throw new EnhanzoError('Enhanzo terlalu lama memproses'); }
    await new Promise((r) => setTimeout(r, interval));
    cur = await call(`/v1/predictions/${encodeURIComponent(created.id)}`);
  }
  if (cur.status !== 'succeeded') throw new EnhanzoError(`Enhanzo gagal memproses${cur.error ? ` (${String(cur.error).slice(0, 80)})` : ''}`);
  const out = Array.isArray(cur.output) ? cur.output[0] : cur.output;
  if (typeof out !== 'string' || !/^https?:\/\//i.test(out)) throw new EnhanzoError('Enhanzo tidak mengembalikan hasil');
  return out;
}

async function download(url) {
  let r;
  try { r = await fetch(url, { signal: AbortSignal.timeout(60_000) }); } catch { throw new EnhanzoError('gagal mengunduh hasil dari Enhanzo'); }
  if (!r.ok) throw new EnhanzoError(`unduh hasil HTTP ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (!buf.length || buf.length > MAX_OUT) throw new EnhanzoError('hasil Enhanzo kosong atau terlalu besar');
  return buf;
}

/** Perbaiki / perbesar gambar (real-esrgan). scale 1-4. return Buffer */
export async function enhance(buf, { scale = 2, face = true, mime = 'image/png', name = 'image.png' } = {}) {
  const s = Math.round(Number(scale));
  if (!(s >= 1 && s <= 4)) throw new EnhanzoError('skala harus 1 sampai 4');
  const image = await upload(buf, mime, name);
  return download(await run(MODELS.esrgan, { image, scale: s, face_enhance: !!face }));
}

/** Hapus latar -> PNG transparan. return Buffer */
export async function removeBg(buf, { mime = 'image/png', name = 'image.png' } = {}) {
  const image = await upload(buf, mime, name);
  return download(await run(MODELS.background, { image }));
}
