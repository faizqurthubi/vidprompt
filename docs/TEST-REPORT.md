# VidPrompt — Laporan Pengujian (v1.0.0)

Tanggal uji: 2 Des 2026 (Asia/Jakarta) · Lingkungan: sandbox Linux (Debian 13, JDK 21, Android SDK 34, build-tools 34.0.0, Node 20, Chromium headless 1.49.1 via Playwright).

> **Penting:** aplikasi **belum dijalankan di HP atau emulator Android sungguhan**. Lapisan yang diuji: (1) logika inti `core.js` di Node, (2) antarmuka `index.html + app.js + styles.css` di Chromium headless pada tiga ukuran layar (UI yang **sama persis** dengan yang dibundel di APK), (3) artefak APK (signature, badging, alignment, isi assets).

## A. Cara menjalankan ulang

```bash
node --test tests/core.test.js                  # 17 uji logika inti → docs/core-test-results.txt
node tests/ui/ui.test.cjs                       # 90 asersi UI (butuh playwright + chromium) → docs/ui-test-results.json
# verifikasi APK
$ANDROID_HOME/build-tools/34.0.0/apksigner verify --verbose --print-certs dist/VidPrompt-1.0.0-release.apk
$ANDROID_HOME/build-tools/34.0.0/aapt2 dump badging dist/VidPrompt-1.0.0-release.apk
```

## A2. Suite regresi aksesibilitas & mobile (ditambahkan setelah audit 2026-12-02)

```bash
node tests/ui/a11y.test.cjs                   # 58 asersi → docs/a11y-test-results.json
node audit/scripts/baseline.cjs after         # pengukuran temuan audit → audit/raw/after-<tanggal>.json
```

| Suite | Jumlah | Lulus | Gagal | Bukti |
|---|---|---|---|---|
| Aksesibilitas & mobile (`tests/ui/a11y.test.cjs`) | 58 | **58** | 0 | `docs/a11y-test-results.json` |

Mencakup: focus trap modal + inert + fokus kembali (01), drawer fokus/Escape/inert (02), picker CSV via keyboard (04), label aksesibel (05), target sentuh ≥ 44 px di 5 rute + state edit (03), sticky header & tanpa overflow (06), heading & fokus hasil generate (07), H1 & `aria-current` (08), focus ring ≥ 3:1 (09), nama project panjang (18), `prefers-reduced-motion` (12), panjang baris (16), tanpa error konsol. Rincian before/after: `audit/anti-slop/audit-001-after-2026-12-02.md`. **Catatan:** perbaikan ini berada di source setelah rilis v1.0.0; APK v1.0.0 belum memuatnya.

## A3. Aturan `docs/DESIGN.md` (ditambahkan putaran 3, 2026-12-02)

```bash
node tests/ui/ui.test.cjs                                  # bagian D: 28 asersi (desktop 1440×900) → docs/ui-test-results.json
NODE_PATH=/home/user/uitools/node_modules node audit/scripts/design-contrast.cjs app   # kontras token + kesetaraan :root + sapuan hex
NODE_PATH=/home/user/uitools/node_modules node audit/scripts/fonts-verify.cjs          # font bundel termuat, sumbu variabel, overflow
```

| Suite | Jumlah | Lulus | Gagal | Bukti |
|---|---|---|---|---|
| Aturan DESIGN.md (`tests/ui/ui.test.cjs` bagian D) | 28 | **28** | 0 | `docs/ui-test-results.json` (D1…D11) |
| Kontras token WCAG (teks ≥ 4,5:1, batas ≥ 3:1) | 27 pasangan wajib | **27** | 0 | `audit/raw/design-contrast-app-2026-12-02.json` |
| Token `:root` = DESIGN.md · hex/rgb di luar `:root` | 13 · 0 | **13 · 0** | – | idem |
| Font bundel (termuat, variabel, tanpa overflow 375/768/1440) | 2 keluarga | **2** | 0 | `audit/raw/fonts-verify-2026-12-02.json` |

