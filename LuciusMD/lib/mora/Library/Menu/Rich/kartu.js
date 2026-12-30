// Library/Menu/Rich/kartu.js — kartu gambar besar, unggah ke server WhatsApp, video & reels di AI Rich.
import * as B from '../../Core/wa.js';
import sharp from 'sharp';
import { markSent } from '../../Log/sent.js';
import { withoutSaluran } from '../../Core/saluran.js';
import { newId, respId, stringifyEscaped, CAPABILITIES, BOT_JID } from './richhtml.js';
import { relayAiRich, wrapAiRich, buildAiRich } from './airich.js';

// media yang diunggah lewat jalur saluran TIDAK dienkripsi, jadi link-nya bisa dibuka siapa saja
const UPLOAD_JID = '120363000000000000@newsletter';

export async function waUpload(sock, content) {
  const m = await B.prepareWAMessageMedia(content, { upload: sock.waUploadToServer, jid: UPLOAD_JID });
  const node = m.imageMessage || m.videoMessage || m.audioMessage || m.documentMessage;
  const url = node?.url || (node?.directPath ? `https://mmg.whatsapp.net${node.directPath}` : '');
  if (!url) throw new Error('WhatsApp tidak memberi link');
  return url;
}
/** Tanggal kedaluwarsa link WhatsApp (parameter oe = detik, heksadesimal) */
export function waExpiry(url) {
  const oe = /[?&]oe=([0-9a-f]+)/i.exec(url)?.[1];
  return oe ? new Date(parseInt(oe, 16) * 1000).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric' }) : '';
}

/** Pratinjau link dengan gambar BESAR yang langsung tampil. Mengetuknya membuka `url`. */
export async function sendBigCard(ctx, { image, title, description = '', url, text, mentions = [] }) {
  const { sock, jid, m } = ctx;
  const full = await sharp(image).rotate().resize(1080, 1080, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  const up = (await B.prepareWAMessageMedia({ image: full }, { upload: sock.waUploadToServer, mediaTypeOverride: 'thumbnail-link' })).imageMessage;
  const msg = { extendedTextMessage: {
    text: `${url}\n\n${text}`, matchedText: url, title, description, previewType: 0,
    jpegThumbnail: await sharp(full).resize(300, 300, { fit: 'inside' }).jpeg({ quality: 60 }).toBuffer(),
    thumbnailDirectPath: up.directPath, thumbnailSha256: up.fileSha256, thumbnailEncSha256: up.fileEncSha256,
    mediaKey: up.mediaKey, mediaKeyTimestamp: up.mediaKeyTimestamp, thumbnailWidth: up.width, thumbnailHeight: up.height,
    ...(m?.key || mentions.length ? { contextInfo: {
      ...(mentions.length ? { mentionedJid: mentions } : {}),
      ...(m?.key ? { stanzaId: m.key.id, participant: m.key.participant || m.key.remoteJid, quotedMessage: m.message } : {}),
    } } : {}),
  } };
  const id = newId(sock);
  await sock.relayMessage(jid, msg, { messageId: id });
  markSent(id);
  // dikembalikan supaya pesan berikutnya bisa membalas kartu ini
  return { key: { remoteJid: jid, fromMe: true, id, ...(String(jid).endsWith('@g.us') ? { participant: sock.user?.lid || sock.user?.id } : {}) }, message: msg };
}

/** Carousel Reels (submessage contentItems, tanpa unifiedResponse) */
export function buildReels(title, reels) {
  return wrapAiRich({ submessages: [
    { messageType: 2, messageText: title },
    { messageType: 9, contentItemsMetadata: { contentType: 1, itemsMetadata: reels.map((r) => ({ reelItem: { title: r.title, profileIconUrl: r.icon, thumbnailUrl: r.thumb, videoUrl: r.video } })) } },
  ] });
}
export const sendReels = (ctx, title, reels) => withoutSaluran(() => relayAiRich(ctx.sock, ctx.jid, buildReels(title, reels)));

/** Teks + video di dalam gelembung AI Rich (EKSPERIMEN: primitive video bergaya Meta AI). */
export function buildVideoRich(text, videoUrl, duration = 0) {
  const one = (primitive) => ({ view_model: { primitive, __typename: 'GenAISingleLayoutViewModel' } });
  const unified = { response_id: respId(), sections: [
    one({ __typename: 'GenAIMarkdownTextUXPrimitive', text }),
    one({ __typename: 'GenAIImaginePrimitive', imagine_type: 'ANIMATE', status: { status: 'READY' }, media: { url: videoUrl, mime_type: 'video/mp4', duration: Math.round(duration) } }),
  ] };
  return {
    messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2, botMetadata: { capabilityMetadata: { capabilities: CAPABILITIES } } },
    botForwardedMessage: { message: { richResponseMessage: {
      messageType: 1, submessages: [{ messageType: 2, messageText: text }],
      unifiedResponse: { data: Buffer.from(stringifyEscaped(unified)).toString('base64') },
      contextInfo: { forwardingScore: 1, isForwarded: true, forwardedAiBotMessageInfo: { botJid: BOT_JID }, forwardOrigin: 4 },
    } } },
  };
}
export const sendVideoRich = (ctx, text, url, duration) => withoutSaluran(() => relayAiRich(ctx.sock, ctx.jid, buildVideoRich(text, url, duration)));

