/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/Channel/channel.js — baca info saluran WhatsApp dari link / kode / ID. Dipakai .setsaluran, .cekch, dan saluran resmi otomatis.
// Mencoba beberapa cara (bentuk argumen library berbeda-beda antar versi) dan MENYIMPAN pesan error aslinya, jadi kalau gagal kelihatan sebabnya.
export const channelCode = (s) => /whatsapp\.com\/channel\/([A-Za-z0-9_-]+)/i.exec(String(s || ''))?.[1] || (/^0029V[A-Za-z0-9_-]{8,}$/.test(String(s || '').trim()) ? String(s).trim() : '');
export const isNewsletterJid = (s) => /^\d+@newsletter$/.test(String(s || '').trim());

const tsToDate = (n) => { const v = Number(n); if (!v) return ''; const d = new Date((v < 1e12 ? v * 1000 : v)); return Number.isNaN(+d) ? '' : d.toISOString().slice(0, 10); };

/** Samakan bentuk metadata dari berbagai versi library. */
export function normMeta(m) {
  if (!m || typeof m !== 'object') return null;
  const t = m.thread_metadata || {};
  const pick = (...v) => v.find((x) => x !== undefined && x !== null && x !== '');
  const text = (x) => (x && typeof x === 'object' ? x.text : x);
  const id = pick(m.id, m.jid, m.newsletterJid);
  if (!id) return null;
  const pic = pick(m.picture?.url, m.picture?.directPath, m.picture?.direct_path, t.picture?.direct_path, t.preview?.direct_path);
  return {
    id: String(id),
    name: String(pick(text(m.name), text(t.name), '') || ''),
    desc: String(pick(text(m.description), text(t.description), '') || ''),
    subs: Number(pick(m.subscribers, m.subscribers_count, t.subscribers_count, 0)) || 0,
    verified: pick(m.verification, t.verification, ''),
    state: String(pick(m.state?.type, m.state, '') || ''),
    created: tsToDate(pick(m.creation_time, t.creation_time, m.creationTime)),
    invite: String(pick(m.invite, t.invite, '') || ''),
    muted: pick(m.mute, m.viewer_metadata?.mute, ''),
    role: String(pick(m.viewer_metadata?.role, m.role, '') || ''),
    picture: pic ? String(pic) : '',
  };
}

/** Ambil judul / deskripsi / foto dari halaman publik link saluran (tidak ada ID di sini, tapi berguna kalau metadata gagal). */
export async function webInfo(code) {
  if (!code) return null;
  try {
    const r = await fetch(`https://whatsapp.com/channel/${code}`, { headers: { 'user-agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36', 'accept-language': 'id,en;q=0.8' }, signal: AbortSignal.timeout(10_000) });
    if (!r.ok) return null;
    const html = await r.text();
    const og = (p) => { const m = new RegExp(`<meta[^>]+property=["']og:${p}["'][^>]+content=["']([^"']*)["']`, 'i').exec(html) || new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:${p}["']`, 'i').exec(html); return m ? m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'") : ''; };
    const out = { name: og('title'), desc: og('description'), image: og('image') };
    return out.name || out.desc ? out : null;
  } catch { return null; }
}

/**
 * input = link saluran | kode (0029V...) | 1203xxxx@newsletter. return { meta, code, errors[], web }.
 * meta null = tidak berhasil (errors berisi alasan tiap percobaan).
 */
export async function resolveChannel(sock, input, { withWeb = false } = {}) {
  const raw = String(input || '').trim();
  const code = channelCode(raw), jid = isNewsletterJid(raw) ? raw : '';
  const errors = [];
  const tries = [];
  if (typeof sock?.newsletterMetadata !== 'function') errors.push('library tidak punya newsletterMetadata');
  else if (jid) tries.push(['jid', jid]);
  else if (code) tries.push(['invite', code], ['invite', `https://whatsapp.com/channel/${code}`], ['INVITE', code]);
  let meta = null;
  const jsonBroken = () => errors.some((e) => /not valid JSON|Unexpected token/i.test(e));
  for (const [type, key] of tries) {
    try { meta = normMeta(await sock.newsletterMetadata(type, key)); if (meta) break; errors.push(`${type}: kosong`); }
    catch (e) { errors.push(`${type}: ${String(e?.message || e).slice(0, 120)}`); }
  }
  const web = withWeb || !meta ? await webInfo(code) : null;
  // Cadangan: library gagal mem-parse balasan WhatsApp ("is not valid JSON"). Kirim query mentah sendiri lalu ambil ID @newsletter dari balasannya.
  if (!meta && code && jsonBroken()) {
    const id = await rawNewsletterId(sock, code).catch((e) => { errors.push(`mentah: ${String(e?.message || e).slice(0, 100)}`); return ''; });
    if (id) meta = { id, name: web?.name || '', desc: web?.desc || '', subs: 0, verified: '', state: '', created: '', invite: code, muted: '', role: '', picture: '' };
  }
  if (meta && web) { meta.name ||= web.name; meta.desc ||= web.desc; }
  return { meta, code, errors, web };
}

const NODE_TEXT = (n) => (n == null ? '' : Buffer.isBuffer(n) || n instanceof Uint8Array ? Buffer.from(n).toString('latin1') : typeof n === 'string' ? n : Array.isArray(n) ? n.map(NODE_TEXT).join(' ') : typeof n === 'object' ? `${JSON.stringify(n.attrs || {})} ${NODE_TEXT(n.content)}` : String(n));
const META_QUERY_IDS = ['6620195908089573', '6563316087068696'];   // query_id metadata saluran (versi baru / lama)

/** Query mentah w:mex (tanpa JSON.parse milik library). Balasan dibaca sebagai teks biasa lalu dicari ID 1203xxxx. Return 'ID@newsletter' atau ''. */
async function rawNewsletterId(sock, code) {
  if (typeof sock?.query !== 'function') return '';
  const B = await import('../Core/wa.js');
  for (const qid of META_QUERY_IDS) {
    const res = await sock.query({
      tag: 'iq',
      attrs: { id: sock.generateMessageTag?.() || `mora-${Date.now()}`, type: 'get', to: B.S_WHATSAPP_NET || 's.whatsapp.net', xmlns: 'w:mex' },
      content: [{ tag: 'query', attrs: { query_id: qid }, content: Buffer.from(JSON.stringify({ variables: { fetch_creation_time: true, fetch_full_image: true, fetch_viewer_metadata: true, input: { key: code, type: 'INVITE', view_role: 'GUEST' } } }), 'utf-8') }],
    });
    const txt = NODE_TEXT(res);
    const m = /(?:^|[^0-9])(1203\d{10,16})(?:@newsletter)?/.exec(txt);
    if (m) return `${m[1]}@newsletter`;
  }
  return '';
}
