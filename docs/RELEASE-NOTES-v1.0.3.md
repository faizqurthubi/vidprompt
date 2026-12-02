# VidPrompt v1.0.3 (versionCode 4)

Update tampilan: **ikon launcher & merek baru** (balon prompt) dan **ikon Lucide di seluruh tombol perintah & navigasi**. Tidak ada perubahan struktur data, format, atau izin; data project lama tetap terbaca.

## Unduh
- `VidPrompt-1.0.3-release.apk` — APK release yang ditandatangani (package `id.vidprompt.app`, minSdk Android 8.0/API 26, targetSdk 34, **tanpa izin INTERNET**), 1.817.136 byte.
- `SHA256SUMS.txt` — checksum: v1.0.3 `ae4a2739648015b7f9fe7cba47629bc8463748f586902fe3fd015990f58a3dde`.

Sertifikat penandatangan (sama dengan v1.0.0–v1.0.2, sehingga bisa dipasang di atasnya tanpa kehilangan data): `CN=VidPrompt, OU=Mobile, O=VidPrompt, L=Jakarta, ST=Jakarta, C=ID` · SHA-256 `40c7dc75069e94a199fd75a13c149f9ab073511111d1a55707b821a35c903f72`.

## Pemasangan (update dari v1.0.0 / v1.0.1 / v1.0.2)
Salin APK ke HP → buka file → **Pasang** (izinkan "Instal aplikasi tidak dikenal" bila diminta). Tanda tangan sama dan versionCode lebih tinggi (4 > 3), jadi Android memasangnya sebagai update; data tetap ada. Bila diminta mencopot versi lama, **jangan** dicopot dulu (data akan hilang) – pasang langsung di atasnya.

## Yang berubah
**Ikon launcher & merek**
- Ikon aplikasi baru: balon bicara berisi simbol prompt `>_`, garis putih di latar teal (ditelusuri ulang menjadi vektor dari "Simple Prompt icon" — Rikas Dzihab, Vecteezy; lisensi Free dengan atribusi, lihat README §8c). Ikon bertema (monochrome, Android 13+) ikut disediakan. Merek di sidebar memakai bentuk yang sama (sebelumnya segitiga play).

**Ikon perintah (Lucide, lisensi ISC disertakan di `assets/www/licenses/lucide.txt`; tanpa CDN, tetap offline)**
- Tombol ikon-saja untuk aksi baris yang berulang: **Atur** (⚙ `settings`), **Ubah** (`pencil`), **Hapus** (`trash-2`, merah), **Duplikat** (`copy`) pada produk & template; **Buka** (`eye`), **Salin isi** (`copy`), **Hapus** (`trash-2`) pada riwayat; **Hapus foto** (`trash-2`). Semua berukuran 44×44 dan membawa nama aksesibel (`aria-label`/`title`) dengan kata kerja yang sama seperti sebelumnya.
- Ikon + teks pada aksi lain: Buat prompt, Salin prompt, Salin isi saja, Tambah produk/template/input, Impor CSV, Unduh contoh CSV, Pratinjau, Simpan, Buka kunci, Simpan dan kunci, Pulihkan bawaan, Jadikan aktif, Pakai, Ekspor, Impor, Project baru, Buat project, Duplikat, Hapus project….
- Navigasi (Generator, Character, Produk, Template, Riwayat, Backup & Pengaturan) memakai ikon + teks; di layar sempit (<640 px) tab menampilkan teks saja.
- Label "+ Produk" diseragamkan menjadi "Tambah produk". Tombol **Batal**, **Lanjutkan**, dan **Tutup** tetap berupa teks (X penutup modal memakai ikon Lucide `x`).

## Verifikasi build
- `apksigner verify`: Verifies · v2 scheme true · sertifikat DN di atas.
- `aapt2 dump badging`: `id.vidprompt.app` versionCode 4 versionName 1.0.3, sdkVersion 26, targetSdkVersion 34; satu-satunya izin `id.vidprompt.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` (internal androidx), tanpa `android.permission.INTERNET`.
- Suite sebelum build: logika inti 17/17, UI 118/118 (termasuk 28 aturan DESIGN.md), aksesibilitas/mobile 58/58 (termasuk target sentuh ≥44 px dan nama aksesibel), kontras token 27/27.
- Tangkapan layar Chromium (desktop 1280 & mobile 360): `audit/screenshots/icons-v1.0.3/`.

## Belum diuji
- **Belum diuji pada HP Android nyata**: tampilan ikon launcher di launcher sebenarnya (masker squircle/lingkaran, ikon bertema), ikon di WebView Android, dan perbaikan pemilih dokumen CSV (BARU-04, sejak v1.0.2).
- Integrasi model AI belum diimplementasikan; tidak ada data yang dikirim ke layanan mana pun.

**Checksum SHA-256 APK v1.0.3:** `ae4a2739648015b7f9fe7cba47629bc8463748f586902fe3fd015990f58a3dde`
