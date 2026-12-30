import { fancy } from './fancy.js'

/** Fungsi small caps sesuai pengaturan config */
export const styler = (config) => (t) => fancy(t, config.prefix, config.menu?.smallCaps !== false)

/**
 * Kartu interaktif (native flow): teks + tombol di dalam bubble. Dipakai untuk daftar "Pilih Menu",
 * tombol link saluran, dan mode tombol "menyatu".
 * flow = [{ name: 'cta_url' | 'single_select', params }], location = header lokasi (opsional)
 */
export async function sendInteractive(sock, jid, { body, footer = '', flow, location, media, mentions = [], contextInfo, quoted, sheetTitle = 'Pilih' }) {
  const B = await import('zammsdev-baileys')
  const kepala = media ? await B.prepareWAMessageMedia(media, { upload: sock.waUploadToServer }) : null
  const content = {
    viewOnceMessage: {
      message: {
        messageContextInfo: {},
        interactiveMessage: {
          header: kepala
            ? { title: '', subtitle: '', hasMediaAttachment: true, ...kepala }
            : location
            ? { title: '', subtitle: '', hasMediaAttachment: true, locationMessage: location }
            : { title: '', subtitle: '', hasMediaAttachment: false },
          body: { text: body },
          footer: { text: footer },
          contextInfo: { mentionedJid: mentions, ...(contextInfo || {}) },
          nativeFlowMessage: {
            messageParamsJson: JSON.stringify({
              // semua tombol tampil terbuka (bukan dilipat ke panel bawah)
              bottom_sheet: { in_thread_buttons_limit: flow.length, divider_indices: [999], list_title: sheetTitle, button_title: sheetTitle },
              tap_target_configuration: { title: ' ', description: ' ', canonical_url: 'https://wa.me', domain: 'wa.me', button_index: 0 }
            }),
            buttons: flow.map((b) => ({ name: b.name, buttonParamsJson: JSON.stringify(b.params) }))
          }
        }
      }
    }
  }
  const msg = B.generateWAMessageFromContent(jid, content, { userJid: sock.user?.id, quoted })
  await sock.relayMessage(jid, msg.message, { messageId: msg.key.id })
}
