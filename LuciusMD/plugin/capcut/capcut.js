// Menu CapCut (dari Mora MD): cari + preview video, detail, render template
import fs from 'fs'
import path from 'path'
import cc, { CapcutError } from '../../lib/situs/CapCut/capcut.mjs'
import { _tm } from '../tools/tempmail.js'
import { mediaOf as cariMedia, downloadMedia } from '../../lib/inti/kit.js'
import { kartu, perintah, daftar } from '../../lib/pesan/tombol.js'
import { kolase } from '../../lib/pesan/cckolase.js'
import { db as data, save } from '../../lib/inti/database.js'
import { PATHS } from '../../lib/inti/paths.js'

const akun = (data.settings.capcutAkun ||= { session: '', email: '', userId: '', dibuat: 0 })
class Ramah extends Error {}
const num = (v) => Number(v || 0).toLocaleString('id-ID')
let prefixKini = '.'
const row = (a, b) => `⛧ ${a} · ${b}`
const card = (judul, baris) => [`♛ ${judul} ♛`, ...baris].join('\n')
const q = (b) => b.join('\n')
const info = (t) => `♛ ${t}`, ok = (t) => `✅ ${t}`
const aman = (fn) => async (ctx) => {
  prefixKini = ctx.prefix
  try { await fn(ctx) } catch (e) {
    if (!(e instanceof Ramah)) console.log('[CAPCUT]', e?.message || e)
    await ctx.fail(`♛ ${e instanceof Ramah ? e.message : 'CapCut bermasalah, coba lagi.'}`)
  }
}
const MAX_MEDIA = 10;
const TTL = 30 * 60_000;
const pending = new Map();   // pengirim -> { files: [path], t }
const rendering = new Set(); // pengirim yang sedang render (satu per orang)
const MAX_RENDER = 2;        // render bersamaan maksimal (berat & lama)
const who = (ctx) => String(ctx.senderPn || ctx.sender).split('@')[0];
const ID_RE = /^\d{12,25}$/;

// ─── pesan galat yang ramah ───
function friendly(e, apa = 'CapCut') {
  if (e instanceof Ramah) return e;
  console.log('[CAPCUT]', e?.code || '', String(e?.stack || e?.message || e).slice(0, 400));
  const code = String(e?.code ?? ''), msg = String(e?.message || '');
  if (e instanceof CapcutError) {
    if (code === 'NOT_FOUND') return new Ramah('Template tidak ditemukan / sudah tidak tersedia.');
    if (code === '1033' || /too\s*(many|frequent)|rate/i.test(msg)) return new Ramah(`${apa} membatasi permintaan. Tunggu beberapa menit lalu coba lagi.`);
    if (code === 'FFMPEG_MISSING') return new Ramah('ffmpeg belum terpasang di server bot.');
    if (code === 'RENDER_TIMEOUT') return new Ramah('Render terlalu lama (server CapCut sibuk). Coba lagi nanti.');
    if (code === 'RENDER_CREATE_ERROR' || code === 'RENDER_ERROR') return new Ramah('Server CapCut gagal merender template ini. Coba template lain atau ulangi sebentar lagi.');
    if (code === 'NO_SLOTS') return new Ramah('Template ini tidak punya slot foto/video yang bisa diganti, jadi tidak dirender. Coba template lain.');
    if (code === 'NETWORK_ERROR') return new Ramah(`Tidak bisa menghubungi ${apa}. Coba lagi sebentar lagi.`);
  }
  if (/timeout|aborted/i.test(`${e?.name} ${msg}`)) return new Ramah(`${apa} tidak merespons (timeout). Coba lagi.`);
  return new Ramah(`${apa} bermasalah: ${msg.slice(0, 100) || 'tidak diketahui'}`);
}

