// .fakeiqc: chat gaya iPhone, izuka-api dengan cadangan canvas lokal (dari Mora)
import { createCanvas } from '@napi-rs/canvas'

const API = 'https://my.izuka-api.xyz/api/canvas/iqc?text=';

async function viaApi(text) {
  const r = await fetch(API + encodeURIComponent(text), { signal: AbortSignal.timeout(25_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const b = Buffer.from(await r.arrayBuffer());
  const png = b.length > 1000 && b[0] === 0x89 && b.toString('latin1', 1, 4) === 'PNG';
  const jpg = b[0] === 0xff && b[1] === 0xd8;
  if (!png && !jpg) throw new Error('hasil bukan gambar');
  return b;
}

function wrap(c, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let cur = '';
    for (const w of para.split(' ')) {
      const t = cur ? `${cur} ${w}` : w;
      if (c.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t;
    }
    out.push(cur);
  }
  return out;
}

function viaCanvas(text) {
  const W = 900, pad = 40, font = '38px sans-serif';
  const probe = createCanvas(10, 10).getContext('2d'); probe.font = font;
  const lines = wrap(probe, text.slice(0, 700), W - pad * 2 - 90);
  const lh = 52, bw = Math.min(W - pad * 2, Math.max(...lines.map((l) => probe.measureText(l).width)) + 70);
  const bh = lines.length * lh + 50, H = bh + 260;
  const cv = createCanvas(W, H), c = cv.getContext('2d');
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
  const time = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).format(new Date()).replace('.', ':');
  c.fillStyle = '#000'; c.font = 'bold 30px sans-serif'; c.textAlign = 'left'; c.fillText(time, 50, 60);
  c.textAlign = 'right'; c.fillText('5G ▮▮▮', W - 50, 60); c.textAlign = 'left';
  c.fillStyle = '#e9e9eb';
  const x = pad, y = 140, r = 38;
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + bw, y, x + bw, y + bh, r); c.arcTo(x + bw, y + bh, x, y + bh, r); c.arcTo(x, y + bh, x, y, r); c.arcTo(x, y, x + bw, y, r); c.fill();
  c.fillStyle = '#000'; c.font = font;
  lines.forEach((l, i) => c.fillText(l, x + 35, y + 25 + 38 + i * lh - 10));
  c.fillStyle = '#8e8e93'; c.font = '26px sans-serif'; c.fillText('Delivered', W - 190, y + bh + 50);
  return cv.toBuffer('image/png');
}

export { viaApi, viaCanvas }
