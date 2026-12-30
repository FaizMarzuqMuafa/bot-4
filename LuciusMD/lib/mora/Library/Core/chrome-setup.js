// chrome-setup.js — siapkan Chrome otomatis saat `npm start`: unduh, ekstrak (tanpa perintah unzip), beri izin, hapus zip.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { spawnSync } from 'child_process';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { CACHE_DIR } from './paths.js';

const DIR = path.join(CACHE_DIR, 'chrome');
export const CHROME_BIN = path.join(DIR, 'chrome-linux64', 'chrome');
const LIST = 'https://googlechromelabs.github.io/chrome-for-testing/last-known-good-versions-with-downloads.json';

export const chromeWorks = (bin) => !!bin && fs.existsSync(bin) && spawnSync(bin, ['--version'], { timeout: 20_000 }).status === 0;

/** Chrome yang benar-benar bisa jalan: dari env, sistem, atau hasil unduhan. */
export function findChrome() {
  return [process.env.CHROME_PATH, process.env.PUPPETEER_EXECUTABLE_PATH, '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome', CHROME_BIN].find(chromeWorks);
}

/** Ekstrak zip memakai modul bawaan Node, izin file (chmod) ikut dipasang. */
export async function unzip(zip, out) {
  const fd = fs.openSync(zip, 'r');
  try {
    const read = (pos, len) => { const b = Buffer.alloc(len); fs.readSync(fd, b, 0, len, pos); return b; };
    const size = fs.fstatSync(fd).size;
    const tail = read(Math.max(0, size - 65557), Math.min(size, 65557));
    const e = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
    if (e < 0) throw new Error('zip rusak');
    const count = tail.readUInt16LE(e + 10);
    const cd = read(tail.readUInt32LE(e + 16), tail.readUInt32LE(e + 12));
    const links = [];
    for (let i = 0, p = 0; i < count; i++) {
      const method = cd.readUInt16LE(p + 10), csize = cd.readUInt32LE(p + 20);
      const n = cd.readUInt16LE(p + 28), x = cd.readUInt16LE(p + 30), c = cd.readUInt16LE(p + 32);
      const mode = cd.readUInt32LE(p + 38) >>> 16, off = cd.readUInt32LE(p + 42);
      const name = cd.toString('utf8', p + 46, p + 46 + n);
      p += 46 + n + x + c;
      const dest = path.resolve(out, name);
      if (!dest.startsWith(path.resolve(out) + path.sep)) throw new Error(`path zip tidak aman: ${name}`);
      if (name.endsWith('/')) { fs.mkdirSync(dest, { recursive: true }); continue; }
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      const lh = read(off, 30);
      const start = off + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28);
      const src = csize ? fs.createReadStream(zip, { start, end: start + csize - 1 }) : Readable.from([]);
      if ((mode & 0o170000) === 0o120000) {
        const raw = read(start, csize);
        links.push([dest, (method === 8 ? zlib.inflateRawSync(raw) : raw).toString()]);
        continue;
      }
      await pipeline(...[src, method === 8 && csize ? zlib.createInflateRaw() : null, fs.createWriteStream(dest)].filter(Boolean));
      if (mode & 0o777) fs.chmodSync(dest, mode & 0o777);
    }
    for (const [dest, to] of links) {
      if (!path.resolve(path.dirname(dest), to).startsWith(path.resolve(out) + path.sep)) continue;
      fs.rmSync(dest, { force: true }); fs.symlinkSync(to, dest);
    }
  } finally { fs.closeSync(fd); }
}

export async function ensureChrome(log = console.log) {
  if (findChrome()) return true;
  if (process.platform !== 'linux' || process.arch !== 'x64') { log('[CHROME] unduh otomatis hanya untuk Linux x64.'); return false; }
  const zip = path.join(DIR, 'chrome.zip');
  try {
    if (!fs.existsSync(CHROME_BIN)) {
      fs.mkdirSync(DIR, { recursive: true });
      log('[CHROME] mengunduh Chrome (sekali saja)...');
      const meta = await (await fetch(LIST, { signal: AbortSignal.timeout(30_000) })).json();
      const url = meta.channels.Stable.downloads.chrome.find((d) => d.platform === 'linux64').url;
      const res = await fetch(url, { signal: AbortSignal.timeout(10 * 60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(zip));
      log('[CHROME] mengekstrak...');
      const tmp = path.join(DIR, 'tmp');
      fs.rmSync(tmp, { recursive: true, force: true });
      await unzip(zip, tmp);
      fs.rmSync(path.join(DIR, 'chrome-linux64'), { recursive: true, force: true });
      fs.renameSync(path.join(tmp, 'chrome-linux64'), path.join(DIR, 'chrome-linux64'));
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    const ok = chromeWorks(CHROME_BIN);
    log(ok ? '[CHROME] siap.' : '[CHROME] terpasang tapi tidak bisa jalan (library sistem kurang). Dipakai cadangan @sparticuz/chromium.');
    return ok;
  } catch (e) {
    log(`[CHROME] gagal: ${e?.message || e}. Dipakai cadangan @sparticuz/chromium.`);
    return false;
  } finally { fs.rmSync(zip, { force: true }); }
}
