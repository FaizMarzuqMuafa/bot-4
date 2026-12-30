/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Upscale gambar AI 2x / 4x lewat iLoveIMG (tanpa API key). Dipakai .upscale / .hd (Plugins/Tools/upscale.js).
// Alur: halaman upscale-image (token + taskId + server + cookie) -> upload -> sp token -> process -> download.
// Hanya menerima JPG/PNG (konversi dilakukan pemanggil). Nama server dari halaman divalidasi ketat (anti-SSRF), semua request ber-timeout.

const PAGE_URL = 'https://www.iloveimg.com/upscale-image';
const GENSP_URL = 'https://www.iloveimg.com/b/gensp/upscaleimage';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
export const SKALA = new Set([2, 4]);

export class UpscaleError extends Error {
  constructor(msg, code = '') { super(msg); this.code = code; }
}

const tfetch = async (url, init = {}, ms = 120_000) => {
  try { return await fetch(url, { ...init, signal: AbortSignal.timeout(ms) }); } catch (e) {
    if (e?.name === 'TimeoutError' || e?.name === 'AbortError') throw new UpscaleError('Server upscale terlalu lama merespons. Coba lagi sebentar lagi.', 'timeout');
    throw new UpscaleError(`Tidak bisa menghubungi layanan upscale (${String(e?.cause?.code || e?.message || e).slice(0, 80)}).`, 'jaringan');
  }
};

function cookies(res) {
  const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : (res.headers.get('set-cookie') ? [res.headers.get('set-cookie')] : []);
  const jar = new Map();
  for (const raw of list) { const pair = raw.split(';')[0], eq = pair.indexOf('='); if (eq > 0) jar.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim()); }
  return [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
}

async function sesi() {
  const res = await tfetch(PAGE_URL, { headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8', 'Accept-Language': 'en-US,en;q=0.9' } }, 30_000);
  if (!res.ok) throw new UpscaleError(`Layanan upscale tidak bisa dibuka (HTTP ${res.status}).`, 'halaman');
  const cookie = cookies(res), html = await res.text();
  const cfg = html.match(/var\s+ilovepdfConfig\s*=\s*(\{[\s\S]*?\});/), task = html.match(/ilovepdfConfig\.taskId\s*=\s*['"]([^'"]+)['"]/);
  if (!cfg || !task) throw new UpscaleError('Layanan upscale berubah bentuk (konfigurasi tidak ditemukan). Owner perlu memperbarui plugin.', 'format');
  let conf; try { conf = JSON.parse(cfg[1]); } catch { throw new UpscaleError('Konfigurasi layanan upscale tidak terbaca.', 'format'); }
  const servers = (Array.isArray(conf.servers) ? [...new Set(conf.servers)] : []).filter((s) => /^[a-z0-9-]{1,40}$/i.test(String(s)));
  if (!servers.length || !conf.token) throw new UpscaleError('Layanan upscale tidak memberi token / server.', 'format');
  const server = servers[Math.floor(Math.random() * servers.length)];
  return { token: conf.token, taskId: task[1], cookie, base: `https://${server}.iloveimg.com/v1` };
}

/**
 * buffer: JPG/PNG. skala: 2 | 4. Hasil: { buffer, contentType, timer }.
 * Error ramah lewat UpscaleError (kuota habis, tidak didukung, timeout, dst).
 */
export async function upscale(buffer, { skala = 2, nama = 'image.png', mime = 'image/png' } = {}) {
  if (!SKALA.has(Number(skala))) throw new UpscaleError('Skala hanya 2 atau 4.', 'skala');
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) throw new UpscaleError('Gambar kosong atau rusak.', 'gambar');
  const s = await sesi();
  const baseHdr = { 'User-Agent': UA, Authorization: `Bearer ${s.token}`, Origin: 'https://www.iloveimg.com', Referer: 'https://www.iloveimg.com/' };

  const up = new FormData();
  up.append('name', nama); up.append('chunk', '0'); up.append('chunks', '1'); up.append('task', s.taskId); up.append('preview', '1'); up.append('v', 'web.0');
  up.append('file', new Blob([buffer], { type: mime }), nama);
  const ru = await tfetch(`${s.base}/upload`, { method: 'POST', headers: baseHdr, body: up });
  const tu = await ru.text();
  if (!ru.ok) throw new UpscaleError(`Upload ke layanan upscale gagal (HTTP ${ru.status}).`, 'upload');
  let ju; try { ju = JSON.parse(tu); } catch { ju = null; }
  if (!ju?.server_filename) throw new UpscaleError('Layanan upscale tidak menerima gambar ini. Coba gambar lain.', 'upload');

  const rs = await tfetch(`${GENSP_URL}?ts=${Date.now()}`, { headers: { 'User-Agent': UA, Accept: 'application/json', 'Content-Type': 'application/json', Cookie: s.cookie, Referer: PAGE_URL } }, 30_000);
  const ts = await rs.text();
  if (!rs.ok) {
    let code = ''; try { code = JSON.parse(ts).code; } catch { /* bukan JSON */ }
    if (rs.status === 403 && code === 'free-premium-exhausted') throw new UpscaleError('Kuota gratis upscale untuk server bot ini sedang habis. Coba lagi nanti.', 'kuota');
    throw new UpscaleError(`Token upscale ditolak (HTTP ${rs.status}).`, 'sp');
  }
  let sp; try { sp = JSON.parse(ts).payload; } catch { sp = null; }
  if (typeof sp !== 'string' || !sp) throw new UpscaleError('Token upscale tidak valid.', 'sp');

  const pf = new FormData();
  pf.append('packaged_filename', 'mora-upscaled'); pf.append('multiplier', String(skala)); pf.append('sp', sp); pf.append('task', s.taskId); pf.append('tool', 'upscaleimage');
  pf.append('files[0][server_filename]', ju.server_filename); pf.append('files[0][filename]', nama);
  const rp = await tfetch(`${s.base}/process`, { method: 'POST', headers: { ...baseHdr, Accept: 'application/json' }, body: pf });
  const tp = await rp.text();
  if (!rp.ok) throw new UpscaleError(`Proses upscale gagal (HTTP ${rp.status}). Gambar mungkin terlalu besar; coba skala 2x atau gambar lebih kecil.`, 'proses');
  let jp; try { jp = JSON.parse(tp); } catch { jp = {}; }
  if (jp.status && jp.status !== 'TaskSuccess') throw new UpscaleError(`Proses upscale tidak berhasil (${String(jp.status).slice(0, 40)}).`, 'proses');

  const rd = await tfetch(`${s.base}/download/${encodeURIComponent(s.taskId)}`, { headers: baseHdr });
  if (!rd.ok) throw new UpscaleError(`Hasil upscale gagal diunduh (HTTP ${rd.status}).`, 'unduh');
  const out = Buffer.from(await rd.arrayBuffer()), contentType = rd.headers.get('content-type') || '';
  if (!out.length) throw new UpscaleError('Hasil upscale kosong. Coba lagi.', 'unduh');
  return { buffer: out, contentType, timer: jp.timer ?? null };
}

export default { upscale, SKALA, UpscaleError };
