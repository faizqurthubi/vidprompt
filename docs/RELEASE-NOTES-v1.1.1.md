# VidPrompt v1.1.1 – Logo & ikon baru dari file pemilik

**Tanggal:** 2026-12-03 · **versionCode 6 / versionName 1.1.1** · package `id.vidprompt.app` (terpasang di atas v1.0.x–v1.1.0 tanpa uninstall) · Android 8.0 (API 26) ke atas.

## Perubahan

| Area | Sebelum (v1.0.3–v1.1.0) | Sesudah (v1.1.1) |
|---|---|---|
| Ikon launcher adaptif (`ic_launcher_foreground`) | trace Vecteezy "Simple Prompt icon" (garis putih 5/108) | **logo pemilik** (`VidPrompt_logo_icon.eps`, Adobe Illustrator 22, 2024) dikonversi ke vektor; **bentuk tidak diubah**; putih di atas aksen `#0F5C5A`; skala seragam ke zona aman ikon adaptif (Ø66 dp → logo 52,3 × 47,0 dp) |
| Monochrome (`ic_launcher_monochrome`, tema Android 13+) | trace yang sama | bentuk logo pemilik (sistem mewarnai) |
| Logo sidebar aplikasi (`.brand .logo`) | path stroke 20 px | path **fill** `currentColor` 22 px; viewBox rapat 3437 × 3084 (proporsional, rasio 1,114 : 1) |
| Favicon (`<link rel="icon">`) | kotak aksen + segitiga play | kotak aksen + logo pemilik (data-URI SVG) |

Tidak ada perubahan data, skema, fitur, atau perilaku lain. `docs/DESIGN.md` **tidak berubah**: tidak ada warna baru (latar launcher tetap `ic_launcher_background` `#0F5C5A`; sidebar memakai `--night`/`--on-night` yang sudah ada).

## Konversi & jaminan "bentuk tidak berubah"

1. `ps2pdf -dEPSCrop` (Ghostscript 10.05.1) → `pdftocairo -svg` → **3 path vektor** (balon = 2 kontur: luar + ekor dan lubang dalam; chevron `>`; garis `_`); rect artboard putih dibuang. Tanpa rasterisasi.
2. Hanya **transformasi similaritas**: skala seragam + translasi (skrip `audit/icons/logo-2026-12-03/build_assets.py`). Tidak ada regangan, pemotongan, atau penggabungan path.
3. **Bukti numerik:** render EPS asli (Ghostscript) vs SVG hasil konversi (Chromium) pada 1000 × 1000 → IoU mask gelap **99,57 %** (selisih hanya anti-alias 1 px di tepi).
4. Pratinjau (mask lingkaran & squircle 160 px; 96/64/48/32 px; sidebar; favicon) dan tangkapan layar aplikasi: `audit/icons/logo-2026-12-03/`.

## Kredit pihak ketiga

Atribusi Vecteezy (README §8c) **dihapus** karena ikon trace "Simple Prompt icon" sudah tidak dipakai. Logo adalah aset milik pemilik; file EPS **tidak** disertakan di repositori (hanya hasil konversi vektor).

## Bukti uji (2026-12-03)

| Suite | Hasil | Catatan |
|---|---|---|
| `node --test tests/core.test.js` | **28/28** | tidak berubah dari v1.1.0 |
| `tests/ui/ui.test.cjs` | **146/146** | termasuk aturan DESIGN.md (tidak ada warna/ikon baru di luar token) |
| `tests/ui/a11y.test.cjs` | **60/60** | logo tetap `aria-hidden`, teks "VidPrompt" tetap |
| Kontras token `design-contrast.cjs app` | **27/27** | hex di luar `:root`: 0 |
| Bentuk logo (IoU EPS vs SVG) | **99,57 %** | `audit/icons/logo-2026-12-03/pratinjau-logo.png` |
| APK | `apksigner verify` **Verifies** (skema v2) · `aapt2 dump badging` `id.vidprompt.app` vc 6 / vn 1.1.1, minSdk 26, targetSdk 34 · vector terkompilasi: 3 path putih, balon `fillType=evenOdd` | sertifikat SHA-256 `40c7dc75069e94a199fd75a13c149f9ab073511111d1a55707b821a35c903f72` (sama dengan v1.0.0–v1.1.0) |

APK: `VidPrompt-1.1.1-release.apk` · 1.826.784 byte · SHA-256 `0a54ba46e2d7784163b7fd76d628308532097c07bf4c3a5a70b4eefb0f31e99b`.

**Belum diuji**: tampilan ikon di **launcher Android nyata** (mask produsen, animasi parallax, tema monochrome Android 13+) dan di WebView nyata. Yang diverifikasi: pratinjau Chromium (mask lingkaran/squircle), sidebar di Chromium 1280/375, dan vector terkompilasi di dalam APK (`aapt2 dump xmltree`).
