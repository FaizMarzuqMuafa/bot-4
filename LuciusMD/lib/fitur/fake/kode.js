// .fakecode: Carbon via Microlink, cadangan canvas lokal (dari Mora)
import { createCanvas } from '@napi-rs/canvas'

async function viaCarbon(code) {
  const qs = new URLSearchParams({ bg: 'rgba(226,233,239,1)', t: 'dracula-pro', wt: 'none', l: 'auto', ds: 'false', wc: 'true', wa: 'true', pv: '56px', ph: '56px', ln: 'true', fl: '1', fm: 'Fira Code', fs: '14px', lh: '152%', si: 'false', es: '2x', wm: 'false' });
  qs.append('code', code);
  const api = new URLSearchParams({ url: `https://carbon.now.sh/?${qs}`, screenshot: 'true', 'screenshot.element': '.export-container', 'screenshot.optimizeForSpeed': 'true', meta: 'false', waitFor: '3000', 'viewport.width': '1024', 'viewport.height': '768' });
  const r = await fetch(`https://api.microlink.io/?${api}`, { signal: AbortSignal.timeout(60_000) });
  const d = await r.json().catch(() => null);
  const url = d?.data?.screenshot?.url;
  if (!url) throw new Error(d?.message || `HTTP ${r.status}`);
  const img = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!img.ok) throw new Error(`gambar HTTP ${img.status}`);
  return Buffer.from(await img.arrayBuffer());
}

function viaCanvas(code) {
  const lines = code.replace(/\t/g, '  ').split('\n').slice(0, 60).map((l) => l.slice(0, 110));
  const lh = 30, padX = 60, top = 110, W = 1100, H = top + lines.length * lh + 70;
  const cv = createCanvas(W, H), c = cv.getContext('2d');
  c.fillStyle = '#e2e9ef'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#282a36'; c.beginPath(); c.roundRect(30, 30, W - 60, H - 60, 14); c.fill();
  ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(70 + i * 26, 65, 8, 0, 7); c.fill(); });
  c.font = '22px monospace'; c.textBaseline = 'alphabetic';
  lines.forEach((l, i) => {
    c.fillStyle = '#6272a4'; c.fillText(String(i + 1).padStart(2, ' '), 55, top + i * lh + 20);
    c.fillStyle = /^\s*(\/\/|#)/.test(l) ? '#6272a4' : '#f8f8f2'; c.fillText(l, padX + 40, top + i * lh + 20);
  });
  return cv.toBuffer('image/png');
}

export { viaCarbon, viaCanvas }
