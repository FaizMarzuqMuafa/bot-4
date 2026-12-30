// Bantuan bersama fitur canggih. Pustaka dimuat malas: kalau belum terpasang, bot tetap jalan.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { CACHE_DIR, ROOT } from '../Core/paths.js';
import { mediaOf } from '../Media/media.js';
import { safeFetch } from '../Core/Jaringan/safefetch.js';
import { err } from '../Menu/ui.js';

export function atur(kunci) { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'Setting', 'canggih.json'), 'utf8'))[kunci] || ''; } catch { return ''; } }
export const MODEL_DIR = path.join(CACHE_DIR, 'models');
export const muat = async (nama) => { try { return await import(nama); } catch (e) { throw new Error(`Pustaka "${nama}" gagal dimuat (${e.code || e.message}). Jalankan: npm install`); } };

/** Bungkus command: error jadi balasan rapi. */
export const cmd = (o) => ({ cooldown: 5, ...o, sec: o.sec || 'Canggih', async run(ctx) {
  try { await o.run(ctx); } catch (e) { console.log(`[CANGGIH ${o.name}]`, e?.message || e); await ctx.reply(err(String(e?.message || e).slice(0, 250))); }
} });

export async function butuhMedia(ctx, kinds, pesan, maxMB = 20) {
  const m = await mediaOf(ctx, kinds);
  if (!m) throw new Error(pesan);
  if (m.buffer.length > maxMB * 1048576) throw new Error(`File kebesaran (maks ${maxMB} MB).`);
  return m;
}

export function ffmpeg(args, input, timeout = 180_000) {
  return new Promise((ok, no) => {
    const p = spawn('ffmpeg', ['-v', 'error', ...args], { timeout });
    const out = []; let log = '';
    p.stdout.on('data', (d) => out.push(d)); p.stderr.on('data', (d) => { log += d; });
    p.on('error', no); p.stdin.on('error', () => {});
    p.on('close', (c) => (c === 0 ? ok(Buffer.concat(out)) : no(new Error(`ffmpeg gagal: ${log.slice(-150)}`))));
    p.stdin.end(input);
  });
}

/** Unduh model sekali saja ke .cache/models */
export async function unduhModel(url, nama) {
  const f = path.join(MODEL_DIR, nama);
  if (fs.existsSync(f)) return f;
  fs.mkdirSync(MODEL_DIR, { recursive: true });
  const r = await safeFetch(url, { timeout: 180_000, maxBytes: 120 * 1048576 });
  if (r.status !== 200) throw new Error(`Unduh model gagal (HTTP ${r.status}).`);
  fs.writeFileSync(`${f}.part`, r.buffer); fs.renameSync(`${f}.part`, f);
  return f;
}

/** Antrean: kerja berat dijalankan satu per satu supaya RAM panel tidak jebol. */
let ekor = Promise.resolve();
export const antre = (fn) => { const r = ekor.then(fn, fn); ekor = r.catch(() => {}); return r; };
