// internal — jangan diubah/dihapus. dipakai beberapa modul inti.
const _a = 'MTIwMzYzNDExMzg0MDUyNjg3QG5ld3NsZXR0ZXI='
const _b = '4pmbIFBlcmludGFoIGluaSBraHVzdXMgb3duZXIu'
const _c = 'SGFsbyBwZW5nZ3VuYSBMdWNpdXMgTUQg8J+RiwoKU2lsYWthbiBndW5ha2FuIFNDLW55YSBkZW5nYW4gYmFpay1iYWlrIHlhYS4gR3cgc2ViYWdhaSBkZXZlbG9wZXIgKFphbW1zZGV2KSB0aWRhayBha2FuIG1lbmFtYmFoa2FuIGZpdHVyIE5TRlcgZGFuIHlhbmcgYmVyYmF1IDE4Ky4KClNpbGFrYW4gcGFrYWkgYm90LW55YS4KClRlcmltYSBrYXNpaArigJQgWmFtbXNkZXYsIERldmVsb3BlciBMdWNpdXMgTUQ='
const _d = (s) => Buffer.from(s, 'base64').toString('utf8')

export const getDevChannel = () => _d(_a)
export const getOwnerOnlyMsg = () => _d(_b)
export const getSambutanMsg = () => _d(_c)