Mencakup: maks satu tombol primary per layar di 6 rute + state hasil (D1–D2), tidak ada tombol berbentuk pil dan tidak ada `.chip` (D3), Plus Jakarta Sans/JetBrains Mono termuat dan dipakai body/tab/blok prompt (D4), tanpa emoji dan semua SVG `aria-hidden` (D5), variabel token = DESIGN.md, konten 1120 px, paragraf ≤ 70 karakter, h1 topbar 16 px/700, tidak ada teks < 13 px (D6), tile status generator 3 buah dengan ikon/label/status dalam grid 2 kolom (D7), hanya sidebar berlatar `night` dan toast terang (D8), empty state Riwayat 1 kalimat + 1 tombol (D9), error validasi di bawah input dengan `aria-invalid`/`aria-describedby` dan hilang saat diisi (D10), tanpa error konsol (D11).

## B. Hasil ringkas

| Suite | Jumlah | Lulus | Gagal | Bukti |
|---|---|---|---|---|
| Logika inti (`tests/core.test.js`) | 17 | **17** | 0 | `docs/core-test-results.txt` |
| UI HP 360×740 (`tests/ui/ui.test.cjs` bagian A) | 68 | **68** | 0 | `docs/ui-test-results.json` |
| UI desktop 1280×800 (bagian B) | 14 | **14** | 0 | idem |
| UI tablet 820×1180 (bagian C) | 8 | **8** | 0 | idem |
| Aturan DESIGN.md (bagian D) | 28 | **28** | 0 | idem |
| Error JS di konsol (ketiga ukuran) | 3 | **3** (0 error) | 0 | idem (`A16`, `B5`, `C2`) |

## C. Ceklis terhadap daftar uji di spesifikasi

