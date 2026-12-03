# VidPrompt v1.2.4 – Koreksi warna ikon

**Tanggal:** 2026-12-03 · **versionCode 11 / versionName 1.2.4** · package `id.vidprompt.app` (terpasang di atas v1.0.x–v1.2.3 tanpa uninstall) · Android 8.0 (API 26) ke atas.

Rilis koreksi atas v1.2.3. Pada v1.2.3 semua ikon ikut diubah warnanya, padahal permintaan pemilik hanya untuk ikon logo. Rilis ini mengembalikan ikon antarmuka ke warna aslinya.

## Perubahan

| Area | v1.2.3 | Sesudah (v1.2.4) |
|---|---|---|
| Ikon antarmuka (duplikat, hapus, salin, dan lainnya) | dipaksa memakai warna token | **dikembalikan persis ke warna paket asli seperti v1.2.2** (pink, biru, kuning paket, krem, hijau); terverifikasi identik dengan file v1.2.2 |
| Ikon logo (launcher, sidebar, favicon) | latar putih, karakter kuning | **tetap** sesuai permintaan pemilik (hanya ikon logo yang diwarnai ulang) |

## Bukti uji (2026-12-03)

| Suite | Hasil |
|---|---|
| `node --test tests/core.test.js` | **28/28** |
| `tests/ui/ui.test.cjs` | **149/149** |
| `tests/ui/a11y.test.cjs` | **60/60** |
| APK | `apksigner verify` **Verifies** · vc 11 / vn 1.2.4 · sertifikat sama dengan semua rilis sebelumnya |
