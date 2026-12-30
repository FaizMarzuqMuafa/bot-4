// Lucius MD - zammsdev | jembatan modul Mora
export default {
  unduhan: {                              // BATAS UNDUHAN GLOBAL: dipakai semua fitur streaming/unduh besar (nanime, donghua, dst)
    maksMB: 2048,                         // MB; maks 2048 = batas dokumen WhatsApp. Resolusi/berkas lebih besar ditolak. File diunduh ke disk (folder temp), bukan memori
  },
  mora: {                                 // Mora mode JUTEK: kalau pengguna mengulang pertanyaan / tidak paham-paham, Mora makin kesal lalu otomatis jadi TOXIC (hanya untuk orang itu di chat itu)
    kesalMaks: 3,                         // kali mengulang / tidak paham sampai Mora meledak jadi toxic
    toxicMenit: 30,                       // lama Mora toxic ke orang itu, lalu kembali jutek (minta maaf = langsung reda)
    kesalResetMenit: 15,                  // diam selama ini = hitungan kesal mulai dari nol
  },
  moravn: {                               // suara .moravn (Microsoft Edge), tanpa API key. Suara cewek Indonesia: id-ID-GadisNeural
    suara: 'id-ID-GadisNeural',           // nama suara Edge (harus berakhiran Neural), mis. id-ID-GadisNeural
    pitch: '',                            // opsional: nada, mis. '+10Hz' (lebih imut) atau '-5Hz'; kosong = bawaan
    kecepatan: '',                        // opsional: laju bicara, mis. '+10%' atau '-10%'; kosong = bawaan
  },
  github: {
    token: '',                            // opsional: token GitHub (read-only) supaya .github tidak kena rate limit 60 permintaan/jam (gist, release)
  },
  mlbb: {                                 // poster .stalkml (Canvas), tanpa API key
    skinMap: '',                          // URL JSON peta skin { "<id>": { name, hero, rarity, image } } (kosong = Database/mlbb-skins.json)
    forsaleTema: 'auto',                  // auto | ribbon | bar | plakat | hot | sultan (auto: Mythical Glory+ / skin >= 200 = sultan)
    kontak: '',                           // teks kontak admin (kecil di footer poster jual)
    watermark: 'ZammsDev - LuciusMD',       // watermark footer poster (kosong = tanpa)
  },
  nanime: {                               // menu Anime (.nanime), tanpa API key
    perHalaman: 25,                       // anime / episode per halaman (maks 25)
    videoMaksMB: 64,                      // di atas ukuran ini hanya dikirim sebagai dokumen (tanpa versi video)
  },
  supersus: {                             // poster .stalksus (Canvas), tanpa API key
    bgUrl: '',                            // opsional: URL seni background atas poster (kosong = latar luar angkasa bawaan)
  },
  theresav: {
    base: 'https://api.theresav.eu',     // .play2 (Spotify), unduhan musik
    key: '',
    mode: 'langsung',
  },
  aiwriter: {
    base: 'https://dashscope.aliyuncs.com/compatible-mode/v1',   // .aiwriter — endpoint kompatibel OpenAI (DashScope). Ganti base kalau pakai provider lain yang kompatibel.
    key: '',   // API key AI Writer (DashScope). Kosongkan = fitur nonaktif. (API key premium milikmu). Kosong = fitur nonaktif, pesan "belum aktif" ke pengguna.
    model: 'qwen-plus-latest',            // model bawaan; lihat Library/AI/aiwriter.js -> MODELS untuk pilihan lain (qwen-long, qwen3.6-flash, qwen3.7-plus, qwen-plus-character)
    mode: 'langsung',
  },
  imgbb: {
    base: 'https://api.imgbb.com',       // .tourl
    key: '',
    mode: 'langsung',
    expiredDetik: 0,                     // 60-15552000, 0 = link permanen
  },
  roblox: {
    key: '',                             // hanya untuk inventory (Open Cloud API, izin inventory-items:read). Profil dst tanpa key
    mode: 'langsung',
    apis: 'https://apis.roblox.com',     // Open Cloud (inventory, butuh key)
    users: 'https://users.roblox.com',
    friends: 'https://friends.roblox.com',
    groups: 'https://groups.roblox.com',
    games: 'https://games.roblox.com',
    badges: 'https://badges.roblox.com',
    thumbnails: 'https://thumbnails.roblox.com',
    avatar: 'https://avatar.roblox.com',
    accountinformation: 'https://accountinformation.roblox.com',
    inventory: 'https://inventory.roblox.com',
    catalog: 'https://catalog.roblox.com',
    web: 'https://www.roblox.com',       // hanya untuk tautan profil yang ditampilkan
  },
  transkrip: {
    provider: 'groq',                    // groq | openai
    key: '',
    mode: 'langsung',
    url: '',                             // kosong = alamat bawaan provider (endpoint di bawah)
    model: '',                           // kosong = model bawaan provider
    language: 'id',
    endpoint: {
      groq: 'https://api.groq.com/openai/v1/audio/transcriptions',
      openai: 'https://api.openai.com/v1/audio/transcriptions',
    },
    modelBawaan: {
      groq: 'whisper-large-v3-turbo',
      openai: 'whisper-1',
    },
  },
  ptero: {
    url: 'https://panelmu.example.com',                             // alamat panel Pterodactyl (kartu .ping). Kosong = tanpa kartu panel
    serverId: '',
    key: '',                             // Client API key (ptlc_), hanya membaca
  },
  nexray: {
    base: 'https://api.nexray.eu.cc',    // .bikinlagu (Suno). Key opsional
    key: '',
    mode: 'langsung',
  },
  // Downloader (yt-dlp + cadangan, dari bot-downloader). yt-dlp terunduh otomatis ke <root>/bin/
  downloader: {
    maxMB: 100,        // batas ukuran file per unduhan (MB)
    cookies: '',       // opsional: nama file cookies.txt di folder utama (untuk IG/FB/X yang minta login)
    spotidown: 'https://spotidown.app',   // situs yang di-scrape untuk .spotify (link Spotify -> MP3)
    spotidownProxy: '', // alamat proxy spotidown (tools/spotidown-proxy, mis. http://127.0.0.1:3045) -> sumber MP3 PERTAMA untuk .spotify. Kosong = dilewati
    spotidownDirect: false, // scrape spotidown.app langsung (butuh reCAPTCHA -> hampir selalu gagal). Biarkan false
    spotifyTheresav: false,  // .spotify memakai API Theresav (key sama dengan .play2) bila sumber gratis gagal, sebelum YouTube. false = mati
    spotifyAllMax: 10,  // batas lagu per .spotifyall (playlist / album) supaya RAM & waktu panel aman
    spotidownKey: '',   // opsional: kunci rahasia proxy (samakan dengan KEY di proxy)
    spotifySearch: '', // opsional: alamat server spotify-api milik sendiri (mis. https://nama-kamu.vercel.app) -> cadangan pencarian .spotify
  },
  tiktok: {
    tikwm: 'https://www.tikwm.com',
    ssstik: 'https://ssstik.io',
    web: 'https://www.tiktok.com',
  },
  ttsticker: {
    base: 'https://zocialcomment.com',
    web: 'https://www.tiktok.com',
  },
  pinterest: {
    base: 'https://www.pinterest.com',   // .pin (scrape, tanpa key)
  },
  soundcloud: {
    search: 'https://m.soundcloud.com',
    convert: 'https://convertico.com',
  },
  amprem: {
    base: 'https://am.zervida.my.id',
  },
  lrclib: {
    base: 'https://lrclib.net',          // lirik
  },
  vidlirik: {                           // .vidlirik — video lirik. TANPA API key. Semua alamat di bawah gratis; lirik utama = layanan.lrclib.base
    fontcdn: 'https://cdn.jsdelivr.net/npm/@fontsource',   // HANYA cadangan: font utama sudah ikut di Mora/Assets/Fonts/vidlirik (lokal)
    audioMaksDetik: 90,                 // cari audio maksimal sekian detik; lewat = lanjut render TANPA audio (dulu bisa puluhan menit)
    renderMaksMenit: 8,                 // anggaran waktu render; kalau perkiraannya lebih lama, fps otomatis turun (120 -> 60 -> 30)
    fontOnline: true,                   // false = jangan pernah unduh font (pakai file lokal saja)
    netease: 'https://music.163.com',   // cadangan lirik tersinkron bila LRCLIB tidak punya
    youtube: 'https://www.youtube.com', // pencarian audio (cadangan)
    sumberAudio: ['play', 'ytdlp', 'ytdl', 'piped', 'api'],  // urutan sumber audio bila tidak reply audio. Hapus 'piped' & 'api' = hanya mesin lokal (.play, yt-dlp, ytdl-core)
    piped: ['https://pipedapi.kavin.rocks', 'https://api.piped.private.coffee'],
    audioApi: [                         // pengunduh audio pihak ketiga (tanpa key); {url} = tautan YouTube
      'https://api.siputzx.my.id/api/d/ytmp3?url={url}',
      'https://api.ryzumi.vip/api/downloader/ytmp3?url={url}',
      'https://api.nekolabs.web.id/downloader/youtube/v1?url={url}&format=mp3',
      'https://api.vreden.my.id/api/v1/download/youtube/audio?url={url}&quality=128',
    ],
  },
  lyricsovh: {
    base: 'https://api.lyrics.ovh',
  },
  spotify: {
    web: 'https://open.spotify.com',     // hanya untuk tautan lagu yang ditampilkan
  },
  imgproxy: {
    wsrv: 'https://wsrv.nl',             // cadangan unduh foto aset bila host asli tidak membalas
    weserv: 'https://images.weserv.nl',
  },
  gemini: {
    base: 'https://gemini.google.com',
  },
  gptweb: {
    talkai: 'https://talkai.info',
    situs: [
      {
        nama: 'chatgptfree.ai',
        url: 'https://chatgptfree.ai',
        postId: '11',
      },
      {
        nama: 'chatgptdemo.net',
        url: 'https://chatgptdemo.net',
        postId: '58',
      },
      {
        nama: 'chatgpt4online.org',
        url: 'https://chatgpt4online.org',
        postId: '2',
      },
      {
        nama: 'onlinechatgpt.org',
        url: 'https://onlinechatgpt.org',
        postId: '2',
      },
      {
        nama: 'chatgptlogin.ac',
        url: 'https://chatgptlogin.ac',
        postId: '2',
      },
      {
        nama: 'aichatfree.info',
        url: 'https://aichatfree.info',
        postId: '2',
      },
      {
        nama: 'freechatgpt.chat',
        url: 'https://freechatgpt.chat',
        postId: '2',
      },
      {
        nama: 'chatgptonline.net',
        url: 'https://chatgptonline.net',
        postId: '2',
      },
    ],
  },
  nominatim: {
    base: 'https://nominatim.openstreetmap.org',
  },
  osrm: {
    base: 'https://router.project-osrm.org',
  },
  ssweb: {
    snap: 'https://shinana-bentosnap.hf.space/api',
    thum: 'https://image.thum.io/get',
    psi: 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed',
  },
  tempmail: {
    base: 'https://tempail.top/api',
  },
  ytmp3: {
    home: 'https://id.ytmp3.mobi',
    init: 'https://d.ymcdn.org',
    izuka: 'https://my.izuka-api.xyz',
    thumb: 'https://i.ytimg.com',
  },
  shazam: {
    amp: 'https://amp.shazam.com',       // .shazam — kenali lagu (tanpa API key, fingerprint dibuat di bot, butuh ffmpeg)
    cdn: 'https://cdn.shazam.com',
    www: 'https://www.shazam.com',       // hanya untuk pemetaan ID Apple -> Shazam (opsional)
    itunes: 'https://itunes.apple.com',  // .shazam cari <judul>
  },
  loker: {
    himalayas: 'https://himalayas.app',
    remotive: 'https://remotive.com',
  },
  harilibur: {
    a: 'https://api-harilibur.vercel.app',
    b: 'https://api-hari-libur.vercel.app',
    c: 'https://dayoffapi.vercel.app',
    nager: 'https://date.nager.at',
  },
  wilayah: {
    utama: 'https://wilayah.id/api',
    cadangan: 'https://api.datawilayah.com/api',
  },
};
