# VidPrompt v1.2.3 – Warna ikon tunduk pada token

**Tanggal:** 2026-12-03 · **versionCode 10 / versionName 1.2.3** · package `id.vidprompt.app` (terpasang di atas v1.0.x–v1.2.2 tanpa uninstall) · Android 8.0 (API 26) ke atas.

Rilis kecil yang menertibkan warna: semua ikon dan logo kini memakai token warna aplikasi, tidak ada lagi warna mentah di luar daftar.

## Perubahan

| Area | Sebelum (v1.2.2) | Sesudah (v1.2.3) |
|---|---|---|
| Ikon logo (launcher, sidebar, favicon) | latar hijau limau `#B8FB00`, karakter pink `#FD8CC2`/`#FB7497` | latar **putih** token, karakter **kuning** token, garis **tinta** |
| Ikon antarmuka (with-icons-brutal) | warna mentah paket (`#FFD23F`, `#FF6BA8`, `#3DDC97`, `#4D7CFE`, `#FFFDF5`, `#16130F`) | dipetakan ke token: kuning paket -> **kuning**, aksen pink -> **kuning**, hijau -> **putih**, biru -> **biru kategori**, krem -> **kertas**, hitam -> **tinta** |
| Sub-tab Bank | mepet atas-bawah (sisa aturan lama) | ruang napas sama dengan tab Generator/Riwayat |

Terverifikasi: 0 warna di luar token tersisa di `icons.js`, `index.html`, `ic_launcher_foreground.xml`, dan `colors.xml`. Bentuk ikon dan logo tidak berubah sama sekali, hanya warnanya.

## Bukti uji (2026-12-03)

| Suite | Hasil |
|---|---|
| `node --test tests/core.test.js` | **28/28** |
| `tests/ui/ui.test.cjs` | **149/149** |
| `tests/ui/a11y.test.cjs` | **60/60** |
| APK | `apksigner verify` **Verifies** · vc 10 / vn 1.2.3 · sertifikat sama dengan semua rilis sebelumnya |

## Belum diuji

Tampilan ikon dan logo baru di launcher Android sungguhan (verifikasi dari Chromium dan build APK).

## Kredit pihak ketiga

- Bentuk ikon: **with-icons-brutal** v0.6.0 (MIT). Bentuk logo: aset milik pemilik (`logo_icon_vidprompt_baru.eps`).
- Font: Sora, Caveat, JetBrains Mono (SIL Open Font License 1.1).
