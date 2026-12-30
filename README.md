# Lucius MD

Bot WhatsApp serbaguna buatan **ZammsDev**, berbasis `zammsdev-baileys`. Lebih dari 1.000 command.

## Fitur
| Kategori | Isi |
| --- | --- |
| Game & RPG | tebak-tebakan, spy, kuis, adu anime, RPG |
| Group | welcome, warn, proteksi, jadwal buka/tutup, votekick, topchat |
| Stiker & Tools | stiker, edit gambar, PDF, email sementara, hitung jarak |
| Music & Downloader | cari dan unduh lagu, efek audio, TikTok, Instagram |
| AI & Search | Lucius AI, GPT, Gemini, pencarian, stalk |
| Lainnya | komik, anime, menfess, primbon, CapCut, fake, channel |

## Persiapan
- Node.js 20.6 atau lebih baru
- Koneksi internet (paket dan ffmpeg dipasang otomatis)

## Cara pasang
1. Ekstrak, lalu buka terminal di folder ini.
2. Buka `settings/config.js`, isi `owner` dengan nomor kamu, contoh `['628xxxxxxxxxx']`.
3. Jalankan:

```
npm install
npm start
```

4. Masukkan nomor bot, lalu ketik kode pairing di WhatsApp > Perangkat tertaut > Tautkan dengan nomor telepon.

Nomor owner harus berbeda dengan nomor bot.

## Pemakaian
- `.menu` pilih kategori, `.allmenu` semua command.
- `.me` kartu profil, `.limit` sisa limit harian.
- `.lucius` bantuan AI.

## Pengaturan (`settings/config.js`)
| Opsi | Fungsi |
| --- | --- |
| `owner` | Nomor pemilik bot (wajib) |
| `pairingNumber` | Nomor bot, kosong = ditanya saat jalan |
| `mode` | `public` atau `self` |
| `prefix` | Awalan command |
| `smallCaps` | Huruf tampilan monospace |

## Catatan
- Fitur downloader, search, musik, dan AI memakai layanan pihak ketiga yang bisa berubah kapan saja.
- Jangan bagikan folder `storage/` dan isi `database/`: berisi sesi WhatsApp dan data pengguna.

## Kontak
- Saluran: https://whatsapp.com/channel/0029Vb8N52o5fM5ha6ePV21k

Hak cipta © 2026 ZammsDev. Lihat file `LICENSE`.
