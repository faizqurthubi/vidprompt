# VidPrompt v1.2.2 – Navigasi kontekstual, halaman awal baru, dan polesan nyaman pakai

**Tanggal:** 2026-12-03 · **versionCode 9 / versionName 1.2.2** · package `id.vidprompt.app` (terpasang di atas v1.0.x–v1.2.1 tanpa uninstall) · Android 8.0 (API 26) ke atas.

Rilis ini adalah putaran umpan balik langsung pemilik dari pemakaian di HP: shell navigasi dibuat kontekstual, halaman awal mengikuti alur kerja yang dimau, modal dan keyboard diperbaiki sampai ke akar masalahnya, serta sisa kotak dan tombol diseragamkan ke gaya brutal.

## Perubahan

| Area | Sebelum (v1.2.1) | Sesudah (v1.2.2) |
|---|---|---|
| Halaman awal | otomatis masuk project aktif | selalu dimulai dari halaman awal "+Project baru" setiap kali aplikasi dibuka dari keadaan tertutup; pindah aplikasi tidak mengganggu layar; project (termasuk contoh) tetap di sidebar |
| Navigasi | tab Generator/Riwayat tampil di semua halaman, judul selalu nama project | shell kontekstual: layar project memakai nama project + tab Generator/Riwayat; layar Bank/Backup memakai judul layar, sub-tab Bank pindah ke baris tab atas, tombol kembali 44px; tombol dot 3 (pengaturan project) hanya di layar project |
| Modal + keyboard | modal tertutup keyboard; tombol menempel ke tepi layar; ketuk di dalam modal menutup modal | lapisan modal mengikat viewport visual (tinggi keyboard real terbaca), modal mengambang dengan ruang nafas 12px + safe-area, ketuk di luar input hanya menutup keyboard, modal tertutup hanya oleh ketukan di luar atau tombol X |
| Kilat biru tap | muncul di Chrome/WebView | dihapus (`-webkit-tap-highlight-color`) |
| Header mobile | 236,5px (29,1% layar) | 178px (21,1%) |
| Kotak status & keluarganya | gaya lama bervariasi | semua kotak (status, checklist, placeholder, blok baca-saja, panel, tabel, fieldset) seragam gaya stiker brutal: border 2px tinta + bayangan keras |
| Tautan & tab | underline hitam, tab polos | underline kuning gaya stabilo; tab seperti tombol (stroke hitam, tekan saat hover/tekan), tab aktif kuning mengisi |
| Tipografi detail | nomor langkah kecil dan bergeser | lencana nomor 42px berangka Caveat 28px, center |

## Bukti uji (2026-12-03)

| Suite | Hasil | Catatan |
|---|---|---|
| `node --test tests/core.test.js` | **28/28** | fixture data contoh dibuat eksplisit |
| `tests/ui/ui.test.cjs` | **149/149** | termasuk A1 baru (halaman awal + project contoh di sidebar) |
| `tests/ui/a11y.test.cjs` | **60/60** | focus ring, hierarki judul layar, target sentuh |
| APK | `apksigner verify` **Verifies** · `aapt dump badging` `id.vidprompt.app` vc 9 / vn 1.2.2, minSdk 26, targetSdk 34 | sertifikat SHA-256 `40c7dc75069e94a199fd75a13c149f9ab073511111d1a55707b821a35c903f72` (sama dengan semua rilis sebelumnya) |

## Belum diuji

Perilaku keyboard sungguhan di berbagai merek HP (pengukuran memakai simulasi viewport), serta seluruh perubahan di perangkat Android nyata. Mode gelap masih ditunda sesuai keputusan pemilik.

## Catatan kecil

Bila Android mematikan proses aplikasi di latar belakang (jarang terjadi), saat kembali aplikasi dimuat ulang dan halaman awal muncul. Ini kelakuan sistem operasi, bukan aplikasi.

## Kredit pihak ketiga

- Ikon: **with-icons-brutal** v0.6.0 (MIT), lisensi di `app/src/main/assets/www/licenses/with-icons-brutal.txt`.
- Font: Sora, Caveat, JetBrains Mono (SIL Open Font License 1.1).
- Prinsip visual mengikuti pengukuran terhadap landing page Tuckii; aset merek Tuckii tidak digunakan.
