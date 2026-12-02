# audit/ — Audit UI VidPrompt (fase kritik, sebelum perbaikan)

Folder ini berisi **hanya** dokumentasi audit dan skrip pengukuran. Isinya tidak menyentuh source aplikasi di `app/`.

## Aturan fase ini (dari `HANDOFF-AI.md`)

1. Tidak ada perubahan source di luar `audit/` sampai pemilik **secara eksplisit menyetujui nomor temuan**.
2. `DESIGN.md` **tidak** dikarang oleh AI — isi (arah desain, palet, tipografi, jarak, radius) harus datang dari pemilik.
3. Pendekatan "Vanilla + Motion" adalah arah, bukan persetujuan: tanpa React, tanpa `package.json`/build step sebelum disetujui.
4. Temuan di luar daftar 18 hanya **dicatat**, dikerjakan setelah ditanya dulu.
5. Klaim harus berbasis data terkomputasi; bukan "sudah diuji di Android/screen reader/Lighthouse" jika belum.

## Isi

```
audit/
├── README.md                         ← file ini
├── anti-slop/
│   └── audit-001-2026-12-02.md       ← laporan kondisi SEBELUM: 18 temuan ↔ bukti terkomputasi
├── raw/
│   └── baseline-2026-12-02.json      ← hasil pengukuran mentah (3 viewport)
├── screenshots/
│   └── before/                       ← 7 screenshot bukti (mobile @2x, desktop @1x)
└── scripts/
    ├── baseline.cjs                  ← mengukur temuan 01–18 → raw/baseline-<tanggal>.json
    └── screenshots.cjs               ← menghasilkan screenshots/before/ atau after/ (argumen)
```

## Menjalankan ulang

Prasyarat: Node 20+ dan Playwright 1.49.1 dengan Chromium (di lingkungan ini: `/home/user/uitools/node_modules`).

```bash
cd /home/user/vidprompt
NODE_PATH=/home/user/uitools/node_modules node audit/scripts/baseline.cjs
NODE_PATH=/home/user/uitools/node_modules node audit/scripts/screenshots.cjs before   # atau: after
NODE_PATH=/home/user/uitools/node_modules node audit/scripts/baseline.cjs after      # label bebas: baseline/after/…
```

Skrip menjalankan server statis sendiri (port 8766 / 8768, hanya 127.0.0.1) yang melayani `app/src/main/assets/www/` — tidak perlu build Gradle dan tidak mengubah apa pun di `app/`.

## Pertanyaan wajib untuk pemilik (sebelum implementasi apa pun)

1. **Nomor temuan mana yang disetujui untuk dikerjakan?** (01–18; usulan prioritas handoff: 01–05 → 06, 07 → 03 → 08–10 → 12 → 11 → 13–17 → 18; temuan baru N1/N2 menunggu keputusan terpisah.)
2. **Apakah isi `DESIGN.md` sudah disediakan / disetujui?** Jika belum, AI tidak akan membuatnya. Arah "ElevateOS" disebut di handoff tetapi detailnya (palet, font, jarak, radius, bayangan) belum tersimpan di mana pun.
3. **Transisi motion mana yang dibutuhkan, dan bagaimana perilakunya saat `prefers-reduced-motion: reduce`?** (mis. drawer slide, modal fade, toast — atau tanpa motion sama sekali.)
4. **Bolehkah menambah `package.json` + build step untuk Motion, atau tetap aset statis (vanilla JS/CSS tanpa build)?**

## Definition of done per nomor yang disetujui

Catat kondisi before (screenshot/selector/computed style/geometry/perilaku) → ubah minimal → jalankan ulang Playwright di rute/viewport yang terdampak → uji keyboard, urutan fokus & focus ring, target sentuh, overflow, reduced motion → laporan before/after → suite yang ada tetap hijau (core 17/17, UI 90/0) → laporkan yang berubah, yang belum diuji, dan risiko.
