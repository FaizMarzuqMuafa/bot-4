// Wikipedia lewat Action API (w/api.php): cari + ringkasan dalam satu permintaan
import { getJson } from '../inti/kit.js'

export async function cariWiki(lang, q) {
  const p = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', generator: 'search', gsrsearch: q, gsrlimit: '1', prop: 'extracts|pageimages|info', exintro: '1', explaintext: '1', piprop: 'thumbnail', pithumbsize: '600', inprop: 'url' })
  const page = (await getJson(`https://${lang}.wikipedia.org/w/api.php?${p}`)).query?.pages?.[0]
  if (!page) throw new Error('artikel tidak ditemukan')
  return page
}
