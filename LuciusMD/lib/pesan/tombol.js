// Kartu bertombol. Kalau tombol gagal terkirim, dikirim sebagai teks berisi perintahnya.
import { sendInteractive } from './card.js'

export const perintah = (label, cmd) => ({ name: 'quick_reply', params: { display_text: label, id: `cmd:${cmd}` } })
export const salin = (label, isi) => ({ name: 'cta_copy', params: { display_text: label, copy_code: String(isi) } })
export const buka = (label, url) => ({ name: 'cta_url', params: { display_text: label, url, merchant_url: url } })
export const daftar = (title, rows) => ({ name: 'single_select', params: { title, sections: [{ title, rows }] } })

// media (opsional) = { image } / { video }: foto/video + teks + tombol jadi SATU pesan
export async function kartu(ctx, body, flow, media) {
  try {
    await sendInteractive(ctx.sock, ctx.from, { body, footer: ctx.config.botName, flow, media, quoted: ctx.quoted })
  } catch (e) {
    console.log('[tombol] gagal:', e?.message || e)
    const baris = flow.flatMap((b) => {
      const p = b.params
      if (b.name === 'quick_reply') return [`⛧ ${p.display_text} · ${ctx.prefix}${p.id.slice(4)}`]
      if (b.name === 'cta_copy') return [`⛧ ${p.display_text} · ${p.copy_code}`]
      if (b.name === 'cta_url') return [`⛧ ${p.display_text} · ${p.url}`]
      return p.sections.flatMap((s) => s.rows).map((r) => `⛧ ${r.title} · ${ctx.prefix}${r.id.slice(4)}`)
    })
    const teks = `${body}\n\n${baris.join('\n')}`
    await ctx.sock.sendMessage(ctx.from, media ? { ...media, caption: teks } : { text: teks }, { quoted: ctx.quoted })
  }
  if (ctx.card && !ctx.card.done) await ctx.card.finish('> ✦ ✅ Berhasil')
}
