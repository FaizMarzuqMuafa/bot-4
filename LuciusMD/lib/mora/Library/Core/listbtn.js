/*
 * Lucius MD - Zammsdev | Copyright (c) 2026 Zammsdev. All rights reserved.
 * Dilindungi lisensi "Lucius MD - Zammsdev" (lihat file LICENSE).
 * PERINGATAN: dilarang menyalin, menyebarkan, menjual, atau memodifikasi
 * file ini tanpa izin tertulis dari Zammsdev. Minta izin dulu.
 */
import { moraStyle } from '../Menu/style.js';

/**
 * Pengirim tombol "terpisah di bawah gelembung" (format buttonsMessage, sama seperti .menu lokasi).
 * buttons = [{ name: 'quick_reply'|'cta_url'|'cta_copy'|'single_select', params }]. Header opsional: image / video (Buffer) -> kartu bergambar.
 * Tombol balasan cepat tetap berisi id "cmd:<perintah>" jadi penanganan tekan tombol tidak berubah. Gagal -> return false (pemanggil pakai cadangan).
 */
export async function sendBelow(sock, jid, { text, footer = '', buttons = [], mentions = [], quoted, image, video, thumb, flow = false } = {}) {
  if (!sock?.sendMessage || !buttons.length) return false;
  try {
    const nf = flow || buttons.length > 3;   // lebih dari 3 tombol (atau flow: true, mis. campuran daftar + balasan cepat): semuanya lewat nativeFlowInfo supaya tidak terpotong
    const legacy = buttons.map((b, i) => {
      const prm = b.name === 'cta_url' ? { ...b.params, merchant_url: b.params.merchant_url || b.params.url } : b.params;
      const label = prm.display_text || prm.title || 'Pilih';
      if (b.name === 'quick_reply' && !nf) return { buttonId: prm.id, buttonText: { displayText: label }, type: 1 };
      return { buttonId: b.name === 'quick_reply' ? prm.id : `${b.name}_${i}`, buttonText: { displayText: label }, type: 1, nativeFlowInfo: { name: b.name, paramsJson: JSON.stringify(prm) } };
    });
    const mt = moraStyle(text || ' ');
    let content;
    if (image) content = { image, caption: mt, footer: footer || '', buttons: legacy, headerType: 4, mentions };   // cara resmi Baileys: gambar + tombol (bukan buttonsMessage mentah, yang tidak tampil)
    else if (video) content = { video, gifPlayback: true, mimetype: 'video/mp4', ...(thumb ? { jpegThumbnail: thumb } : {}), caption: mt, footer: footer || '', buttons: legacy, headerType: 5, mentions };
    else content = { mentions, buttonsMessage: { buttons: legacy, contentText: mt, footerText: footer || '', headerType: 1 } };
    const sent = await sock.sendMessage(jid, content, quoted ? { quoted } : {});
    return sent || true;   // hasil kirim (punya .key.id) atau true
  } catch (e) { console.log('[BELOW] tombol terpisah gagal, pakai cara lama:', e?.message || e); return false; }
}
const rowsBtn = (title, sections) => ({ name: 'single_select', params: { title, sections } });
// Pesan teks + tombol daftar pilihan (single_select). Dipakai .listwarn ("Lihat alasan"). Gagal -> teks biasa.
export async function sendListButton(sock, jid, { text, buttonTitle = '📋 Lihat Alasan', title = 'Pilih', footer = 'Pilih salah satu untuk melihat detail', rows = [], mentions = [], quoted }) {
  if (await sendBelow(sock, jid, { text, footer, mentions, quoted, buttons: [rowsBtn(buttonTitle, [{ title, rows }])] })) return true;
  try {
    const B = await import('./wa.js');
    const content = { viewOnceMessage: { message: { messageContextInfo: {}, interactiveMessage: {
      body: { text: moraStyle(text) }, footer: { text: footer }, contextInfo: { mentionedJid: mentions },
      nativeFlowMessage: { buttons: [{ name: 'single_select', buttonParamsJson: JSON.stringify({ title: buttonTitle, sections: [{ title, rows }] }) }], messageParamsJson: '' },
    } } } };
    const msg = B.generateWAMessageFromContent(jid, content, { userJid: sock.user?.id, quoted });
    await sock.relayMessage(jid, msg.message, { messageId: msg.key.id });
    return true;
  } catch (e) {
    console.log('[LISTBTN] pakai teks biasa:', e?.message || e);
    await sock.sendMessage(jid, { text, mentions }, quoted ? { quoted } : {});
    return false;
  }
}

