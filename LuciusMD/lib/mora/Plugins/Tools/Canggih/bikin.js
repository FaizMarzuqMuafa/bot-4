// PptxGenJS, docx, ExcelJS, Viz.js, MathJax, Prettier, isolated-vm
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cmd, muat, antre } from '../../../Library/Canggih/util.js';
import { tanyaValid, tanyaAman } from '../../../Library/AI/aichain.js';

const PPTX = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const nama = (s, x) => `${String(s).replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 40) || 'mora'}.${x}`;

/** Ambil kerangka JSON { judul, bagian:[{judul, poin:[]}] } dari AI */
export function bacaKerangka(t) {
  try {
    const j = JSON.parse(String(t).slice(String(t).indexOf('{'), String(t).lastIndexOf('}') + 1));
    const bagian = j.bagian.filter((b) => b.judul && Array.isArray(b.poin)).slice(0, 10).map((b) => ({ judul: String(b.judul).slice(0, 80), poin: b.poin.slice(0, 6).map((p) => String(p).slice(0, 350)) }));
    return j.judul && bagian.length ? { judul: String(j.judul).slice(0, 100), bagian } : null;
  } catch { return null; }
}
async function kerangka(topik, jenis) {
  const r = await tanyaValid(`Buat kerangka ${jenis} berbahasa Indonesia tentang: ${topik}\nBalas HANYA JSON: {"judul":"...","bagian":[{"judul":"...","poin":["..."]}]}. 5-7 bagian, 3-5 poin per bagian.`, bacaKerangka);
  if (!r?.value) throw new Error('AI gagal menyusun, coba lagi.');
  return r.value;
}
export async function buatPptx(k) {
  const P = (await muat('pptxgenjs')).default, p = new P();
  const s = p.addSlide(); s.background = { color: '2D2A55' };
  s.addText(k.judul, { x: 0.5, y: 1.8, w: 9, h: 2, fontSize: 36, bold: true, color: 'FFFFFF', align: 'center', fit: 'shrink' });
  for (const b of k.bagian) {
    const d = p.addSlide();
    d.addText(b.judul, { x: 0.5, y: 0.3, w: 9, h: 0.8, fontSize: 28, bold: true, color: '6C5CE7', fit: 'shrink' });
    d.addText(b.poin.map((t) => ({ text: t, options: { bullet: true, breakLine: true } })), { x: 0.6, y: 1.3, w: 8.8, h: 3.9, fontSize: 18, valign: 'top', fit: 'shrink' });
  }
  return p.write({ outputType: 'nodebuffer' });
}
export async function buatDocx(k) {
  const d = await muat('docx');
  const isi = [new d.Paragraph({ text: k.judul, heading: d.HeadingLevel.TITLE })];
  for (const b of k.bagian) isi.push(new d.Paragraph({ text: b.judul, heading: d.HeadingLevel.HEADING_1 }), ...b.poin.map((t) => new d.Paragraph({ text: t })));
  return d.Packer.toBuffer(new d.Document({ sections: [{ children: isi }] }));
}
export async function buatExcel(teks) {
  const E = (await muat('exceljs')).default, wb = new E.Workbook(), ws = wb.addWorksheet('Data');
  const baris = teks.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 500);
  for (const l of baris) ws.addRow(l.split(/[|;]/).map((c) => (/^-?\d+(\.\d+)?$/.test(c.trim()) && !/^0\d/.test(c.trim()) ? Number(c) : c.trim())));
  ws.getRow(1).font = { bold: true }; ws.columns.forEach((c) => { c.width = 20; });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
