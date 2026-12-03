# Logo baru pemilik sebagai ikon launcher (3 Des 2026)

- Sumber: `logo_icon_vidprompt_baru.eps` (pemilik, CorelDRAW X7, 408x408pt, diunggah ke Drive 3 Des 2026 04:58) plus pratinjau JPEG milik pemilik.
- Konversi: Ghostscript `ps2pdf -dEPSCrop` -> `pdftocairo -svg` -> `build_assets_baru.py` (transformasi similaritas saja).
- Bukti bentuk tidak diubah: IoU mask EPS render vs master SVG **99,64%** (metode sama dengan ICON-06).
- Struktur: 9 path, latar limau `#B8FB00` dipisah ke layer background (`ic_launcher_background`), 8 path karakter (hitam `#000000`, pink `#FD8CC2`, rose `#FB7497`, aksen limau) menjadi `ic_launcher_foreground` di zona aman (titik terjauh 33/108).
- `ic_launcher_monochrome.xml`: siluet karakter (sistem mewarnai, tema Android 13+).
- Ikon web ikut diperbarui: logo sidebar dan favicon memakai karakter yang sama (warna asli).
- Warna aset logo (limau, pink, rose) hanya untuk ikon dan logo, bukan token UI (lihat `docs/DESIGN.md`).