/**
 * Kartu daftar standar: teks + tombol daftar pilihan. Tiap baris punya id "cmd:<perintah detail>".
 * Maksimal 10 baris per tombol; kalau lebih, 9 baris + 1 baris navigasi ("➡️ Halaman 2") yang menjalankan `<pageCmd> <halaman>`.
 * Tombol gagal terkirim -> jatuh ke teks biasa (ditangani sendListButton).
 */
export async function sendListCard(ctx, { title = 'Pilih', text, textOf, rows = [], buttonTitle = '📋 Lihat Detail', footer = 'Pilih salah satu untuk melihat detail', pageCmd = '', page = 1, mentions = [] } = {}) {
  const MAX = 10, PER = MAX - 1;
  const paged = rows.length > MAX && !!pageCmd;
  const pages = paged ? Math.ceil(rows.length / PER) : 1;
  const cur = paged ? Math.min(pages, Math.max(1, Number(page) || 1)) : 1;
  const start = paged ? (cur - 1) * PER : 0, end = paged ? cur * PER : Math.min(rows.length, MAX);
  let shown = rows.slice(start, end);
  if (textOf) text = textOf(start, Math.min(end, rows.length));   // teks daftar ikut halaman yang sama dengan tombol
  if (paged) {
    const next = cur < pages ? cur + 1 : 1;
    shown = [...shown, { header: '', title: `${cur < pages ? '➡️' : '↩️'} Halaman ${next}`, description: `Sekarang halaman ${cur} dari ${pages}`, id: `cmd:${pageCmd} ${next}` }];
  }
  const body = paged ? `${text}\n> ✧ Halaman ${cur}/${pages}` : text;
  return sendListButton(ctx.sock, ctx.jid, { text: body, buttonTitle, title, footer, rows: shown, mentions, quoted: ctx.m });
}

/**
 * Pesan teks + tombol cepat (quick_reply). Tiap tombol { text, id } ; id berbentuk "cmd:<perintah>" -> dijalankan sebagai perintah
 * oleh orang yang menekan (izin tetap dicek normal). Gagal terkirim -> teks biasa + petunjuk perintah manual.
 */
export async function sendButtons(ctx, { text, buttons = [], footer = 'Pilih tindakan', mentions = [] } = {}) {
  if (await sendBelow(ctx.sock, ctx.jid, { text, footer, mentions, quoted: ctx.m, buttons: buttons.map((b) => ({ name: 'quick_reply', params: { display_text: b.text, id: b.id } })) })) return true;
  try {
    const B = await import('./wa.js');
    const content = { viewOnceMessage: { message: { messageContextInfo: {}, interactiveMessage: {
      body: { text: moraStyle(text) }, footer: { text: footer }, contextInfo: { mentionedJid: mentions },
      nativeFlowMessage: { buttons: buttons.map((b) => ({ name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: b.text, id: b.id }) })), messageParamsJson: '' },
    } } } };
    const msg = B.generateWAMessageFromContent(ctx.jid, content, { userJid: ctx.sock.user?.id, quoted: ctx.m });
    await ctx.sock.relayMessage(ctx.jid, msg.message, { messageId: msg.key.id });
    return true;
  } catch (e) {
    console.log('[BUTTON] pakai teks biasa:', e?.message || e);
    const hint = buttons.map((b) => `> ◇ ${b.text} : ${ctx.prefix || '.'}${String(b.id).replace(/^cmd:/, '')}`).join('\n');
    await ctx.send({ text: `${text}\n${hint}`, mentions }, { quoted: ctx.m });
    return false;
  }
}

/**
 * Pesan teks + tombol campuran (quick_reply / cta_copy / cta_url). Tiap tombol { name, params }:
 *   { name: 'quick_reply', params: { display_text, id: 'cmd:...' } }   { name: 'cta_copy', params: { display_text, copy_code } }   { name: 'cta_url', params: { display_text, url } }
 * Gagal terkirim -> teks biasa + petunjuk (perintah / nilai yang bisa disalin / link).
 */
