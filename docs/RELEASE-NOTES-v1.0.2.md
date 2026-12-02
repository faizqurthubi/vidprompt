# VidPrompt v1.0.2 (versionCode 3)

Perbaikan satu bug Android: tombol **Pilih file CSV** pada *Impor produk dari CSV* membuka pemilih **foto** (hanya gambar yang bisa dipilih), sehingga file CSV tidak bisa dipilih. Kini WebView membuka **pemilih dokumen Android** yang disaring ke `text/csv` / `text/plain`; pemilih foto tetap dipakai khusus untuk foto produk.

## Unduh
- `VidPrompt-1.0.2-release.apk` — APK release yang ditandatangani (package `id.vidprompt.app`, minSdk Android 8.0/API 26, targetSdk 34, **tanpa izin INTERNET**), 1.812.908 byte.
- `SHA256SUMS.txt` — checksum: v1.0.2 `a19fb1330c82ecfa0666d563d00e2490ead49221e9ca4164f7ab88702a2b746a`.

Sertifikat penandatangan (sama dengan v1.0.0 dan v1.0.1, sehingga bisa dipasang di atas keduanya tanpa kehilangan data): `CN=VidPrompt, OU=Mobile, O=VidPrompt, L=Jakarta, ST=Jakarta, C=ID` · SHA-256 `40c7dc75069e94a199fd75a13c149f9ab073511111d1a55707b821a35c903f72`.

## Pemasangan (update dari v1.0.0 / v1.0.1)
Salin APK ke HP → buka file → **Pasang** (izinkan "Instal aplikasi tidak dikenal" bila diminta). Tanda tangan sama dan versionCode lebih tinggi (3 > 2 > 1), jadi Android memasangnya sebagai update; data tetap ada. Bila diminta mencopot versi lama, **jangan** dicopot dulu (data akan hilang) – pasang langsung di atasnya.

## Yang berubah
- **Impor produk → Pilih file CSV (Android)**: pemilih dokumen dengan filter `text/csv`/`text/plain`, bukan galeri. Penyebab: `onShowFileChooser` di `MainActivity.kt` selalu membuka pemilih `image/*` untuk semua `<input type="file">`, mengabaikan atribut `accept`. Bug ada sejak v1.0.0 dan tidak tertangkap uji Playwright karena Chromium menghormati `accept`.
- Tidak ada perubahan struktur data, format, atau izin.

## Catatan format
Impor produk mendukung **CSV** (atau tempel isi CSV ke kotak teks). **XLS/XLSX belum didukung.** Dari Excel/Google Sheets: *File → Save as / Download → CSV (Comma delimited)*. Kolom: `nama, link, kategori, masalah, pengalaman, kekurangan, alternatif, visual, konsistensi`; tombol **Unduh contoh CSV** tersedia di dialog impor.

## Verifikasi build
- `apksigner verify`: Verifies · v2 scheme true · sertifikat DN di atas.
- `aapt2 dump badging`: `id.vidprompt.app` versionCode 3 versionName 1.0.2, sdkVersion 26, targetSdkVersion 34; satu-satunya izin `id.vidprompt.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` (internal androidx), tanpa `android.permission.INTERNET`.
- Aset di dalam APK memuat `assets/www/fonts/` (2 woff2 + 2 lisensi OFL); `app.js` memuat fallback versi "1.0.2 (web preview)".
- Suite sebelum build: logika inti 17/17, UI 118/118, aksesibilitas/mobile 58/58.

## Belum diuji
- **Perbaikan pemilih dokumen ini belum diuji pada HP Android nyata** (lingkungan build tanpa perangkat/emulator); hanya diverifikasi lewat kompilasi, isi APK, dan logika `acceptMimeTypes()`. Mohon uji: *Product Bank → Impor CSV → Pilih file CSV* → pemilih dokumen (bukan galeri) terbuka dan file `.csv` bisa dipilih.
- Integrasi model AI belum diimplementasikan; tidak ada data yang dikirim ke layanan mana pun.

**Checksum SHA-256 APK v1.0.2:** `a19fb1330c82ecfa0666d563d00e2490ead49221e9ca4164f7ab88702a2b746a`