// ─── tempmail bot sendiri (fitur .tempmail) untuk menerima kode verifikasi CapCut ───
const jeda = (ms) => new Promise((r) => setTimeout(r, ms));
const enam = (v) => String(v || '').match(/(?<![\d#])\d{6}(?!\d)/)?.[0];
const tempmailBot = {
  create: async () => { const d = await _tm.panggil('POST', '/email/create/ApiTempail'); return { address: String(d.email).toLowerCase(), token: d.email_token } },
  waitCode: async ({ address, token }, { timeoutMs = 120_000, intervalMs = 5000 } = {}) => {
    const batas = Date.now() + timeoutMs
    while (Date.now() < batas) {
      await jeda(intervalMs)
      try {
        const d = await _tm.panggil('GET', `/messages/${encodeURIComponent(token)}/ApiTempail`)
        for (const x of d.messages || []) {
          let code = enam(x.subject)
          if (!code) {
            const isi = await _tm.panggil('GET', `/message/${encodeURIComponent(x.id)}/ApiTempail`)
            code = enam(String((Array.isArray(isi) ? isi[0] : isi)?.content || '').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]*>/g, ' '))
          }
          if (code) return { code }
        }
      } catch {}
    }
    throw new Ramah(`Kode verifikasi CapCut belum masuk ke ${address}. Coba lagi beberapa menit lagi.`)
  }
}

// ─── akun CapCut bot (satu akun dipakai bersama, dibuat otomatis) ───
let regLock = null, lastOk = 0;
async function daftarBaru() {
  if (regLock) return regLock;
  regLock = (async () => {
    const r = await cc.registerWithTempMail({ mail: tempmailBot });
    if (!r?.session) throw new Ramah('Gagal membuat akun CapCut otomatis. Coba lagi nanti (batas kirim kode ±3x per 10 menit).');
    akun.session = r.session; akun.email = r.inbox?.address || ''; akun.userId = r.user?.userId || ''; akun.dibuat = Date.now();
    save(); lastOk = Date.now();
    return akun.session;
  })().finally(() => { regLock = null; });
  return regLock;
}
/** Sesi siap pakai: pakai yang tersimpan kalau masih valid, kalau tidak buat akun baru. */
async function sesi() {
  if (akun.session) {
    if (Date.now() - lastOk < 10 * 60_000) return akun.session;
    try { const i = await cc.accountInfo(akun.session); if (i?.userId) { lastOk = Date.now(); return akun.session; } } catch (e) { if (e?.code === 'NETWORK_ERROR') throw e; }
  }
  return daftarBaru();
}

// ─── daftar media sementara ───
const dirOf = (id) => path.join(PATHS.cache, 'capcut', String(id).replace(/[^\w.-]/g, '_'));
function bersihkan(id) { const p = pending.get(id); if (p) { try { fs.rmSync(dirOf(id), { recursive: true, force: true }); } catch {} pending.delete(id); } }
setInterval(() => { for (const [id, p] of pending) if (Date.now() - p.t > TTL) bersihkan(id); }, 5 * 60_000).unref();

const extOf = (med) => (med.kind === 'image' ? (/png/i.test(med.mimetype) ? '.png' : /webp/i.test(med.mimetype) ? '.webp' : '.jpg') : '.mp4');
function simpan(id, med, nama) {
  const dir = dirOf(id); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, `${nama}${extOf(med)}`); fs.writeFileSync(f, med.buffer); return f;
}
async function ambilMedia(ctx) {
  const found = cariMedia(ctx.m, ['imageMessage', 'videoMessage'])
  if (!found) return null
  const buffer = await downloadMedia(ctx.sock, found)
  if (!buffer?.length) throw new Ramah('Gagal mengunduh media. Coba kirim ulang.')
  if (buffer.length > 40 * 1024 * 1024) throw new Ramah('Media terlalu besar (maks 40 MB).')
  return { buffer, kind: found.type === 'imageMessage' ? 'image' : 'video', mimetype: found.node.mimetype || '' }
}

const detik = (v) => { const n = Number(v) || 0; return n > 100_000 ? n / 1e6 : n > 600 ? n / 1000 : n; };   // API memberi mikrodetik / milidetik / detik
const dur = (v) => { const s = detik(v); return s > 0 ? `${s >= 100 ? Math.round(s) : s.toFixed(1)} dtk` : '-'; };
const s1 = (v) => String(v ?? '').replace(/\s+/g, ' ').trim() || '-';
const cut = (v, n) => (String(v).length > n ? `${String(v).slice(0, n - 1)}…` : String(v));

const PER = 25   // template per halaman
const PERINGATAN = '(hasil render bisa agak beda dari contoh)'