export async function sendFlowButtons(ctx, { text, buttons = [], footer = '', mentions = [] } = {}) {
  if (await sendBelow(ctx.sock, ctx.jid, { text, footer, mentions, quoted: ctx.m, buttons })) return true;
  try {
    const B = await import('./wa.js');
    const fix = (b) => (b.name === 'cta_url' ? { ...b.params, merchant_url: b.params.merchant_url || b.params.url } : b.params);
    const content = { viewOnceMessage: { message: { messageContextInfo: {}, interactiveMessage: {
      body: { text: moraStyle(text) }, footer: { text: footer }, contextInfo: { mentionedJid: mentions },
      nativeFlowMessage: { buttons: buttons.map((b) => ({ name: b.name, buttonParamsJson: JSON.stringify(fix(b)) })), messageParamsJson: '' },
    } } } };
    const msg = B.generateWAMessageFromContent(ctx.jid, content, { userJid: ctx.sock.user?.id, quoted: ctx.m });
    await ctx.sock.relayMessage(ctx.jid, msg.message, { messageId: msg.key.id });
    return true;
  } catch (e) {
    console.log('[FLOWBTN] pakai teks biasa:', e?.message || e);
    const p = ctx.prefix || '.';
    const hint = buttons.map((b) => {
      if (b.name === 'cta_copy') return `> ◇ ${b.params.display_text} : ${b.params.copy_code}`;
      if (b.name === 'cta_url') return `> ◇ ${b.params.display_text} : ${b.params.url}`;
      return `> ◇ ${b.params.display_text} : ${p}${String(b.params.id).replace(/^cmd:/, '')}`;
    }).join('\n');
    await ctx.send({ text: `${text}\n${hint}`, mentions }, { quoted: ctx.m });
    return false;
  }
}
export const btnCmd = (text, cmd) => ({ name: 'quick_reply', params: { display_text: text, id: `cmd:${cmd}` } });
export const btnCopy = (text, code) => ({ name: 'cta_copy', params: { display_text: text, copy_code: String(code) } });
export const btnUrl = (text, url) => ({ name: 'cta_url', params: { display_text: text, url } });

/**
 * SATU pesan: gambar di atas + teks + tombol daftar pilihan (single_select). Dipakai .play2 (kolase 10 sampul + daftar lagu + "Pilih Lagu").
 * Gagal membuat pesan bergambar -> cadangan: gambar + teks lalu tombol (2 pesan seperti dulu), atau teks + tombol bila tanpa gambar.
 */
export async function sendImageListCard(ctx, { image, text, title = 'Pilih', rows = [], buttonTitle = '📋 Pilih', footer = '' } = {}) {
  const shown = rows.slice(0, 10);
  if (await sendBelow(ctx.sock, ctx.jid, { text, footer, quoted: ctx.m, image, buttons: [rowsBtn(buttonTitle, [{ title, rows: shown }])] })) return 'satu-pesan';
  if (image && ctx.sock.relayMessage && ctx.sock.waUploadToServer) {
    try {
      const B = await import('./wa.js');
      const media = await B.prepareWAMessageMedia({ image }, { upload: ctx.sock.waUploadToServer });
      const content = { viewOnceMessage: { message: { messageContextInfo: {}, interactiveMessage: {
        header: { title: '', subtitle: '', hasMediaAttachment: true, imageMessage: media.imageMessage },
        body: { text: moraStyle(text) }, footer: { text: footer },
        nativeFlowMessage: { buttons: [{ name: 'single_select', buttonParamsJson: JSON.stringify({ title: buttonTitle, sections: [{ title, rows: shown }] }) }], messageParamsJson: '' },
      } } } };
      const msg = B.generateWAMessageFromContent(ctx.jid, content, { userJid: ctx.sock.user?.id, quoted: ctx.m });
      await ctx.sock.relayMessage(ctx.jid, msg.message, { messageId: msg.key.id });
      return 'satu-pesan';
    } catch (e) { console.log('[LISTBTN] pesan gambar+tombol gagal, kirim terpisah:', e?.message || e); }
    await ctx.send({ image, caption: text }, { quoted: ctx.m }).catch(() => ctx.reply(text));
    await sendListButton(ctx.sock, ctx.jid, { text: 'Pilih lagu yang mau diputar 👇', buttonTitle, title, footer, rows: shown, quoted: ctx.m });
    return 'terpisah';
  }
  await sendListButton(ctx.sock, ctx.jid, { text, buttonTitle, title, footer, rows: shown, quoted: ctx.m });
  return 'teks';
}

/** SATU pesan teks + tombol "Salin Code". false = tidak bisa dikirim (pemanggil yang mengirim teks biasa, jadi tidak pernah dobel). */
export async function sendCopy(ctx, { text, code, footer = '' }) {
  if (!ctx.sock?.relayMessage) return false;
  if (await sendBelow(ctx.sock, ctx.jid, { text, footer, quoted: ctx.m, buttons: [{ name: 'cta_copy', params: { display_text: '📋 Salin Code', copy_code: String(code) } }] })) return true;
  try {
    const B = await import('./wa.js');
    const content = { viewOnceMessage: { message: { messageContextInfo: {}, interactiveMessage: {
      body: { text: moraStyle(text) }, footer: { text: footer },
      nativeFlowMessage: { buttons: [{ name: 'cta_copy', buttonParamsJson: JSON.stringify({ display_text: '📋 Salin Code', copy_code: String(code) }) }], messageParamsJson: '' },
    } } } };
    const msg = B.generateWAMessageFromContent(ctx.jid, content, { userJid: ctx.sock.user?.id, quoted: ctx.m });
    await ctx.sock.relayMessage(ctx.jid, msg.message, { messageId: msg.key.id });
    return true;
  } catch (e) { console.log('[SALIN]', e?.message || e); return false; }
}

