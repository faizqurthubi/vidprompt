# Logo & ikon baru VidPrompt (2026-12-03)

**Sumber:** `VidPrompt_logo_icon.eps` milik pemilik (Adobe Illustrator 22.0, artboard 4000×4000 pt, dibuat 2024-06-30; disimpan di Drive privat, **tidak** disertakan di repo).
**Aturan pemilik:** bentuk **tidak boleh berubah**; hanya warna dan ukuran proporsional (skala seragam).

## Konversi (vektor → vektor, tanpa rasterisasi)
1. `ps2pdf -dEPSCrop` (Ghostscript 10.05.1) → `pdftocairo -svg` → 3 path: balon (2 kontur: luar+ekor, lubang dalam), chevron `>`, garis `_`; rect artboard putih dibuang.
2. Skrip `build_assets.py` (di folder ini): hitung bbox (3436,9 × 3084,5 pt, rasio 1,114:1, pusat 2000/2000), lalu **skala seragam** + translasi saja.
3. **Bukti bentuk tidak berubah:** render EPS asli vs SVG hasil konversi pada 1000×1000 → IoU mask gelap **99,57 %** (selisih hanya anti-alias 1 px di tepi).

## Yang diubah di aplikasi
| Berkas | Perubahan |
|---|---|
| `res/drawable/ic_launcher_foreground.xml` | 3 path putih `#FFFFFF`, kanvas 108, titik terjauh **33/108** (zona aman ikon adaptif Ø66 dp) → logo 52,3 × 47,0 dp; balon `fillType=evenOdd` |
| `res/drawable/ic_launcher_monochrome.xml` | bentuk sama (ikon bertema Android 13+; sistem mewarnai) |
| `assets/www/index.html` | favicon (kotak aksen + logo putih, data-URI SVG) dan `.brand .logo` (viewBox rapat, `fill: currentColor`) |
| `assets/www/styles.css` | `.logo svg`: `fill: currentColor; stroke: none` (sebelumnya path stroke) |

Warna tetap dari token `docs/DESIGN.md`: latar launcher `ic_launcher_background` `#0F5C5A` (tidak berubah), logo putih; sidebar memakai `--night`/`--on-night` yang sudah ada. Tidak ada warna baru.

## Verifikasi
- Pratinjau: `pratinjau-logo.png` (mask lingkaran & squircle 160 px; 96/64/48/32 px; sidebar; favicon; IoU).
- Aplikasi: `app-sidebar-desktop.png`, `app-sidebar-mobile.png` (0 error konsol).
- Suite: core 28/28, UI 146/146, a11y 60/60, kontras token 27/27.
- APK v1.1.1 (versionCode 6): `apksigner` Verifies (sertifikat sama), `aapt2` `id.vidprompt.app` 6/1.1.1; vector terkompilasi: 3 path, `fillType=1` pada balon.
