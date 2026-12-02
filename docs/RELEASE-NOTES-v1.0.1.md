# VidPrompt v1.0.1 (versionCode 2)

Update pertama VidPrompt: seluruh perbaikan aksesibilitas & mobile dari audit 2026-12-02, penghapusan em dash, dan penerapan `DESIGN.md` (tampilan baru). Tidak ada perubahan struktur data dan tidak ada izin baru; data project lama tetap terbaca.

## Unduh
- `VidPrompt-1.0.1-release.apk` — APK release yang ditandatangani (package `id.vidprompt.app`, minSdk Android 8.0/API 26, targetSdk 34, **tanpa izin INTERNET**), 1.812.252 byte.
- `SHA256SUMS.txt` — checksum: v1.0.1 `68b6e5c9e1befaf0af2752b5285dd8e78acefba3e9aa5b02f05cd3090efe4775`.

Sertifikat penandatangan (sama dengan v1.0.0, sehingga bisa dipasang di atas v1.0.0 tanpa kehilangan data): `CN=VidPrompt, OU=Mobile, O=VidPrompt, L=Jakarta, ST=Jakarta, C=ID` · SHA-256 `40c7dc75069e94a199fd75a13c149f9ab073511111d1a55707b821a35c903f72`.

## Pemasangan (update dari v1.0.0)
Salin APK ke HP → buka file → **Pasang** (izinkan "Instal aplikasi tidak dikenal" bila diminta). Tanda tangan sama dan versionCode lebih tinggi (2 > 1), jadi Android memasangnya sebagai update; data tetap ada. Bila diminta mencopot versi lama, **jangan** dicopot dulu (data akan hilang) – pasang langsung di atasnya.

## Yang berubah sejak v1.0.0
**Tampilan (DESIGN.md)**
- Tema terang baru: latar krem, kartu putih, satu aksen teal; sidebar gelap sebagai satu-satunya blok kontras. Ikon launcher baru (teal, satu aksen).
- Font Plus Jakarta Sans (antarmuka) dan JetBrains Mono (blok prompt) dibundel di dalam aplikasi (offline, OFL).
- Tombol: Primary/Secondary/Ghost/Destructive dengan tinggi minimal 44 px, ring fokus 2 px; maksimal satu tombol utama per layar (di Generator, setelah prompt dibuat tombol utama berpindah ke **Salin prompt**).
- Generator: tile status (Character Bible, BAHAN produk, input template) dengan ikon, label, dan satu baris status; kartu hasil menampilkan judul dulu dan tombol **Salin prompt** di pojok.
- Label sentence case dan kata kerja jelas: "Buat prompt", "Salin prompt", "Salin isi saja", "Tambah produk", "Tambah template", "Ekspor/Impor", "Simpan dan kunci".
- Pesan kesalahan form tampil di bawah input (bukan toast) dan hilang saat diisi.
- Emoji di antarmuka diganti ikon SVG; lebar konten maksimum 1120 px; baris teks panjang maksimum 70 karakter.

**Aksesibilitas & mobile (audit 2026-12-02)**
- Fokus keyboard tetap di dalam modal dan drawer (Escape menutup, fokus kembali ke pembuka); latar dibuat `inert` saat modal/drawer terbuka.
- Semua target sentuh ≥ 44×44 px; picker file CSV dapat dijangkau dan dibuka dengan keyboard; label aksesibel untuk foto produk dan input template.
- Header menempel di atas saat digulir; hasil generate memiliki judul, fokus, dan digulir ke tampilan.
- Satu H1 (nama project) dan `aria-current` pada tab aktif; nama project panjang tampil 2 baris dengan nama lengkap di `title`.
- `prefers-reduced-motion` dihormati (transisi dan smooth scroll dinonaktifkan).
- Tidak ada scroll horizontal di semua halaman (360/375/768/1440 px).

**Teks**
- Em dash (—) dihapus dari seluruh antarmuka dan dari prompt hasil; header prompt keluaran kini `## TUGAS: …`, `## CHARACTER BIBLE (WAJIB, TERKUNCI, …)`, `## BAHAN PRODUK: …`.

## Verifikasi build
- `apksigner verify`: Verifies · v2 scheme true · sertifikat DN di atas.
- `aapt2 dump badging`: `id.vidprompt.app` versionCode 2 versionName 1.0.1, sdkVersion 26, targetSdkVersion 34; satu-satunya izin `id.vidprompt.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` (internal androidx), tanpa `android.permission.INTERNET`.
- Aset di dalam APK memuat `assets/www/fonts/` (2 woff2 + 2 lisensi OFL).
- Suite sebelum build: logika inti 17/17, UI 118/118 (termasuk 28 aturan DESIGN.md), aksesibilitas/mobile 58/58; kontras token 27/27 pasangan.

## Belum ada / belum diuji
- Integrasi model AI (Gemini dll.) belum diimplementasikan; tidak ada data yang dikirim ke layanan mana pun.
- Belum diuji pada HP/emulator Android sungguhan (lingkungan build tanpa perangkat); font bundel dan ikon launcher baru hanya diverifikasi di Chromium headless dan lewat isi APK.
- Tema gelap belum ada (keputusan desain: terang + satu blok gelap).

**Checksum SHA-256 APK v1.0.1:** `68b6e5c9e1befaf0af2752b5285dd8e78acefba3e9aa5b02f05cd3090efe4775`
