// pengaturan layanan luar (tanpa API key). Ubah di sini kalau alamatnya ganti.
const SET = {
  'layanan.lrclib.base': 'https://lrclib.net',
  'layanan.lyricsovh.base': 'https://api.lyrics.ovh',
  'layanan.ytmp3.home': 'https://id.ytmp3.mobi',
  'layanan.ytmp3.init': 'https://d.ymcdn.org',
  'layanan.ytmp3.izuka': 'https://my.izuka-api.xyz',
  'layanan.ytmp3.thumb': 'https://i.ytimg.com',
  'layanan.gemini.base': 'https://gemini.google.com',
  'layanan.gptweb.talkai': 'https://talkai.info',
  'layanan.gptweb.situs': [['chatgptfree.ai', '11'], ['chatgptdemo.net', '58'], ['chatgpt4online.org', '2'], ['onlinechatgpt.org', '2'], ['chatgptlogin.ac', '2'], ['aichatfree.info', '2'], ['freechatgpt.chat', '2'], ['chatgptonline.net', '2']].map(([nama, postId]) => ({ nama, url: `https://${nama}`, postId })),
  'layanan.downloader.maxMB': 100,       // batas ukuran file per unduhan (MB)
  'layanan.downloader.cookies': '',      // opsional: nama file cookies.txt di folder utama (IG/FB/X yang minta login)
  'layanan.tiktok.tikwm': 'https://www.tikwm.com',
  'layanan.tiktok.ssstik': 'https://ssstik.io',
  'layanan.tiktok.web': 'https://www.tiktok.com'
}
const get = (k, d) => SET[k] ?? d
export const scrub = (s) => String(s ?? '')
const S = (k, d) => get(k, d)
export default Object.assign(S, { get, url: get, str: get, list: get, num: (k, d) => Number(get(k, d)), bool: (k, d) => Boolean(get(k, d)) })
