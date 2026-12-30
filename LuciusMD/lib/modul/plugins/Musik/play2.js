// pembantu gambar untuk .auralys
import sharp from 'sharp';
export const cut = (s, n) => { const t = String(s || ''); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
export const cleanName = (s) => String(s || 'lagu').replace(/[\\/:*?"<>|]/g, '_').slice(0, 100);
export async function grabImage(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (!r.ok) throw new Error(`gambar HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}
export const thumbOf = (buf) => sharp(buf).resize(600, 600, { fit: 'cover' }).jpeg({ quality: 80 }).toBuffer().catch(() => null);
/** kolase sampul 5 kolom bernomor */
export async function searchCollage(tracks) {
  const S = 240, cols = 5, rows = Math.ceil(tracks.length / cols);
  const parts = await Promise.all(tracks.map(async (t, i) => {
    const at = { left: (i % cols) * S, top: Math.floor(i / cols) * S };
    const art = await grabImage(t.image).then((b) => sharp(b).resize(S, S, { fit: 'cover' }).png().toBuffer()).catch(() => null);
    const badge = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="48"><rect width="64" height="48" rx="10" fill="#000" fill-opacity="0.75"/><text x="32" y="35" text-anchor="middle" font-family="DejaVu Sans" font-weight="bold" font-size="30" fill="#fff">${i + 1}</text></svg>`);
    return [art && { input: art, ...at }, { input: badge, ...at }].filter(Boolean);
  }));
  return sharp({ create: { width: S * cols, height: S * rows, channels: 3, background: '#111111' } }).composite(parts.flat()).jpeg({ quality: 82 }).toBuffer();
}
