/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
// Library/AI/aichain.js — rantai penyedia AI untuk Mora (v2.0.52).
//   Gemini web -> ChatGPT (Theresav) -> DeepSeek -> Claude -> Gemini (Theresav) -> scrape situs gratis.
//   Bila satu penyedia MENOLAK (kalimat "tidak bisa menjawab / setelan keamanan"), kosong, atau error, lanjut ke penyedia berikutnya.
//   Bila semua menolak, balas kalimat Mora singkat (bukan pesan penolakan mentah).
import { tanyaBaru } from './gemini.js';
import { apiGet, apiKey, pickField } from '../Musik/theresav.js';
import { scrapeChat } from './gptweb.js';

export const hooks = { providers: null, now: () => Date.now() };   // hanya untuk tes offline

/** Kalimat penolakan khas model AI (Gemini / GPT / Claude / DeepSeek) dalam bahasa Indonesia & Inggris */
const REFUSAL = [
  /(?:saya|aku|gue)\s+(?:tidak|nggak|gak|ga|belum)\s+(?:bisa|dapat|mampu|boleh)\s+(?:menjawab|membantu|memenuhi|melanjutkan|menanggapi|mengabulkan|membuat|menulis|memberikan)/i,
  /(?:maaf|sorry)[^.\n]{0,40}(?:saya|aku)\s+(?:tidak|nggak|gak)\s+(?:bisa|dapat)/i,
  /(?:ketentuan|kebijakan|pedoman|aturan)\s+(?:pada\s+|di\s+)?(?:setelan\s+)?keamanan/i,
  /setelan\s+keamanan/i,
  /(?:filter|sistem|aturan|batasan)\s+(?:keamanan|pengaman|konten|keselamatan)/i,
  /memicu\s+(?:filter|sistem|aturan|batasan|kebijakan)/i,
  /(?:mencoba|coba|bahas|tanyakan|bertanya)\s+(?:tentang\s+)?topik\s+(?:yang\s+)?lain/i,
  /(?:ingin|pengen|mau|siap)\s+(?:sekali\s+)?membantu[^.\n]{0,60}(?:tetapi|tapi|namun)/i,
  /(?:tidak|nggak|gak|ga)\s+(?:dapat|bisa|mampu)\s+(?:memproses|menanggapi|melayani|merespons|merespon)/i,
  /(?:pertanyaan|permintaan|pesan|topik)\s+(?:ini|itu|kamu|anda|tersebut)\s+(?:melanggar|memicu|bertentangan|tidak\s+sesuai|di\s+luar)/i,
  /\bi(?:'m| am)\s+(?:not\s+able|unable)\s+to\b/i,
  /\bi\s+(?:can(?:'|no)t|cannot)\s+(?:help|assist)\s+with\s+(?:that|this)\b/i,
  /\btriggers?\s+(?:my\s+)?(?:safety|content)\s+(?:filter|settings|policies)/i,
  /(?:melanggar|bertentangan\s+dengan)\s+(?:kebijakan|pedoman|ketentuan)/i,
  /\bas an ai\b|\bas a language model\b/i,
  /\bi(?:'m| am)? (?:sorry|unable)[^.\n]{0,40}(?:can(?:'|no)t|unable|not able)\b/i,
  /\bi (?:can(?:'|no)t|won'?t|am unable to|'m unable to|am not able to) (?:help|assist|comply|answer|provide|continue|respond|fulfill)/i,
  /\bagainst (?:my|our) (?:guidelines|policy|policies|safety)/i,
  /\bsafety (?:guidelines|settings|policies)\b/i,
  /pemeriksaan\s+(?:keamanan|keselamatan|konten)/i,
  /(?:tidak|nggak|gak|ga)\s+(?:mengizinkan|membolehkan|memperbolehkan|diizinkan|dibolehkan)\s+(?:saya|aku)/i,
  /(?:selalu\s+)?berusaha\s+(?:untuk\s+)?membantu[^.\n]{0,60}(?:tetapi|tapi|namun)/i,
  /(?:saya|aku)\s+bisa\s+(?:mencoba\s+)?(?:membantu|bantu)\s+(?:dengan\s+)?(?:pertanyaan|hal|topik)\s+lain/i,
  /(?:kalau|jika|bila)\s+(?:kamu|anda)\s+(?:punya|ada)\s+(?:pertanyaan|permintaan)\s+lain/i,
  /(?:tidak|nggak|gak|ga)\s+(?:dapat|bisa)\s+(?:menjawab|menanggapi)\s+(?:pertanyaan|permintaan|pesan)\s+(?:ini|itu)/i,
];
/** Penolakan selalu pendek; jawaban panjang yang kebetulan memuat frasa itu tidak dianggap penolakan. */
export function isRefusal(t) {
  const s = String(t || '').trim();
  if (!s) return false;
  if (s.length > 420) return false;
  return REFUSAL.some((re) => re.test(s));
}

const PROVIDER_MS = process.env.MORA_TEST ? 400 : 30_000;
const withTimeout = (p, ms, name) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${name} terlalu lama`)), ms))]);
const KEYS = ['result', 'answer', 'response', 'reply', 'output', 'text', 'content', 'message', 'data'];
/** Ambil teks jawaban dari JSON bentuk bebas (versi ringan, tanpa dependensi media) */
export function answerOf(json, depth = 0) {
  if (typeof json === 'string') return json.trim();
  if (!json || typeof json !== 'object' || depth > 4) return '';
  for (const k of KEYS) {
    if (!(k in json)) continue;
    const v = json[k];
    if (typeof v === 'string' && v.trim() && !/^https?:\/\/\S+$/.test(v.trim())) return v.trim();
    if (v && typeof v === 'object') { const r = answerOf(v, depth + 1); if (r) return r; }
  }
  return pickField(json, KEYS) || '';
}
/** Penyedia berbasis GET punya batas panjang URL: potong bagian tengah (kepala = persona, ekor = pesan sekarang). */
export const fit = (t, max = 3200) => (t.length <= max ? t : `${t.slice(0, Math.floor(max * 0.4))}\n…\n${t.slice(-Math.floor(max * 0.6))}`);
const viaTheresav = (path, params) => async () => answerOf((await apiGet(path, params, PROVIDER_MS)) ?.json ?? '');

/** Daftar penyedia berurutan. Penyedia Theresav dilewati bila API key kosong. */
export function providers(prompt) {
  if (hooks.providers) return hooks.providers(prompt);
  const hasKey = !!apiKey();
  const list = [{ name: 'gemini', run: () => tanyaBaru(prompt) }];
  if (hasKey) {
    list.push(
      { name: 'chatgpt', run: viaTheresav('/api/ai/chatgpt', { prompt: fit(prompt) }) },
      { name: 'deepseek', run: viaTheresav('/api/ai/deepseek/v4', { text: fit(prompt) }) },
      { name: 'claude', run: viaTheresav('/api/ai/claude', { text: fit(prompt) }) },
      { name: 'gemini-api', run: viaTheresav('/api/ai/gemini', { prompt: fit(prompt) }) },
    );
  }
  list.push({ name: 'scrape', run: async () => (await scrapeChat(fit(prompt, 3500), { limit: 4, budgetMs: PROVIDER_MS - 2000 })).text });
  return list;
}

export const status = { lastOk: 0, lastSource: '', lastErr: '', refused: [] };
const clean = (t) => String(t || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
const looksBroken = (t) => t.length < 2 || /just a moment|checking your browser|enable javascript|_cf_chl|<\/?(html|body|script)\b/i.test(t) || (t.length < 300 && /rate.?limit|invalid api.?key|unauthorized|quota|exceeds?\s+\d+\s*characters/i.test(t));

/** Tanya AI lewat rantai. return { text, source, refusedBy[] }. Melempar error hanya bila SEMUA penyedia gagal (bukan menolak). */
export async function tanyaRantai(prompt, { onlyIfAllFail = false } = {}) {
  const errors = [], refusedBy = [];
  for (const p of providers(prompt)) {
    try {
      const t = clean(await withTimeout(p.run(), PROVIDER_MS + 1000, p.name));
      if (looksBroken(t)) { errors.push(`${p.name}: kosong`); continue; }
      if (isRefusal(t)) { refusedBy.push(p.name); console.log(`[MORA-AI] ${p.name} menolak -> coba penyedia lain`); continue; }
      status.lastOk = hooks.now(); status.lastSource = p.name; status.refused = refusedBy;
      return { text: t, source: p.name, refusedBy };
    } catch (e) {
      errors.push(`${p.name}: ${String(e?.message || e).slice(0, 50)}`);
    }
  }
  status.lastErr = [...refusedBy.map((n) => `${n}: menolak`), ...errors].join('; '); status.refused = refusedBy;
  if (refusedBy.length && !onlyIfAllFail) return { text: '', source: '', refusedBy, allRefused: true };
  throw new Error(`Semua penyedia AI gagal (${status.lastErr})`);
}

/**
 * Tanya dengan tangga percobaan: tiap tingkat = prompt yang makin "aman" (persona lebih lembut, makian disamarkan).
 * Berhenti di tingkat pertama yang tidak ditolak. prompts = [string | () => string]. return { text, allRefused }.
 */
export async function tanyaBertingkat(prompts) {
  let last = { text: '', allRefused: true, refusedBy: [] };
  for (const p of prompts) {
    const prompt = typeof p === 'function' ? p() : p;
    if (!prompt) continue;
    const r = await tanyaRantai(prompt);
    if (r.text) return r;
    last = r;
  }
  return last;
}

/** Pengganti tanyaBaru: kembalikan teks jawaban; bila semua menolak, kembalikan '' (pemanggil memilih kalimat cadangan). */
export async function tanyaAman(prompt) {
  const r = await tanyaRantai(prompt);
  return r.text;
}

/** Kalimat Mora bila SEMUA penyedia menolak — tetap berkarakter, tanpa pesan "setelan keamanan". */
const LOLOS = {
  dry: ['hm?', '??', 'hah', 'apa tuh', 'ulang dong', 'maksudnya?'],
  toxic: ['Hah? Ngomong apaan sih kamu, yang jelas dikit dong 🙄', 'Otak aku lagi loading, ulang lagi coba 😤', 'Bentar, aku lagi mager mikir. Ulang aja chat kamu 💢', 'Hadeh, ulangin dah. Aku kagak nangkep 🙄'],
  biasa: ['Hmm, aku kurang nangkep nih. Coba ulangi dengan kata lain ya 😊', 'Bentar ya, aku lagi agak lemot. Coba kirim lagi 🙏'],
};
// LOLOS: kunci dry = jutek, biasa = ceria
export const lolosLine = (mode = 'ceria', rnd = Math.random) => { const a = LOLOS[mode === 'biasa' || mode === 'ceria' ? 'biasa' : mode === 'toxic' || mode === 'sarkas' ? 'toxic' : 'dry'];  return a[Math.floor(rnd() * a.length)]; };

/**
 * Tanya BEBERAPA MODEL sekaligus untuk tugas yang jawabannya bisa divalidasi (mis. memilih perintah bot).
 * Penyedia pertama jalan duluan; bila belum menjawab dalam hedgeMs (atau gagal / ditolak / jawabannya tidak lolos validate),
 * penyedia berikutnya ikut jalan PARALEL. Jawaban pertama yang lolos validate menang. return { value, source, tried[] } atau null.
 * validate(text) -> nilai (truthy) bila jawaban dipahami, atau falsy bila tidak.
 */
export async function tanyaValid(prompt, validate, { hedgeMs = 3500, max = 3 } = {}) {
  const list = providers(prompt).slice(0, max);
  const tried = [];
  return new Promise((resolve) => {
    let done = false, started = 0, finished = 0;
    const finish = (v) => { if (done) return; done = true; resolve(v); };
    const startNext = () => {
      if (done || started >= list.length) return;
      const p = list[started++];
      tried.push(p.name);
      if (started < list.length) setTimeout(startNext, hedgeMs).unref?.();
      withTimeout(p.run(), PROVIDER_MS + 1000, p.name)
        .then((raw) => {
          const t = clean(raw);
          if (looksBroken(t) || isRefusal(t)) return;
          const value = validate(t);
          if (value) finish({ value, source: p.name, tried: [...tried] });
        })
        .catch(() => {})
        .finally(() => { finished++; if (!done) { if (finished >= started && started < list.length) startNext(); if (finished >= list.length) finish(null); } });
    };
    startNext();
  });
}