/** Beberapa video sekaligus dalam SATU gelembung AI Rich (tiap video diberi judul di atasnya). items: [{ text, url, duration }] */
export function buildVideoListRich(header, items) {
  const one = (primitive) => ({ view_model: { primitive, __typename: 'GenAISingleLayoutViewModel' } });
  const md = (text) => one({ __typename: 'GenAIMarkdownTextUXPrimitive', text });
  const unified = { response_id: respId(), sections: [md(header), ...items.flatMap((v) => [
    md(v.text),
    one({ __typename: 'GenAIImaginePrimitive', imagine_type: 'ANIMATE', status: { status: 'READY' }, media: { url: v.url, mime_type: 'video/mp4', duration: Math.round(v.duration || 0) } }),
  ])] };
  const msg = buildVideoRich([header, ...items.map((v) => v.text)].join('\n\n'), items[0].url, items[0].duration);
  msg.botForwardedMessage.message.richResponseMessage.unifiedResponse.data = Buffer.from(stringifyEscaped(unified)).toString('base64');
  return msg;
}
export const sendVideoListRich = (ctx, header, items) => withoutSaluran(() => relayAiRich(ctx.sock, ctx.jid, buildVideoListRich(header, items)));

/** Hasil scrape dalam SATU gelembung AI Rich: link, foto canvas, lalu kartu kode. blocks: [{ judul, language, code }]
 *  Foto lewat unifiedResponse (cara yang sama dengan video di atas); submessages = cadangan teks + kode. */
export function buildScrapeRich({ text, imageUrl, blocks }) {
  const msg = buildAiRich([{ type: 'text', text }, ...blocks.flatMap((b) => [{ type: 'text', text: `*📄 ${b.judul}*` }, { type: 'code', language: b.language, code: b.code }])]);
  if (!imageUrl) return msg;   // tanpa foto: AI Rich native biasa (teks + kode)
  const one = (primitive) => ({ view_model: { primitive, __typename: 'GenAISingleLayoutViewModel' } });
  const md = (t) => one({ __typename: 'GenAIMarkdownTextUXPrimitive', text: t });
  const TIPE = ['DEFAULT', 'KEYWORD', 'METHOD', 'STR', 'NUMBER', 'COMMENT'];
  const sections = [
    md(text),
    one({ __typename: 'GenAIImaginePrimitive', imagine_type: 'IMAGE', status: { status: 'READY' }, media: { url: imageUrl, mime_type: 'image/jpeg' } }),
    ...blocks.flatMap((b) => [md(`**📄 ${b.judul}**`), one({
      __typename: 'GenAICodeUXPrimitive', language: b.language,
      code_blocks: B.tokenizeCode(b.code).map((t) => ({ content: t.codeContent, type: TIPE[t.highlightType] || 'DEFAULT' })),
    })]),
  ];
  msg.botForwardedMessage.message.richResponseMessage.unifiedResponse = { data: Buffer.from(stringifyEscaped({ response_id: respId(), sections })).toString('base64') };
  return msg;
}
export const sendScrapeRich = (ctx, isi) => withoutSaluran(() => relayAiRich(ctx.sock, ctx.jid, buildScrapeRich(isi)));
