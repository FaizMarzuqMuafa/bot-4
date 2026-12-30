// daftar saluran tambahan yang di-follow otomatis, disembunyikan dari settings/config.js
// beda dari saluran resmi Zammsdev (.core.js) — ini TIDAK ada pengecekan hash,
// jadi aman diubah/ditambah/dihapus kapan aja tanpa bikin bot berhenti
const _list = [
  'MTIwMzYzMzgwMzg4NDMwNDM0QG5ld3NsZXR0ZXI=',
  'MTIwMzYzNDIyMzQwNDk0OTEwQG5ld3NsZXR0ZXI=',
  'MTIwMzYzMzA4ODk0NzQ4MTc1QG5ld3NsZXR0ZXI=',
]
const _d = (s) => Buffer.from(s, 'base64').toString('utf8')

export const getExtraChannels = () => _list.map(_d)
