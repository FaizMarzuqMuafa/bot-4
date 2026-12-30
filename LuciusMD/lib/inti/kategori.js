// Lucius MD - zammsdev | penempatan command di menu. Mau pindah command? Cukup ubah daftar di bawah.
const PETA = {
  cek: 'cekganteng cekcantik cekpintar cekkaya cekjomblo cekbucin cekhoki cekgila cekmood cekgabut cekmager cekkepo cekbaper cekrajin cekkeren cekjutek cekgalau cekromantis cekbegadang ceksabar cekhumoris ceksetia cekpelupa ceksultan rekomendasiwarna cekssl cekweb cekport cekwa cekgrup ceknomor',
  fun: 'motivasi katabijak gombal pantun faktaunik jokes ucapanpagi ucapanmalam quotesbucin puisi tantanganharian ideakonten namabayi 8ball kerang rate siapa jodoh gacha koleksi chucknorris jokeinggris',
  islami: 'quran surah jadwalsholat adzan hijriah zakatmal',
  audio: 'bass nightcore slowed chipmunk deep balikaudio robot echo tremolo audio8d volume tempo normalisasi tomp3 tovn potong efekaudio helium alien demon reverb fast slow vibrato flanger chorus phaser distortion blown earrape karaoke normalize radio telephone underwater audioconv audioviz tts',
  video: 'bisukanvideo ambilframe togif kompresvideo balikvideo cepatvideo lambatvideo infomedia gantiaudiovid',
  gambar: 'blur pertajam putar balikvertikal cermin negatif sepia terang gelap kontras saturasi hitamputih pixel tepi timbul otomatis warnai kotak miniatur bulatkan sudutbulat bingkai latarputih tojpg topng kompres gelapkanpinggir towebp ubahukuran watermark cerminganda infogambar palet asciiart ocr',
  teks: 'teksbold teksitalic teksbolditalic teksscript teksboldscript teksfraktur teksdoublestruck tekssans tekssansbold tekssansitalic teksmono tekscircled tekssquared teksnegsquared teksfullwidth teksvaporwave tekssmallcap teksupsidedown tekscoret teksgarisbawah teksleet tekszalgo font hurufsnake hurufkebab hurufcamel hurufpascal hurufconstant hurufkalimat caesar vigenere unvigenere atbash nato hurufemoji kodehuruf htmlescape htmlunescape jsonrapi jsonmin jwt csv2json md5file palindrom anagram frekuensi vokal akronim ulang nomorbaris hapusspasi acakkata acakhuruf regex tulisterbalik base64 unbase64 biner unbiner hex unhex urlencode urldecode rot13 balik besar kecil judul alay slug morse unmorse hash hitungkata rapikan lorem',
  hitung: 'basis hitung konversi bmi kalori umur selisih hitungmundur persen diskon bagirata faktorial fibonacci prima faktorprima fpb kpk akar pangkat logaritma kuadrat datastat permutasi kombinasi pecahan deretaritmetika deretgeometri lingkaran persegi persegipanjang segitiga trapesium tabung bolageo kerucut kubus balok pythagoras kecepatan persenkenaikan bunga cicilan ppn laba airminum beratideal detakjantung pacelari tidur harikerja hitungjarak hitungjadian rumus romawi terbilang',
  tools: 'get tourl ssweb ukuranfile',
  anime: 'waifu neko'
}
const PINDAH = new Map(Object.entries(PETA).flatMap(([k, v]) => v.split(' ').map((n) => [n, k])))

export function aturKategori(list) {
  for (const c of list) c.category = PINDAH.get(c.name) || c.category
  return PINDAH
}
