# VidPrompt v1.1.0 — Bank universal (Character · Produk · Template)

**Tanggal:** 2026-12-02 · **versionCode 5 / versionName 1.1.0** · package `id.vidprompt.app` (tetap; terpasang di atas v1.0.x tanpa uninstall) · Android 8.0 (API 26) ke atas.

## Mengapa rilis ini

Temuan pemilik (ROADMAP ARCH-01, audit `audit/architecture/audit-004-bank-universal-2026-12-02.md`): sejak v1.0.x, character, produk, dan template disimpan **per project**, sehingga harus dibuat ulang untuk setiap project. Analisis ini **benar** dan diperbaiki di v1.1.0: ketiganya kini hidup di **satu bank universal** yang bisa dipakai semua project; project hanya **memilih** yang akan dipakai.

## Perubahan utama

| Area | Sebelum (v1.0.x) | Sesudah (v1.1.0) |
|---|---|---|
| Penyimpanan | `project.character`, `project.products[]`, `project.templates[]` | `library { products, characters, templates }` global; project menyimpan `characterId`, `activeProductId`, `activeTemplateId` |
| Navigasi | Tab project: Generator · Character · Produk · Template · Riwayat | Sidebar: halaman **Bank** (Produk · Character · Template) + **Backup & Pengaturan**; tab project: **Generator · Riwayat** (Pengaturan project lewat ikon ⚙) |
| Project baru | Harus mengisi character & produk dari nol | Cukup **memilih** dari dropdown di Generator; character/produk aktif project lain langsung tersedia |
| Hapus entitas bank | Hanya berdampak pada project itu | Bila masih dirujuk project lain → **ditolak** dengan dialog yang menjelaskan project mana yang memakainya |
| Ubah character terkunci | Berdampak pada satu project | Berdampak pada **semua project** yang memakainya; teks konfirmasi dan log diperbarui |
| Template bawaan | Di setiap project | Di-seed **sekali** ke bank; "Pulihkan bawaan" bersifat global (5 template) |
| Impor CSV | Masuk ke project aktif | Masuk ke **bank** (tersedia untuk semua project) |
| Duplikat project | Menyalin seluruh entitas | Menyalin **pilihan** (`characterId`, `activeProductId`, `activeTemplateId`) + draf + riwayat |
| Riwayat | Snapshot | **Tetap snapshot** (tidak berubah saat entitas bank diedit) |

## Migrasi data lama (otomatis, saat aplikasi dibuka)

1. Data v1 dideteksi lewat `VP.isLegacyData()`; **salinan data lama** disimpan dulu (`vidprompt.data.v1.pre-v2-<ISO>` di localStorage / `savePreV2` di bridge native) sebelum apa pun diubah.
2. Semua character, produk, dan template dari semua project dipindahkan ke bank. Duplikat **identik** digabung; yang **hampir sama** disimpan **keduanya** dan ditandai **"kemungkinan duplikat"** (`possibleDuplicate`). Character kosong (belum diisi) tidak dipindahkan.
3. Setiap project tetap merujuk entitas yang sama seperti sebelumnya; nama project, kode, draf, dan riwayat tidak berubah.
4. Ringkasan migrasi ditampilkan **sekali** (modal) dan tidak muncul lagi saat aplikasi dibuka ulang.
5. Impor **backup v1** tetap didukung (dipindahkan ke bank saat impor).

## Backup

- Format baru `vidprompt-backup` **v2**: `{ format, version: 2, kind, exportedAt, app, includesReferencePhotos, activeProjectId, library, projects }`.
- "Ekspor project ini" mandiri: hanya membawa entitas bank yang **dirujuk** project itu.
- "Ekspor semua project": membawa **seluruh bank**.
- Impor: pilihan *salinan baru* atau *ganti data yang dituju* (diganti seluruhnya, dengan konfirmasi tambahan).

## Perbaikan lain

- **Satu tombol primary per layar** (DESIGN.md): di Bank Character, tombol "Tambah character" menjadi sekunder bila editor "Simpan dan kunci" terbuka; sebelumnya dua primary tampil bersamaan.
- Ikon **Bank** (Lucide `boxes`, ISC) di sidebar.
- Jendela modal saat migrasi dan dialog penolakan hapus memakai komponen modal yang sama (fokus terjaga, Esc untuk menutup).

## Bukti uji (2026-12-02)

| Suite | Hasil | Catatan |
|---|---|---|
| `node --test tests/core.test.js` | **28/28** | termasuk migrasi v1→v2, dedupe, penanda duplikat, hapus-ditolak, ekspor mandiri, backup v2 |
| `tests/ui/ui.test.cjs` (Playwright) | **146/146** | HP 360×740 (16 alur), migrasi v1 (2), desktop 1280×800 (5), tablet 820×1180 (2), 12 aturan DESIGN.md |
| `tests/ui/a11y.test.cjs` | **60/60** | ditambah `aria-current` tautan Bank & `aria-pressed` sub-tab |
| Uji asap v1.1.0 (skrip lokal) | **44/44** | migrasi → modal sekali → buka ulang tanpa modal; project baru → pilih dari bank; hapus entitas dirujuk → ditolak |
| Kontras token `design-contrast.cjs app` | **27/27** | hex di luar `:root`: 0 |
| Font bundel `fonts-verify.cjs` | **lolos** | PJS 400/500/700 + JBM 400/500 termuat dari bundel; tanpa overflow 375/768/1440 |
| Screenshot | `audit/screenshots/v1.1.0/` | generator (HP & desktop), drawer, modal CSV, 3 tab Bank |
| APK | `apksigner verify` **Verifies** (skema v2) · `aapt2 dump badging` `id.vidprompt.app` vc 5 / vn 1.1.0, minSdk 26, targetSdk 34 | sertifikat SHA-256 `40c7dc75069e94a199fd75a13c149f9ab073511111d1a55707b821a35c903f72` (sama dengan v1.0.0–v1.0.3) |

APK: `VidPrompt-1.1.0-release.apk` · 1.825.044 byte · SHA-256 `39b233c292efe12375d08ed21060fae32095f4f2de4dd80d07c983b1b04138c4`.

**Belum diuji**: tidak dijalankan di HP/emulator Android sungguhan (lingkungan build tidak menyediakan perangkat); screen-reader (TalkBack) dan Lighthouse belum dijalankan. Uji data-migrasi dilakukan pada data tiruan di Chromium, bukan pada data nyata pemilik.

## Catatan upgrade

- Data v1.0.x otomatis dimigrasikan saat pertama kali dibuka; salinan data lama disimpan (lihat di atas).
- Tidak ada perubahan izin (tetap tanpa `INTERNET`), tidak ada perubahan kunci penandatanganan.
- Setelah yakin semua data benar, salinan pre-v2 dapat diabaikan (tidak dibaca lagi oleh aplikasi).
