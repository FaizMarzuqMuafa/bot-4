export default {
  saluranTambahan: [], // ID saluran lu, contoh '1203xxx@newsletter, gapake ini juga aman aja'
  botName: 'Lucius MD',
  brand: 'Lucius MD · Bot Asisten Pribadi',
  prefix: ['.', '!', '/'],
  owner: [6288212949095],                               // WAJIB diisi nomor kamu, contoh ['628xxxxxxxxxx'] (tanpa + dan spasi)
  pairingNumber: '62887435190192',        // nomor bot (opsional). Kosong = ditanya pas pertama jalan
  pairingCode: 'PAISTZYY',  // kode pairing kustom, harus 8 karakter huruf/angka
  mode: 'public',           // 'public' = semua orang, 'self' = cuma owner
  autoRead: true,          // tandai pesan command sebagai dibaca
  androidIdentity: true,    // sama seperti Mora MD
  statusReply: true,        // semua balasan bot mengutip "WhatsApp ✓ • Status"


  // Status perintah: react emoji ⏳ ✅ ❌. Ganti stikernya: reply stiker + .setstatus proses|berhasil|gagal
  // Gambarnya di assets/react/ (proses.webp, berhasil.webp, gagal.webp) — tinggal ganti file-nya.
  react: {
    mode: 'tempel',        // 'tempel' = stiker menempel di pesan (seperti Mora) | 'balas' = dikirim sebagai balasan
    prosesSetelahMs: 2500, // khusus mode 'balas'
    saluran: { jid: '120363411384052687@newsletter', nama: 'Zammsdev - Euggy' }, // label "Diteruskan dari saluran" di stiker
    emoji: false,          // false = stiker saja. true = ikut react emoji ⏳ ✅ ❌
    stiker: true,          // stiker status & sticker react owner. false = matikan
    hapusProses: true,     // stiker "proses" dihapus saat hasil keluar
    emojiCadangan: true    // true = kalau stiker gagal dikirim, pakai react emoji ⏳ ✅ ❌
  },

  // Nama paket & pembuat stiker (.sticker, .brat, dll)
  sticker: { pack: 'Lucius MD', author: 'zammsdev' },

  // Gelar yang tampil di menu
  roles: {
    owner: 'Sang Pewaris',
    user: 'Jiwa Tersesat'
  },

  menu: {
    rich: false,                  // .menu = kartu biasa. .menu rich / .menu text untuk tampilan lain
    buttonStyle: 'menyatu',       // 'terpisah' = tombol kotak di bawah bubble | 'menyatu' = tombol di dalam bubble
    lebar: 7,                     // panjang garis hiasan di tiap sisi. Kecilkan kalau garisnya patah
    smallCaps: true,              // huruf tampilan monospace (𝚔𝚊𝚢𝚊𝚔 𝚒𝚗𝚒). false = huruf biasa
    image: 'menu.jpg',            // gambar menu (assets/)
    thumb: 'menu-thumb.jpg',      // thumbnail kecil (maks ~20 KB) untuk header lokasi
    selectLabel: '😈 Pilih Menu', // tombol 2 (bawah): daftar pilihan menu
    channelLabel: '📢 Saluran Developer', // tombol 1 (atas): saluran developer
    // Header kartu lokasi. {bot} {uptime} {time} otomatis diganti.
    location: {
      name: '⛧ {bot} ⛧',
      address: 'Kerajaan Clover'
    }
  },

  // Kartu proses (tata letak seperti Mora): foto kiri + link web, di-edit jadi Berhasil / Gagal
  progress: {
    image: 'progress.jpg',        // foto kartu, di assets/
    web: 'portofolio.zammsdev.biz.id',
    kartu: true                   // kartu "Memproses" untuk perintah yang butuh waktu. false = matikan
  },

  // Ikon & nama kategori. Urutan di sini = urutan di menu. Kategori tanpa command tetap tampil ("segera hadir").
  // Nama folder di LuciusMD/plugin/ = kunci kategori (.menu <kunci>). alias = ejaan lain yang diterima.
  categories: {
    umum: { icon: '🕯️', label: 'Umum' },
    owner: { icon: '🗡️', label: 'Owner' },
    user: { icon: '👤', label: 'User' },
    group: { icon: '🦇', label: 'Group', alias: ['grup'] },
    stiker: { icon: '🔮', label: 'Stiker', alias: ['sticker'] },
    tools: { icon: '🛠️', label: 'Tools', alias: ['tool'] },
    game: { icon: '🎲', label: 'Game', alias: ['games'] },
    rpg: { icon: '⚔️', label: 'RPG', alias: ['rpgmenu'] },
    primbon: { icon: '🌙', label: 'Primbon' },
    cek: { icon: '🧾', label: 'Cek' },
    stalk: { icon: '🔎', label: 'Stalk' },
    pdf: { icon: '📄', label: 'PDF' },
    ai: { icon: '👁️', label: 'AI' },
    jedagjedug: { icon: '⚡', label: 'Jedag Jedug', alias: ['jj', 'jedag jedug'] },
    music: { icon: '🎧', label: 'Music', alias: ['musik'] },
    downloader: { icon: '🩸', label: 'Downloader', alias: ['download', 'dl'] },
    search: { icon: '🧭', label: 'Search', alias: ['cari'] },
    capcut: { icon: '🎬', label: 'CapCut' },
    fake: { icon: '🎭', label: 'Fake' },
    channel: { icon: '📢', label: 'Channel', alias: ['ch', 'saluran'] },
    komik: { icon: '📚', label: 'Komik', alias: ['manga'] },
    menfess: { icon: '💌', label: 'Menfess' },
    fun: { icon: '🎉', label: 'Fun', alias: ['seru'] },
    audio: { icon: '🔊', label: 'Audio', alias: ['efek'] },
    video: { icon: '📹', label: 'Video' },
    gambar: { icon: '🖼️', label: 'Gambar', alias: ['image'] },
    teks: { icon: '✒️', label: 'Teks', alias: ['text'] },
    hitung: { icon: '🧮', label: 'Hitung', alias: ['kalkulator'] },
    islami: { icon: '🕌', label: 'Islami' },
  }
}
