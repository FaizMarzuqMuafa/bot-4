// Avatar huruf untuk .fakeml (dari Mora)
import path from 'path'
import { createRequire } from 'module'

const WARNA = ['#e57373', '#f06292', '#ba68c8', '#7986cb', '#4fc3f7', '#4db6ac', '#81c784', '#ffb74d', '#ff8a65', '#a1887f'];
export function hurufDari(name) {
  const c = Array.from(String(name || '').trim())[0] || '';
  return /[\p{Script=Latin}\p{N}]/u.test(c) ? c.toUpperCase() : 'M';
}
export function letterAvatar(require, name) {
  try {
    const libPath = require.resolve('fake-ml');
    const dep = createRequire(libPath)('skia-canvas');
    try { dep.FontLibrary.use('NotoSans', [path.join(path.dirname(libPath), 'assets', 'noto-sans.regular.ttf')]); } catch { /* font sudah terdaftar */ }
    const huruf = hurufDari(name);
    let h = 0; for (const ch of String(name)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
    const canvas = new dep.Canvas(512, 512), g = canvas.getContext('2d');
    g.fillStyle = WARNA[h % WARNA.length]; g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#ffffff'; g.font = '280px NotoSans'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const m = g.measureText(huruf);
    g.fillText(huruf, 256, 256 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    return `data:image/png;base64,${canvas.toBufferSync('png').toString('base64')}`;
  } catch (e) { console.log('[FAKEML] avatar huruf gagal:', e?.message || e); return undefined; }   // paket pakai avatar bawaannya
}

