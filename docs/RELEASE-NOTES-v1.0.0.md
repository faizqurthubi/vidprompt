# VidPrompt v1.0.0 (versionCode 1)

Rilis pertama VidPrompt — aplikasi Android penyusun prompt video produk Shopee berbasis project, Character Bible, BAHAN produk, dan template.

## Unduh
- `VidPrompt-1.0.0-release.apk` — APK release yang ditandatangani (package `id.vidprompt.app`, minSdk Android 8.0/API 26, targetSdk 34, **tanpa izin INTERNET**).
- `SHA256SUMS.txt` — checksum untuk memverifikasi berkas APK: `e0dce28a0939ca90d1d559c795771888bf6ecdcce818f623c5fabd303e2a0f43`.

Sertifikat penandatangan: `CN=VidPrompt, OU=Mobile, O=VidPrompt, L=Jakarta, ST=Jakarta, C=ID` · SHA-256 `40c7dc75069e94a199fd75a13c149f9ab073511111d1a55707b821a35c903f72`.

## Pemasangan
Salin APK ke HP (Android 8+) → buka file → izinkan “Instal aplikasi tidak dikenal” bila diminta → Pasang. Tidak perlu coding. Update berikutnya dipasang di atas aplikasi ini (tanda tangan sama, versionCode lebih tinggi).

## Isu rilis
- Manajemen project: buat, ganti nama/kode, duplikat (ID baru, riwayat tidak disalin), hapus dengan konfirmasi; sidebar di desktop/tablet, drawer di HP.
- Character Bible 13 field dengan penguncian, konfirmasi perubahan, log hanya saat ada perubahan.
- Product Bank + status BAHAN otomatis, penanda “Belum diketahui”/“Tidak berlaku”, impor CSV dengan pratinjau & kesalahan per baris.
- Prompt Bank: 5 template bawaan (Storyboard, Gambar, Video Bagian 1 & 2, Video Tunggal) + template kustom; Character Bible & BAHAN selalu disisipkan sebagai bagian wajib.
- Generator: blokir bila character belum dikunci/lengkap, BAHAN kurang, atau input wajib kosong; hasil fenced block + **Copy Prompt** / **Salin Isi Saja**.
- Riwayat snapshot per project; backup JSON berversi (satu/semua project) dengan validasi, ringkasan, dan konfirmasi penggantian data.
- Data contoh “Celana Jogger Baho” bertanda DATA CONTOH.

## Belum ada
- Integrasi model AI (Gemini dll.) — rencana pengembangan; tidak ada data yang dikirim ke layanan mana pun.
- Pengujian pada perangkat Android fisik belum dilakukan di lingkungan build (lihat `docs/TEST-REPORT.md`).

**Checksum SHA-256 APK:** `e0dce28a0939ca90d1d559c795771888bf6ecdcce818f623c5fabd303e2a0f43`