async function cariTemplate(ctx) {
  const toks = (ctx.text || '').trim().split(/\s+/).filter(Boolean)
  let page = 1
  if (toks.length > 1 && /^\d{1,2}$/.test(toks[toks.length - 1])) page = Math.min(10, Math.max(1, Number(toks.pop())))
  const kata = toks.join(' ')
  if (!kata) return null
  // API bisa memberi kurang dari 25 sekali minta, jadi dikumpulkan sampai cukup
  const semua = new Map()
  let cursor = 0, lagi = true
  try {
    for (let i = 0; i < 40 && lagi && semua.size <= page * PER; i++) {
      const h = await cc.searchTemplates(kata, { count: PER, cursor })
      for (const t of h.items || []) if (t.id) semua.set(t.id, t)
      lagi = h.hasMore && h.nextCursor && h.nextCursor !== cursor
      cursor = h.nextCursor ?? 0
    }
  } catch (e) { throw friendly(e) }
  const list = [...semua.values()].slice((page - 1) * PER, page * PER)
  if (!list.length) throw new Ramah(page > 1 ? `Tidak ada halaman ${page} untuk "${cut(kata, 30)}".` : `Template "${cut(kata, 30)}" tidak ditemukan.`)
  return { kata, page, list, more: semua.size > page * PER || lagi }
}

/** 1 pesan kolase thumbnail bernomor + tombol pilih (tanpa tombol salin) */
async function tampilKolase(ctx, { kata, page, list, more }) {
  const image = await kolase(list)
  const rows = list.map((t, i) => ({ header: '', title: cut(`${i + 1}. ${s1(t.title)}`, 24), description: `${num(t.usageAmount)} pakai · ${dur(t.duration)}`, id: `cmd:ccinfo ${t.id}` }))
  const teks = [`♛ CAPCUT · ${cut(kata, 30)} · hal ${page} ♛`, `${list.length} template. Pilih nomornya di tombol bawah.`, PERINGATAN].join('\n')
  await kartu(ctx, teks, [daftar('🎬 Pilih Template', rows), ...(more ? [perintah('➡️ Halaman Berikut', `ccsearch ${kata} ${page + 1}`)] : [])], { image })
}

const cari = (tampil) => aman(async (ctx) => {
  const p = prefixKini
  if (!(ctx.text || '').trim()) return ctx.reply(card('CAPCUT', ['✂️ Cari template CapCut', PERINGATAN, '', row('Cari', `${p}ccsearch <kata> [halaman]`), row('Detail', `${p}ccinfo <id>`), row('Render', `${p}ccrender <id>  (balas foto / pakai ${p}ccadd)`), '', `◈ Contoh: ${p}ccsearch jj sad`]))
  await tampil(ctx, await cariTemplate(ctx))
})

/** tampilkan persen di kartu proses; diedit paling sering tiap 2,5 detik */
function penampilPersen(ctx) {
  let akhir = 0, lalu = 0, kartuP = ctx.card
  return (persen, tahap) => {
    const n = Math.max(akhir, Math.min(100, Math.round(persen)))
    if (n === akhir || (n < 100 && Date.now() - lalu < 2500)) return
    akhir = n; lalu = Date.now()
    const isi = Math.round(n / 10)
    kartuP?.edit(`> ⏳ Render CapCut ${n}%\n> ${'▰'.repeat(isi)}${'▱'.repeat(10 - isi)}\n> ${tahap}`)
  }
}

