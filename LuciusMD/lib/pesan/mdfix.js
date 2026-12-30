// Library/AI/mdfix.js — memperbaiki markdown jawaban AI yang berantakan SEBELUM dikirim sebagai AI Rich:
//   · tabel dengan baris kosong di antara baris / pemisah rusak ("|---|||") / jumlah kolom tidak sama / baris kembar  -> tabel valid
//   · kalimat yang tercetak dua kali berturut-turut (jawaban API "gagap") -> satu kali
// Tabel yang rusak tadinya jatuh jadi teks mentah penuh tanda "|"; sekarang jadi kartu tabel yang bisa diketuk & digeser.

const isRow = (l) => /^\s*\|/.test(l) && (l.match(/\|/g) || []).length >= 2;
const cells = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim());
const isSep = (cs) => cs.some((c) => /^:?-{1,}:?$/.test(c)) && cs.every((c) => c === '' || /^:?-{1,}:?$/.test(c));
const esc = (c) => String(c).replace(/\|/g, '\\|');

function tulisTabel(rows) {
  if (rows.length < 2) return rows;
  const parsed = rows.map(cells).filter((cs) => !isSep(cs));
  if (parsed.length < 2) return rows;
  const kosong = (c) => c === '' || /^[-–—]+$/.test(c);
  let h = parsed[0]; while (h.length > 2 && kosong(h[h.length - 1])) h = h.slice(0, -1);   // kolom ekor kosong / "-" di header dibuang
  const n = Math.max(2, h.length);
  const fit = (cs) => {
    if (cs.length <= n) return [...cs, ...Array(n - cs.length).fill('')];
    const sisa = cs.slice(n);   // kelebihan kolom: dibuang bila kosong / "-", kalau berisi digabung ke kolom terakhir
    return sisa.every(kosong) ? cs.slice(0, n) : [...cs.slice(0, n - 1), [cs[n - 1], ...sisa].filter((c) => !kosong(c)).join(' | ')];
  };
  const seen = new Set(), body = [];
  for (const cs of parsed.slice(1).map(fit)) {
    const k = cs.join('\u0001');
    if (seen.has(k) || cs.every((c) => c === '')) continue;
    seen.add(k); body.push(cs);
  }
  const line = (cs) => `| ${cs.map(esc).join(' | ')} |`;
  return [line(fit(parsed[0])), `| ${Array(n).fill('---').join(' | ')} |`, ...body.map(line)];
}

/** Rapikan semua tabel pipa di luar blok kode. */
export function perbaikiTabel(md) {
  // baris tabel yang menempel dipisah garis miring terbalik ("... \ | Baris berikut |") -> pecah jadi baris baru
  const src = String(md ?? '').replace(/(\|[^\n|]*)\s\\\s*\|(?=\s*[^\s|])/g, '$1|\n|');
  if (!src.includes('|')) return src;
  const lines = src.split('\n'), out = [];
  let fence = false;
  for (let i = 0; i < lines.length;) {
    const ln = lines[i];
    if (/^\s*```/.test(ln)) { fence = !fence; out.push(ln); i++; continue; }
    if (fence || !isRow(ln)) { out.push(ln); i++; continue; }
    const rows = []; let j = i;
    while (j < lines.length) {
      if (isRow(lines[j])) { rows.push(lines[j]); j++; continue; }
      if (!lines[j].trim()) {   // baris kosong di tengah tabel: lewati bila setelahnya masih baris tabel
        let k = j; while (k < lines.length && !lines[k].trim()) k++;
        if (k < lines.length && isRow(lines[k])) { j = k; continue; }
      }
      break;
    }
    out.push(...tulisTabel(rows)); i = j;
  }
  return out.join('\n');
}

/** "kalimat panjang kalimat panjang" -> "kalimat panjang" (hanya teks biasa, minimal 25 karakter berulang). */
export function hapusUlangan(md) {
  let fence = false;
  return String(md ?? '').split('\n').map((l) => {
    if (/^\s*```/.test(l)) { fence = !fence; return l; }
    if (fence || isRow(l)) return l;
    return l.replace(/(\S.{24,}?)\s*\1/g, '$1');
  }).join('\n');
}

export const perbaikiJawaban = (md) => hapusUlangan(perbaikiTabel(md));
