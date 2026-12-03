# VidPrompt v1.2.5 – Ikon hapus berwarna merah

**Tanggal:** 2026-12-03 · **versionCode 12 / versionName 1.2.5** · package `id.vidprompt.app` (terpasang di atas v1.0.x–v1.2.4 tanpa uninstall) · Android 8.0 (API 26) ke atas.

Rilis kecil sesuai permintaan pemilik: ikon tempat sampah (hapus) sekarang berwarna merah, bukan kuning.

## Perubahan

| Area | v1.2.4 | Sesudah (v1.2.5) |
|---|---|---|
| Ikon hapus (`trash`, `trash-2`) | isian kuning paket | isian **merah stempel `#C8203F`** (merah resmi aplikasi, senada dengan aksi berbahaya lain) |
| Ikon lain | warna paket | tidak berubah |

## Bukti uji (2026-12-03)

| Suite | Hasil |
|---|---|
| `node --test tests/core.test.js` | **28/28** |
| `tests/ui/ui.test.cjs` | **149/149** |
| `tests/ui/a11y.test.cjs` | **60/60** |
| APK | `apksigner verify` **Verifies** · vc 12 / vn 1.2.5 · sertifikat sama dengan semua rilis sebelumnya |