export async function gambarDiagram(teks) {
  const { instance } = await muat('@viz-js/viz'), viz = await instance();
  let dot = teks.trim();
  if (/\b(?:shapefile|image|imagepath|fontpath)\s*=/i.test(dot)) throw new Error('Atribut file tidak diizinkan.');
  if (!/^(?:strict\s+)?(?:di)?graph\b/i.test(dot)) {   // "A > B > C" per baris
    const e = dot.split('\n').flatMap((l) => { const n = l.split(/\s*(?:->|>)\s*/).filter(Boolean); return n.slice(1).map((v, i) => `${JSON.stringify(n[i])} -> ${JSON.stringify(v)};`); });
    if (!e.length) throw new Error('Contoh: .diagram Mulai > Proses > Selesai');
    dot = `digraph { node [shape=box, style="rounded,filled", fillcolor="#ede9fe", fontname="sans-serif"]; ${e.join(' ')} }`;
  }
  const sharp = (await muat('sharp')).default;
  return sharp(Buffer.from(viz.renderString(dot, { format: 'svg' })), { density: 160 }).flatten({ background: '#fff' }).png().toBuffer();
}
export async function gambarRumus(tex) {
  const [{ mathjax }, { TeX }, { SVG }, { liteAdaptor }, { RegisterHTMLHandler }, { AllPackages }] = await Promise.all(['mathjax-full/js/mathjax.js', 'mathjax-full/js/input/tex.js', 'mathjax-full/js/output/svg.js', 'mathjax-full/js/adaptors/liteAdaptor.js', 'mathjax-full/js/handlers/html.js', 'mathjax-full/js/input/tex/AllPackages.js'].map(muat)).then((m) => m.map((x) => x.default || x));
  const a = liteAdaptor(); RegisterHTMLHandler(a);
  const doc = mathjax.document('', { InputJax: new TeX({ packages: AllPackages.filter((p) => p !== 'require') }), OutputJax: new SVG({ fontCache: 'local' }) });
  let svg = a.innerHTML(doc.convert(tex, { display: true }));
  if (svg.includes('data-mjx-error')) throw new Error('Rumusnya tidak valid (format LaTeX).');
  svg = svg.replace(/(width|height)="([\d.]+)ex"/g, (_, k, v) => `${k}="${v * 20}"`);
  const sharp = (await muat('sharp')).default;
  return sharp(Buffer.from(svg)).flatten({ background: '#fff' }).extend({ top: 30, bottom: 30, left: 30, right: 30, background: '#fff' }).png().toBuffer();
}
export function jalankanJs(kode) {
  const file = fileURLToPath(new URL('../../../Library/Canggih/sandbox.mjs', import.meta.url));
  return new Promise((ok, no) => {
    const p = spawn(process.execPath, ['--no-node-snapshot', file], { timeout: 6000, env: {} });
    let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stdin.on('error', () => {}); p.on('error', no);
    p.on('close', (c) => (c === 0 ? ok(out || '(tidak ada output)') : no(new Error('Sandbox berhenti (kode terlalu berat / isolated-vm belum terpasang).'))));
    p.stdin.end(kode);
  });
}

const isiTeks = (ctx) => (ctx.text || ctx.quoted?.text || '').trim();
const wajib = (t, contoh) => { if (!t) throw new Error(contoh); return t.slice(0, 4000); };

export default [
  cmd({ name: 'pptai', alias: ['bikinppt'], cooldown: 60, desc: 'AI bikin PowerPoint', usage: '<topik>', async run(ctx) {
    const k = await kerangka(wajib(isiTeks(ctx), 'Contoh: .pptai bahaya sampah plastik'), 'presentasi');
    await ctx.send({ document: await buatPptx(k), fileName: nama(k.judul, 'pptx'), mimetype: PPTX, caption: 'Dibuat AI, cek isinya sebelum dipakai.' });
  } }),
  cmd({ name: 'wordai', alias: ['bikinmakalah', 'bikinword'], cooldown: 60, desc: 'AI bikin dokumen Word', usage: '<topik>', async run(ctx) {
    const k = await kerangka(wajib(isiTeks(ctx), 'Contoh: .wordai sejarah internet'), 'makalah (tiap poin berupa paragraf 2-3 kalimat)');
    await ctx.send({ document: await buatDocx(k), fileName: nama(k.judul, 'docx'), mimetype: DOCX, caption: 'Draf dari AI, cek fakta dan tambahkan sumber.' });
  } }),
  cmd({ name: 'excel', alias: ['bikinexcel'], desc: 'Teks jadi file Excel', usage: 'Nama|Iuran (tiap baris)', async run(ctx) {
    await ctx.send({ document: await buatExcel(wajib(isiTeks(ctx), 'Contoh:\n.excel Nama|Iuran\nAndi|10000')), fileName: 'data.xlsx', mimetype: XLSX });
  } }),
  cmd({ name: 'diagram', alias: ['alur'], desc: 'Diagram alur', usage: 'A > B > C', async run(ctx) {
    await ctx.send({ image: await antre(() => gambarDiagram(wajib(isiTeks(ctx), 'Contoh: .diagram Bangun > Mandi > Sekolah'))) });
  } }),
  cmd({ name: 'rumus', alias: ['latex'], desc: 'Rumus LaTeX jadi gambar', usage: '\\frac{a}{b}', async run(ctx) {
    await ctx.send({ image: await gambarRumus(wajib(isiTeks(ctx), 'Contoh: .rumus x=\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}').slice(0, 600)) });
  } }),
  cmd({ name: 'rapikan', alias: ['prettier'], desc: 'Rapikan kode (js, json, html, css)', usage: '(reply kode)', async run(ctx) {
    const kode = wajib(ctx.quoted?.text || ctx.text, 'Reply kodenya.');
    const p = await muat('prettier');
    const parser = /^\s*</.test(kode) ? 'html' : /^\s*[[{]/.test(kode) ? 'json' : /^\s*[.#@]?[\w-]+[^=(]*\{\s*[\w-]+\s*:/.test(kode) ? 'css' : 'babel';
    await ctx.reply('```' + (await p.format(kode, { parser })).slice(0, 3500) + '```');
  } }),
  cmd({ name: 'js', alias: ['cobajs'], cooldown: 8, desc: 'Coba kode JavaScript di sandbox', usage: '<kode>', async run(ctx) {
    await ctx.reply(await antre(() => jalankanJs(wajib(isiTeks(ctx), 'Contoh: .js [1,2,3].map(x=>x*2)'))));
  } }),
];