const daftarCc = [
  {
    name: 'ccsearch', aliases: ['cctemplate', 'cccari', 'ccgeser', 'cccarousel'], slow: true, cooldown: 15,
    desc: 'Cari template CapCut (25 per halaman, kolase)', usage: '<kata> [halaman]',
    run: cari(tampilKolase),
  },
  {
    name: 'ccinfo', aliases: ['ccdetail'], slow: true, cooldown: 8,
    desc: 'Detail template CapCut + video contoh', usage: '<id template>',
    run: aman(async (ctx) => {
      const p = prefixKini;
      const id = (ctx.args[0] || '').replace(/\D/g, '');
      if (!ID_RE.test(id)) throw new Ramah(`Tulis ID template-nya. Cari dulu: ${p}ccsearch <kata>`);
      
      let t;
      try { t = (await cc.getTemplate(id)).template; } catch (e) { throw friendly(e); }
      let butuh = null;   // jumlah foto/video yang dibutuhkan (diambil dari draft template, boleh gagal)
      try {
        const { draft, zip } = await cc.getTemplateDraft(id);
        butuh = cc.countSlots(draft, cc.unzip(zip));
      } catch (e) { console.log('[CAPCUT] hitung slot gagal:', e?.message); }
      const caption = card('TEMPLATE CAPCUT', [
        `✂️ ${s1(t.title)}`, row('ID', t.id), row('Pembuat', s1(t.author?.name)), row('Durasi', dur(t.duration)),
        row('Dipakai', `${num(t.usageAmount)}x`), row('Suka', num(t.likeCount)), row('Ditonton', num(t.playAmount)),
        row('Butuh media', butuh ? `${butuh} foto/video` : 'tidak diketahui'),
        '', '◈ Cara pakai', `◇ ${p}ccadd (balas foto/video)  — ulangi sesuai kebutuhan`, `◇ ${p}ccrender ${t.id}`, `◇ atau balas 1 foto: ${p}ccrender ${t.id}`,
      ]);
      let sent = false;
      if (t.video) sent = await ctx.sock.sendMessage(ctx.from, { video: { url: t.video }, mimetype: 'video/mp4', caption }, { quoted: ctx.m }).then(() => true, () => false);
      if (!sent && t.cover) sent = await ctx.sock.sendMessage(ctx.from, { image: { url: t.cover }, caption }, { quoted: ctx.m }).then(() => true, () => false);
      if (!sent) await ctx.reply(caption);
      await kartu(ctx, `◇ ID : ${t.id}\n✧ Balas foto dengan ${p}ccrender ${t.id}`, [perintah('🎬 Render', `ccrender ${t.id}`)]);
      
    }),
  },
  {
    name: 'ccadd', aliases: ['ccfoto'], cooldown: 2,
    desc: 'Tambah foto/video ke daftar render CapCut (balas media)', usage: '(balas foto / video)',
    run: aman(async (ctx) => {
      const p = prefixKini, id = who(ctx);
      const med = await ambilMedia(ctx);
      if (!med) return ctx.reply(info(`Balas foto / video dengan ${p}ccadd. Maksimal ${MAX_MEDIA} media. Lalu ${p}ccrender <id>.`));
      let d = pending.get(id);
      if (d && Date.now() - d.t > TTL) { bersihkan(id); d = null; }
      if (!d) { d = { files: [], t: Date.now() }; pending.set(id, d); }
      if (d.files.length >= MAX_MEDIA) throw new Ramah(`Daftar sudah penuh (${MAX_MEDIA}). Pakai ${p}ccreset untuk mengosongkan.`);
      d.files.push(simpan(id, med, `m${Date.now()}-${d.files.length + 1}`)); d.t = Date.now();
      await ctx.reply(ok(`Media ke-${d.files.length} ditambahkan. Total: ${d.files.length}/${MAX_MEDIA}. Lanjut ${p}ccadd atau ${p}ccrender <id>.`));
    }),
  },
  {
    name: 'ccreset', aliases: ['ccclear'], desc: 'Kosongkan daftar media render CapCut',
    run: aman(async (ctx) => { const id = who(ctx), n = pending.get(id)?.files.length || 0; bersihkan(id); await ctx.reply(ok(n ? `Daftar media dikosongkan (${n} media).` : 'Daftar media memang kosong.')); }),
  },
  {
    name: 'ccrender', aliases: ['ccbuat', 'ccpakai'], slow: true, cooldown: 30,
        desc: 'Render template CapCut pakai foto/video kamu', usage: '<id template>',
    run: aman(async (ctx) => {
      const p = prefixKini, me = who(ctx);
      const tid = (ctx.args[0] || '').replace(/\D/g, '');
      if (!ID_RE.test(tid)) throw new Ramah(`Tulis ID template-nya. Cari dulu: ${p}ccsearch <kata>`);
      if (rendering.has(me)) throw new Ramah('Render sebelumnya masih berjalan. Tunggu selesai dulu.');
      let d = pending.get(me); if (d && Date.now() - d.t > TTL) { bersihkan(me); d = null; }
      const files = [...(d?.files || [])];
      const med = await ambilMedia(ctx);
      if (med) { if (files.length >= MAX_MEDIA) files.pop(); files.push(simpan(me, med, `r${Date.now()}`)); }
      if (!files.length) throw new Ramah(`Belum ada media. Balas foto/video dengan ${p}ccrender ${tid}, atau tambah dulu pakai ${p}ccadd.`);
      if (rendering.size >= MAX_RENDER) throw new Ramah('Render CapCut sedang penuh (2 antrean). Coba lagi beberapa menit lagi.');
      rendering.add(me); 
      const out = path.join(dirOf(me), `hasil-${Date.now()}.mp4`);
      const persen = penampilPersen(ctx)
      try {
        persen(1, 'Menyiapkan akun')
        const session = await sesi().catch((e) => { throw friendly(e); });
        const r = await cc.renderCloudTemplate(tid, files, { session, output: out, timeoutMs: 8 * 60_000, onProgress: persen }).catch((e) => { throw friendly(e); });
        const video = fs.readFileSync(r.output || out);
        persen(100, 'Selesai, mengirim video');
        const caption = card('CAPCUT', ['✅ Template selesai dirender', row('Template', tid), row('Durasi', `${Math.round(r.durationSec || 0)} dtk`), row('Media dikirim', `${files.length}`), row('Slot diganti', `${r.slotGroups ?? '-'} (${r.segmentCount ?? '-'} segmen)`), row('Resolusi', r.canvas ? `${r.canvas.width}x${r.canvas.height}` : '-'), ...(r.slotGroups && files.length < r.slotGroups ? ['', `◈ Template butuh ${r.slotGroups} media, kamu kirim ${files.length} — media diulang.`] : []), '', '◈ Hasil memuat watermark kecil CapCut (akun gratis)']);
                await ctx.sock.sendMessage(ctx.from, { video, mimetype: 'video/mp4', caption }, { quoted: ctx.m });
        
      } catch (e) { throw e instanceof Ramah ? e : friendly(e); }
      finally { rendering.delete(me); bersihkan(me); }
    }),
  },
  {
    name: 'ccakun', ownerOnly: true, desc: 'Akun CapCut bot (owner)', usage: 'status | baru | set <sessionid> | login <email> <sandi>',
    run: aman(async (ctx) => {
      const p = prefixKini, sub = (ctx.args[0] || 'status').toLowerCase();
      const mask = (v) => (v ? `${String(v).slice(0, 14)}…${String(v).slice(-4)}` : '-');
      if (sub === 'status') {
        let valid = '-';
        if (akun.session) { try { valid = (await cc.accountInfo(akun.session))?.userId ? 'valid ✅' : 'tidak valid ❌'; } catch (e) { valid = `gagal cek (${String(e.message).slice(0, 30)})`; } }
        return ctx.reply(card('AKUN CAPCUT', [row('Email', akun.email || '-'), row('User ID', akun.userId || '-'), row('Sesi', mask(akun.session)), row('Status', valid), row('Dibuat', akun.dibuat ? new Date(akun.dibuat).toLocaleString('id-ID') : '-'), '', `◈ ${p}ccakun baru · ${p}ccakun set <sessionid> · ${p}ccakun login <email> <sandi>`]));
      }
      if (sub === 'baru') {  try { await daftarBaru(); } catch (e) { throw friendly(e); }  return ctx.reply(ok(`Akun baru dibuat: ${akun.email}`)); }
      if (sub === 'set') {
        const v = (ctx.args[1] || '').trim();
        if (v.length < 16) throw new Ramah(`Format: ${p}ccakun set <sessionid>`);
        const s = v.startsWith('sessionid=') ? v : `sessionid=${v}`;
        let i; try { i = await cc.accountInfo(s); } catch (e) { throw friendly(e); }
        if (!i?.userId) throw new Ramah('Sesi tidak valid.');
        akun.session = s; akun.email = i.email || akun.email; akun.userId = i.userId; akun.dibuat = Date.now(); save(); lastOk = Date.now();
        return ctx.reply(ok(`Sesi disimpan (user ${i.userId}). Hapus pesanmu yang berisi sessionid tadi.`));
      }
      if (sub === 'login') {
        const [, email, pw] = ctx.args;
        if (!email || !pw) throw new Ramah(`Format: ${p}ccakun login <email> <sandi>`);
        let r; try { r = await cc.login(email, pw); } catch (e) { throw friendly(e); }
        if (!r?.session) throw new Ramah('Login gagal: email / sandi salah.');
        akun.session = r.session; akun.email = email; akun.userId = r.user?.userId || ''; akun.dibuat = Date.now(); save(); lastOk = Date.now();
        return ctx.reply(ok(`Login berhasil sebagai ${email}. Hapus pesanmu yang berisi sandi tadi.`));
      }
      throw new Ramah(`Pilihan: status | baru | set | login. Contoh: ${p}ccakun baru`);
    }),
  },
];

const menuCc = {
  name: 'capcut', aliases: ['cct', 'templatecapcut'], desc: 'Menu CapCut', hide: true,
  run: aman((ctx) => ctx.reply(card('MENU CAPCUT', [PERINGATAN, '', ...daftarCc.map((c) => `⛧ ${ctx.prefix}${c.name}${c.usage ? ` ${c.usage}` : ''}`)])))
}
export default [...daftarCc, menuCc]
