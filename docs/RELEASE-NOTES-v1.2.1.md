# VidPrompt v1.2.1 – Sidebar baru, logo launcher baru, dan seluruh ikon bergaya neo-brutalism

**Tanggal:** 2026-12-03 · **versionCode 8 / versionName 1.2.1** · package `id.vidprompt.app` (terpasang di atas v1.0.x–v1.2.0 tanpa uninstall) · Android 8.0 (API 26) ke atas.

Rilis ini melengkapi wajah baru v1.2.0: bagian yang tersisa dari sistem desain Tuckii dikerjakan, logo aplikasi diganti dengan logo terbaru pemilik, dan semua ikon Lucide diganti dengan paket ikon neo-brutalism milik pemilik.

## Perubahan

| Area | Sebelum (v1.2.0) | Sesudah (v1.2.1) |
|---|---|---|
| Sidebar | panel gelap sisa desain lama | panel putih bertepi tinta 2px, logo limau bertepi keras, item aktif kartu bertepi tinta dengan bayangan tekan |
| Chip status/indikator | pil halus kecil | label kapital 11px/800, border 2px tinta, radius 6px, latar hijau/kuning/pink sesuai gambar referensi pemilik |
| Ikon launcher | logo balon prompt lama | **logo baru pemilik** (karakter balon, EPS CorelDRAW dikonversi vektor, IoU bentuk 99,64%), latar limau `#B8FB00`, monochrome Android 13+, logo sidebar dan favicon ikut |
| Ikon antarmuka | 31 ikon Lucide (garis tipis) | **35 ikon with-icons-brutal** (MIT): garis hitam tebal, warna flat, bayangan keras. Lucide dibersihkan total, lisensi MIT disertakan |
| Centang (dropdown, checkbox) | glif teks dan garis CSS | ikon ceklis neo-brutalism yang sama dengan ikon lain |
| Tab Generator/Riwayat/Bank | border 1px abu | stroke hitam 2px, senada kontrol lain |
| Tombol hapus project | teks merah "Hapus project…" | ikon saja di kiri bawah modal (aria-label dan konfirmasi tetap ada) |
| Gulir latar saat modal/drawer | ikut bergulir (bug) | terkunci, posisi pulih setelah ditutup |
| Lencana nomor langkah | 36px, angka kecil bergeser | 42px, angka 28px Caveat, center |

## Bukti uji (2026-12-03)

| Suite | Hasil | Catatan |
|---|---|---|
| `node --test tests/core.test.js` | **28/28** | logika inti tidak berubah |
| `tests/ui/ui.test.cjs` | **147/147** | termasuk D6d baru (label chip >= 11px), uji kunci gulir modal/drawer |
| `tests/ui/a11y.test.cjs` | **60/60** | focus ring sidebar baru (tinta) lulus 3:1 |
| APK | `apksigner verify` **Verifies** · `aapt dump badging` `id.vidprompt.app` vc 8 / vn 1.2.1, minSdk 26, targetSdk 34 | sertifikat SHA-256 `40c7dc75069e94a199fd75a13c149f9ab073511111d1a55707b821a35c903f72` (sama dengan v1.0.0–v1.2.0) |

## Belum diuji

Ikon baru, dropdown buatan, dan checkbox custom belum diuji di perangkat Android nyata (verifikasi dari Chromium headless dan build APK). Mode gelap tetap menyusul terpisah dengan token gelap yang sudah disiapkan.

## Kredit pihak ketiga

- Ikon antarmuka: **with-icons-brutal** v0.6.0 (MIT), 35 ikon terpilih dari paket 1000 ikon milik pemilik, lisensi di `app/src/main/assets/www/licenses/with-icons-brutal.txt`.
- Font: Sora (The Sora Project Authors) dan Caveat (Impallari Type) di bawah SIL Open Font License 1.1, JetBrains Mono untuk blok prompt (SIL OFL 1.1).
- Prinsip visual mengikuti pengukuran terhadap landing page Tuckii (palet, border, bayangan keras, perilaku tombol, label chip). Aset merek Tuckii (maskot, stiker, foto, teks, logo) tidak digunakan.
