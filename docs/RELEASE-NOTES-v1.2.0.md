# VidPrompt v1.2.0 – Wajah baru mengikuti gaya Tuckii

**Tanggal:** 2026-12-03 · **versionCode 7 / versionName 1.2.0** · package `id.vidprompt.app` (terpasang di atas v1.0.x–v1.1.1 tanpa uninstall) · Android 8.0 (API 26) ke atas.

Rilis ini mengganti seluruh bahasa visual aplikasi mengikuti prinsip yang terukur dari landing page Tuckii: palet kertas-tinta-kuning, font Sora dan Caveat, tombol yang terasa ditekan, dan teks yang jauh lebih ringkas. Maskot, stiker, foto, teks, dan logo Tuckii tidak disalin; yang diambil hanya prinsip dan tekniknya (keputusan pemilik, 3 Desember 2026, `DESIGN.md` v2).

## Perubahan

| Area | Sebelum (v1.1.1) | Sesudah (v1.2.0) |
|---|---|---|
| Palet | krem `#F6F4EF`, teal `#0F5C5A`, border abu `#E3DFD6` | kertas `#FFFBF1`, tinta `#161714`, kuning `#FFD166`, stempel `#C8203F`, garis `#D3CEC1`, plus enam warna pelangi kategori |
| Font | Plus Jakarta Sans + JetBrains Mono | **Sora** (400–800) untuk UI, **Caveat** untuk angka lencana dan catatan tangan, JetBrains Mono tetap khusus blok prompt; lisensi OFL disertakan |
| Tombol | border 1px, tanpa bayangan | border 2px tinta + bayangan keras; hover naik 2px, ditekan turun 2px dan bayangan hilang; focus ring 3px |
| Hierarki | semua kartu sama rata | gaya tegas hanya untuk tombol utama, blok hasil, lencana nomor, dan status mendesak |
| Judul langkah | teks "1 · Character" | lencana bundar warna bergilir (pink, cyan, kuning, ungu, biru) berangka font Caveat |
| Dropdown | 3 `<select>` bawaan browser | dropdown buatan dengan keyboard lengkap (panah, Enter, Escape, Home/End, ketik untuk mencari) |
| Checkbox/radio | tampilan bawaan | digambar sendiri (border tinta), elemen input tetap agar aksesibel |
| Radius | 10/16/999 | skala Tuckii 10/12/14/16/20–22/999, semua sudut membulat |
| Teks | 780 kata di 5 layar, paragraf panjang, baris titik tengah, label "(dari ...)" | Generator 106, Riwayat 66, Bank 110, Backup 116 kata; tanpa paragraf panjang dan titik tengah |

## Angka teks per layar

| Layar | v1.1.1 | v1.2.0 | Anggaran (DESIGN.md v2) |
|---|---|---|---|
| Generator | 206 kata | 106 kata | maks 140 |
| Bank | 214 kata | 110 kata | maks 130 |
| Backup | 228 kata | 116 kata | maks 120 |

## Bukti uji (2026-12-03)

| Suite | Hasil | Catatan |
|---|---|---|
| `node --test tests/core.test.js` | **28/28** | logika inti tidak berubah |
| `tests/ui/ui.test.cjs` | **146/146** | interaksi dropdown kini memakai widget buatan; asersi token lama diperbarui ke nilai v2 |
| `tests/ui/a11y.test.cjs` | **60/60** | focus ring dropdown buatan lulus uji kontras 3:1 |
| Kontras token `design-contrast.cjs app` | **33/33** | bukti `audit/raw/design-contrast-app-2026-12-03.json`; hex di luar `:root`: 0 |
| axe-core (Generator dan Backup) | **0 pelanggaran** | WCAG 2.0/2.1 A + AA |
| Kontrol browser bawaan di UI | **0** | `<select>`, input tanggal: tidak ada |
| APK | `apksigner verify` **Verifies** · `aapt dump badging` `id.vidprompt.app` vc 7 / vn 1.2.0, minSdk 26, targetSdk 34 | sertifikat SHA-256 `40c7dc75069e94a199fd75a13c149f9ab073511111d1a55707b821a35c903f72` (sama dengan v1.0.0–v1.1.1) |

## Belum diuji

Dropdown buatan, checkbox custom, dan metrik teks Sora belum diuji di perangkat Android nyata (masih dari Chromium headless). Mode gelap sengaja belum disertakan: token gelapnya sudah ada di `:root` dan dijadwalkan putaran berikutnya (keputusan pemilik, 3 Des 2026).

## Kredit pihak ketiga

Font Sora (The Sora Project Authors) dan Caveat (Impallari Type) di bawah lisensi SIL Open Font License 1.1, file lisensi disertakan di `app/src/main/assets/www/fonts/`. Plus Jakarta Sans dilepas dari bundel.
