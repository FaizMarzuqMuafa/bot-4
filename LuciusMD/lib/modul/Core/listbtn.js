// jembatan tombol Mora -> kartu interaktif Lucius
import { sendInteractive } from '../../pesan/card.js';
export const btnCmd = (text, cmd) => ({ name: 'quick_reply', params: { display_text: text, id: `cmd:${cmd}` } });
export const btnUrl = (text, url) => ({ name: 'cta_url', params: { display_text: text, url } });
export async function sendBelow(sock, jid, { text, footer, buttons, quoted, image }) {
  try {
    if (image) await sock.sendMessage(jid, { image }, { quoted });
    await sendInteractive(sock, jid, { body: text, footer, flow: buttons, quoted });
    return true;
  } catch (e) { console.log('[TOMBOL]', e?.message || e); return false; }
}
export async function sendButtons(ctx, { text, footer, buttons }) {
  await sendInteractive(ctx.sock, ctx.jid, { body: text, footer, flow: buttons.map((b) => ({ name: 'quick_reply', params: { display_text: b.text, id: b.id } })), quoted: ctx.m });
}
export async function sendImageListCard(ctx, { image, text, title, rows, buttonTitle, footer }) {
  if (image) await ctx.sock.sendMessage(ctx.jid, { image }, { quoted: ctx.m });
  try {
    await sendInteractive(ctx.sock, ctx.jid, { body: text, footer, flow: [{ name: 'single_select', params: { title: buttonTitle, sections: [{ title, rows }] } }], quoted: ctx.m, sheetTitle: buttonTitle });
  } catch (e) { console.log('[TOMBOL]', e?.message || e); await ctx.reply(text); }
}
