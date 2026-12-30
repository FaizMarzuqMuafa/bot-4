// Hanya pengirim album yang dipakai downloader (bagian lain pinterest Mora tidak ikut)
import { sendAlbum as album } from '../../modul/Core/album.js'
export const sendAlbum = (sock, jid, buffers, opts) => album(sock, jid, buffers, opts)