| # | Uji yang diminta | Bagaimana diuji | Hasil | ID bukti |
|---|---|---|---|---|
| 1 | Data dua project tidak tercampur | Core: ubah character/produk project A, cek project B tidak berubah; riwayat tidak bocor. UI: buat project baru → 0 produk vs 3 produk di project lama | ✅ | `1.`, `1b.` · `A13a`, `A13c` |
| 2 | Tambah, duplikat, ganti nama, hapus project | Core: `createProject`, `duplicateProject` (ID baru, riwayat tidak disalin, perubahan salinan tidak mengubah asal), `deleteProject` (selalu ≥1 project). UI: dialog baru → duplikat → rename+kode → hapus dengan konfirmasi (batal & setuju) | ✅ | `2.`, `1b.` · `A13a`–`A13h` |
| 3 | Character terkunci, konfirmasi, pembatalan, penyimpanan, log | UI: 🔒 Terkunci + tombol Buka Kunci; field read-only; teks konfirmasi persis; **Batal** → tetap terkunci & log tetap; setuju → 13 field dapat diedit + “Simpan dan Kunci Lagi”/“Batal”; simpan tanpa perubahan → **tanpa** catatan; ubah 1 field → log +1 menyebut field & tanggal; field kosong ditolak. Core: `saveCharacter`, `characterStatus` | ✅ | `3.` · `A6a`–`A6j` |
| 4 | Pergantian produk tidak mengubah character | Core: JSON character identik sebelum/sesudah ganti produk; prompt memuat produk baru. UI: ganti dropdown produk → `character.fields.name` tetap | ✅ | `4.` · `A8b` |
| 5 | BAHAN yang diperlukan tetapi kosong memblokir prompt | Core: template A butuh “masalah” → kosong = `BAHAN_INCOMPLETE`; penanda “Belum diketahui” diterima & prompt melarang menebak; field wajib tidak boleh penanda; link tidak valid. UI: produk baru tanpa visual → peringatan, daftar field kurang, tombol **Lengkapi BAHAN** membuka editor produk; tombol Buat Prompt nonaktif → aktif setelah dilengkapi; link tanpa http(s) ditolak | ✅ | `5.`, `5b.` · `A8c`–`A8f`, `A9` |
| 6 | Prompt selalu memuat character terkunci & produk yang benar | Core: header `## CHARACTER BIBLE (WAJIB, TERKUNCI`, `## BAHAN PRODUK: <produk aktif>`, produk lain tidak muncul di BAHAN. UI: hasil berisi keduanya + metadata (kode project, produk, template) di luar fenced block | ✅ | `6.` · `A4c`, `A4d` |
| 7 | Template tidak dapat menghilangkan bagian wajib | Core & UI: template baru dengan instruksi kosong → prompt tetap memuat CHARACTER BIBLE, BAHAN PRODUK, INPUT TAMBAHAN, ATURAN KEJUJURAN | ✅ | `7.` · `A11b` |
| 8 | Template storyboard & video meminta input tambahan | Core: B/C/D tanpa storyboard → `INPUT_MISSING`; E tanpa gaya/adegan → diblokir; prompt B tanpa input tidak memuat adegan contoh (tidak mengarang). UI: pilih “Prompt Video Bagian 1” → tombol nonaktif + status “Input template belum diisi: Storyboard” → aktif setelah diisi | ✅ | `8.` · `A7a`–`A7d` |
| 9 | Kedua tombol copy menghasilkan teks sesuai fungsi | UI (clipboard nyata Chromium): **Copy Prompt** = `Project: … (KODE)\nProduk: …\nTemplate: …` + ```` ```text ```` block; **Salin Isi Saja** = tanpa metadata & tanpa fence. Core: `copyFull`/`copyContent`. Fallback `execCommand` & pesan gagal + seleksi teks disediakan di `app.js` | ✅ | `9.` · `A5a`, `A5b`, `A12c` |
| 10 | Riwayat menyimpan snapshot, dapat dibuka & disalin kembali | Core: entri riwayat identik setelah character/produk/template diubah. UI: kartu riwayat (produk, template, waktu, badge DATA CONTOH) → buka → isi persis snapshot → Copy Prompt dari riwayat | ✅ | `10.` · `A12a`–`A12c` |
| 11 | CSV valid & tidak valid; backup satu & semua project | CSV: kutip+koma, pemisah `;`, baris link salah & nama kosong dilaporkan, kolom `nama` hilang ditolak, baris baru dalam kutip. UI: pratinjau 1 valid/2 bermasalah → hanya valid tersimpan, produk lama tetap. Backup: format/versi/kind, validasi struktur salah ditolak, impor salinan & ganti (project tunggal & semua), konfirmasi tambahan untuk mengganti semua. UI: unduhan JSON valid, impor salinan (+1 project), file rusak → “Backup ditolak”, ganti project → konfirmasi tambahan | ✅ | `11a.`, `11b.` · `A10a`–`A10c`, `A14c`–`A14g`, `B4a`, `B4b` |
| 12 | Fungsi utama tanpa internet & ketahanan data setelah dibuka kembali | Core tanpa `fetch`/XHR/WebSocket; manifest **tanpa izin INTERNET**. UI: `page.reload()` → jumlah project, riwayat, character, produk tetap. APK: penympanan ke `filesDir/vidprompt-data.json` (tulis atomik) — **belum diuji di perangkat** | ✅ (web) / ⚠ perangkat | `12.` · `A15a`; `aapt2 dump permissions` |
| 13 | API diimplementasikan: persetujuan, kegagalan, kredensial | **Tidak berlaku** — integrasi Gemini **belum diimplementasikan**; UI menampilkan status “Belum diimplementasikan — rencana pengembangan”, tidak ada tombol kirim data | n/a | `A14b` |
| 14 | Layout HP & tablet/desktop, tanpa overflow horizontal | UI: `documentElement.scrollWidth <= innerWidth` di 6 halaman × 3 viewport (360, 820, 1280) = 18 pemeriksaan; HP: sidebar jadi drawer (☰), scrim menutup; desktop: sidebar kiri, project aktif ditandai, tombol ☰ disembunyikan, generator 2 kolom | ✅ | `A1c`, `A2 *`, `A3 *`, `B1 *`, `B2 *`, `B3 *`, `C1 *` |
| 15 | Package ID, versionCode, ikon launcher, tanda tangan APK | `aapt2 dump badging`: `id.vidprompt.app`, versionCode 1, versionName 1.0.0, minSdk 26, targetSdk 34, label `VidPrompt`, ikon adaptif `res/BW.xml` (bukan ikon bawaan). `apksigner verify`: **v2 OK**, signer `CN=VidPrompt`, SHA-256 `40c7dc75…03f72`. `zipalign -c 4`: OK. Isi `assets/www/*.js|css` di APK identik (md5) dengan source | ✅ | bagian D |

## D. Bukti verifikasi APK (dist/VidPrompt-1.0.3-release.apk)

Dibangun 2026-12-02 dari commit ICON-01…05 (ikon launcher & merek baru, ikon Lucide di tombol/navigasi) dengan `./gradlew assembleRelease --no-daemon --max-workers=1`; suite dijalankan sebelum build (a11y **terpisah** dari suite UI di sandbox 2 GB): core 17/17, UI 118/118, a11y 58/58, kontras token 27/27.

```
package: name='id.vidprompt.app' versionCode='4' versionName='1.0.3' compileSdkVersion='34'
sdkVersion:'26'  targetSdkVersion:'34'
application-label:'VidPrompt'
application-icon-65534:'res/BW.xml'          ← adaptive icon: ic_launcher_foreground/monochrome.xml (balon prompt >_, stroke putih 5/108)
launchable-activity: name='id.vidprompt.app.MainActivity'
uses-permission: name='id.vidprompt.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'   ← satu-satunya izin (internal androidx); TIDAK ada android.permission.INTERNET
isi aset: assets/www/{index.html,styles.css,core.js,app.js} + assets/www/fonts/{*.woff2,OFL-*.txt} + assets/www/licenses/lucide.txt (ISC); app.js fallback "1.0.3 (web preview)"
apksigner verify: Verifies · v2 scheme: true · Signer #1 certificate DN: CN=VidPrompt, OU=Mobile, O=VidPrompt, L=Jakarta, ST=Jakarta, C=ID
                 certificate SHA-256 40c7dc75069e94a199fd75a13c149f9ab073511111d1a55707b821a35c903f72 (sama dengan v1.0.0–v1.0.2 → update tanpa kehilangan data)
ukuran: 1.817.136 byte
SHA-256 APK: ae4a2739648015b7f9fe7cba47629bc8463748f586902fe3fd015990f58a3dde
(v1.0.2: a19fb1330c82ecfa0666d563d00e2490ead49221e9ca4164f7ab88702a2b746a · v1.0.1: 68b6e5c9e1befaf0af2752b5285dd8e78acefba3e9aa5b02f05cd3090efe4775 · v1.0.0: e0dce28a0939ca90d1d559c795771888bf6ecdcce818f623c5fabd303e2a0f43)
```

Catatan ICON: tombol ikon-saja diukur 44×44 di Chromium (desktop 1280 & mobile 360) dengan `aria-label` benar; screenshot `audit/screenshots/icons-v1.0.3/`. Perbaikan BARU-04 (pemilih dokumen CSV) & tampilan ikon **belum diuji di WebView/launcher Android nyata**.
## E. Belum diuji pada perangkat Android nyata

1. **Instalasi & peluncuran APK di HP** (termasuk prompt “instal dari sumber tidak dikenal”, tampilan ikon launcher di launcher nyata, ikon tema monochrome).
2. **WebView Android versi berbeda** (Chrome/WebView lama di Android 8–10 vs terbaru): perilaku `WebViewAssetLoader`, `navigator.clipboard`, `execCommand('copy')`, soft keyboard `adjustResize`, dan `onShowFileChooser` untuk foto referensi.
3. **Bridge Kotlin**: simpan data ke `filesDir`, clipboard sistem, ekspor/impor lewat pemilih file (SAF) pada berbagai file manager, tombol **Kembali** (menutup modal/drawer vs keluar aplikasi), rotasi layar (`configChanges`).
4. **Persistensi setelah aplikasi ditutup/dibuka** di perangkat (hanya disimulasikan lewat `reload` di browser + uji serialisasi di Node).
5. **Performa & ukuran**: data besar (ratusan produk/riwayat, foto referensi) di perangkat kelas bawah.
6. **Emulator** tidak tersedia di lingkungan build (tanpa KVM); tidak ada tangkapan layar dari perangkat.

Rekomendasi uji manual 15 menit di HP: pasang APK v1.0.1 **di atas** v1.0.0 (data lama harus tetap) → buka → project contoh tampil dengan banner Data contoh → **Buat prompt** → **Salin prompt** → tempel ke aplikasi catatan → **Character → Buka kunci → Batal** → **Backup & Pengaturan → Ekspor semua project** → pilih folder Download → tutup aplikasi → buka lagi → data tetap → **Impor semua project…** dari file tadi → pilih *salinan baru*. Catatan v1.0.1: tampilan baru (latar krem, aksen teal, font Plus Jakarta Sans), ikon launcher teal, tile status di Generator, tombol utama berpindah ke **Salin prompt** setelah prompt dibuat → **Product Bank → Impor CSV → Pilih file CSV**: pemilih dokumen (bukan galeri) terbuka dan file `.csv` bisa dipilih (perbaikan BARU-04) → perhatikan ikon launcher baru (balon prompt) di launcher dan ikon di setiap tombol (ICON-01…05).