/**
 * Kartu pilihan bertombol-sheet (dipakai menu Anime): gambar opsional di atas + teks + tombol "Pilih" (single_select) yang berisi SEMUA baris
 * (dibagi beberapa bagian @ `perBagian` baris supaya sheet rapi) + tombol navigasi cepat (mis. ⬅️ Sebelumnya / Berikutnya ➡️).
 * rows: [{ title, description, id: 'cmd:...' }]. nav: [{ text, id }] (maks 2-3). Gagal kirim -> teks + petunjuk ketik manual (return false).
 */
let DEF_IMG = null;
/** Gambar bawaan (tanpa teks, gradasi + ikon play) supaya kartu pilihan SELALU bergambar: kartu tanpa gambar sering tidak menampilkan tombol di WhatsApp. */
async function defaultPickImage() {
  if (DEF_IMG) return DEF_IMG;
  try {
    const { svgToImage } = await import('../Media/imgfx.js');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="420" viewBox="0 0 1000 420"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b1b4f"/><stop offset="1" stop-color="#0f3b5c"/></linearGradient></defs><rect width="1000" height="420" fill="url(#g)"/><circle cx="170" cy="90" r="150" fill="#ffffff" fill-opacity="0.05"/><circle cx="860" cy="360" r="190" fill="#ffffff" fill-opacity="0.06"/><circle cx="500" cy="210" r="92" fill="#ffffff" fill-opacity="0.16"/><polygon points="470,160 470,260 555,210" fill="#ffffff"/></svg>`;
    DEF_IMG = await svgToImage(svg, { format: 'jpeg' });
  } catch (e) { console.log('[PICK] gambar bawaan gagal:', e?.message || e); DEF_IMG = null; }
  return DEF_IMG;
}
/** Cadangan: pesan interaktif (nativeFlow) lewat relayMessage, dengan / tanpa gambar. */
async function relayPick(ctx, { image, text, footer, buttons }) {
  try {
    const B = await import('./wa.js');
    let header;
    if (image && ctx.sock.waUploadToServer) {
      const media = await B.prepareWAMessageMedia({ image }, { upload: ctx.sock.waUploadToServer });
      header = { title: '', subtitle: '', hasMediaAttachment: true, imageMessage: media.imageMessage };
    }
    const content = { viewOnceMessage: { message: { messageContextInfo: {}, interactiveMessage: {
      ...(header ? { header } : {}),
      body: { text: moraStyle(text || ' ') }, footer: { text: footer || '' },
      nativeFlowMessage: { buttons: buttons.map((b) => ({ name: b.name, buttonParamsJson: JSON.stringify(b.params) })), messageParamsJson: '' },
    } } } };
    const msg = B.generateWAMessageFromContent(ctx.jid, content, { userJid: ctx.sock.user?.id, quoted: ctx.m });
    await ctx.sock.relayMessage(ctx.jid, msg.message, { messageId: msg.key.id });
    return true;
  } catch (e) { console.log('[PICK] relay gagal:', e?.message || e); return false; }
}
export async function sendPickCard(ctx, { image, text, title = 'Pilih', buttonTitle = '📋 Pilih', rows = [], nav = [], footer = '', perBagian = 10, labelBagian } = {}) {
  const sections = [];
  for (let i = 0; i < rows.length; i += perBagian) {
    const part = rows.slice(i, i + perBagian);
    sections.push({ title: labelBagian ? labelBagian(i + 1, i + part.length) : `${title} ${i + 1}-${i + part.length}`, rows: part });
  }
  const buttons = [...(rows.length ? [rowsBtn(buttonTitle, sections)] : []), ...nav.map((n) => (n.sections ? rowsBtn(n.text, n.sections) : { name: 'quick_reply', params: { display_text: n.text, id: n.id } }))];
  const img = image || await defaultPickImage();
  if (buttons.length) {
    if (img && await sendBelow(ctx.sock, ctx.jid, { text, footer, quoted: ctx.m, image: img, buttons, flow: true })) return true;
    if (await relayPick(ctx, { image: img, text, footer, buttons })) return true;
    if (img && await relayPick(ctx, { image: null, text, footer, buttons })) return true;
    if (await sendBelow(ctx.sock, ctx.jid, { text, footer, quoted: ctx.m, buttons, flow: true })) return true;
  }
  if (img) await ctx.send({ image: img, caption: text }, { quoted: ctx.m }).catch(() => ctx.reply(text));
  else await ctx.reply(text).catch(() => {});
  return false;
}
