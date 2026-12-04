# VidPrompt — Penyusun Prompt Video Produk Shopee

**VidPrompt** adalah aplikasi Android (Kotlin + antarmuka HTML/CSS/JS di WebView) untuk **menyusun prompt** video produk Shopee berdasarkan *project*, *Character Bible*, *BAHAN produk* (Product Bank), dan *template* (Prompt Bank) yang dipilih pengguna.

VidPrompt **bukan** alat posting otomatis dan **bukan** pembuat video. Hasil akhirnya adalah **satu prompt lengkap siap salin** (metadata di luar blok, isi prompt di dalam fenced block) yang ditempel pengguna ke layanan AI pilihan mereka.

> Seluruh fungsi utama berjalan **offline**. Izin **INTERNET** hanya dipakai untuk (1) memeriksa dan mengunduh **pembaruan** dari halaman rilis GitHub dan (2) **Asisten AI** bila Anda mengaktifkannya dengan kunci API milik sendiri. Izin **REQUEST_INSTALL_PACKAGES** hanya untuk memasang pembaruan. Tidak ada data atau foto pengguna yang dikirim ke layanan mana pun di luar kedua fungsi itu.

---

## 1. Fitur

| Bagian | Fitur | Status |
|---|---|---|
| Project | Buat, ganti nama & kode, duplikat (ID baru, data mandiri, riwayat **tidak** disalin), hapus dengan konfirmasi (nama project + pengingat backup), pindah project | ✅ |
| Project | Navigasi: desktop/tablet sidebar kiri; HP drawer lewat tombol ☰; project aktif ditandai jelas | ✅ |
| **Bank universal** | Character, produk, dan template disimpan di **satu bank** yang dipakai semua project; project cukup **memilih** lewat dropdown Generator; mengubah entitas bank berlaku untuk semua project yang memakainya; hapus entitas yang masih dirujuk **ditolak** dengan penjelasan | ✅ |
| Project | Riwayat dan draf input tetap terpisah per project; riwayat = snapshot (tidak berubah saat entitas bank diedit) | ✅ |
| Migrasi | Data v1.0.x otomatis dipindahkan ke bank saat aplikasi dibuka; salinan data lama disimpan; duplikat identik digabung, yang hampir sama ditandai "kemungkinan duplikat"; ringkasan ditampilkan sekali | ✅ |
| Character Lock | 13 field Character Bible (di **Bank → Character**); terkunci default (ikon 🔒 + label “Terkunci” + tombol **Buka Kunci**); konfirmasi persis “Mengubah character ini akan mengubah semua prompt baru di 1 project yang memakainya. Lanjutkan?” (jumlah project dihitung); **Simpan dan Kunci Lagi** / **Batal**; log tanggal-jam hanya jika ada perubahan; alur pengisian awal project baru | ✅ |
| Character Lock | Prompt baru hanya bisa dibuat bila character **lengkap & terkunci**; character terkunci otomatis masuk ke prompt dan tidak bisa dihapus; ganti produk tidak mengubah character; riwayat = snapshot | ✅ |
| Product Bank | **Bank → Produk**: tambah/ubah/hapus produk, 11 field, foto referensi (dikompresi, lokal), penanda eksplisit “Belum diketahui” / “Tidak berlaku”, validasi format link http(s); **status BAHAN otomatis** dihitung di Generator terhadap template aktif dari **produk aktif** (satu per project) yang dipilih lewat dropdown, dengan peringatan + daftar field kurang + tombol **Lengkapi BAHAN** | ✅ |
| Product Bank | Impor CSV massal ke bank (CSV saja; XLS/XLSX belum didukung): contoh format, nama kolom, kutip & koma, pratinjau + kesalahan per baris, produk lama tidak dihapus | ✅ |
| Prompt Bank | **Bank → Template**: 5 template bawaan (A–E) di-seed sekali ke bank, "Pulihkan bawaan" global, tambah/ubah nama & instruksi/duplikat/hapus (konfirmasi; ditolak bila dipakai project lain), variabel `{{input.*}}`, `{{produk.*}}`, `{{character.*}}`, `{{project.*}}`; Character Bible & BAHAN **selalu** disisipkan otomatis sebagai bagian wajib | ✅ |
| Generator | Alur 1–6: **pilih character · produk · template dari bank** → input tambahan → **Buat Prompt**; blokir bila character belum dipilih/dikunci/lengkap, BAHAN kurang, atau input wajib kosong; hasil = fenced block + metadata di luar; **Copy Prompt** (metadata + fence) dan **Salin Isi Saja** (isi saja); hasil tidak dapat diedit | ✅ |
| Riwayat | Tersimpan otomatis per project: tanggal-jam, produk, template, isi snapshot, penanda DATA CONTOH; bisa dibuka & disalin ulang; tidak berubah saat data diedit | ✅ |
| Backup | Export/Import JSON satu project (mandiri: hanya entitas bank yang dirujuk) & semua project (seluruh bank); format berversi (`vidprompt-backup` **v2**; impor **v1** tetap didukung dan dipindahkan ke bank) dan divalidasi; ringkasan sebelum impor; pilihan **salinan baru** atau **ganti data yang dituju**; konfirmasi tambahan untuk mengganti semua; file rusak ditolak tanpa menghapus data lama; foto referensi ikut (base64) | ✅ |
| Penyimpanan | File lokal di storage pribadi aplikasi (tulis atomik + `fsync`); pesan jelas bila gagal simpan; data rusak disalin ke `vidprompt-corrupt-*.json` sebelum mulai ulang | ✅ |
| Data contoh | Project “Contoh Video Produk” · Celana Jogger Baho · Fashion pria, dengan detail visual, talent, lingkungan, gaya, dan contoh adegan Video 1 & 2 yang bisa diedit; ditandai **“DATA CONTOH — periksa dan sesuaikan sebelum digunakan”**; field tak dikenal ditandai “Belum diketahui” | ✅ |
| AI / online | **Asisten AI (opsional)**: tombol **Susun dengan AI** merapikan prompt lewat Gemini/OpenAI memakai **kunci API milik pengguna** (disimpan di perangkat, tidak ikut backup); tanpa kunci atau internet, **Buat prompt** tetap berjalan offline. **Pembaruan dalam aplikasi**: cek/unduh rilis GitHub, pasang lewat pemasang sistem | ✅ |
| Android | Kotlin, package ID baru `id.vidprompt.app`, ikon launcher adaptif **logo pemilik** (vektor dari EPS, bentuk asli), versionCode 6 / versionName 1.1.1, APK release ditandatangani, ikon perintah with-icons-brutal | ✅ |

---

## 2. Arsitektur

```
vidprompt/
├── app/
│   ├── build.gradle.kts              # applicationId id.vidprompt.app, minSdk 26, target/compile 34
│   └── src/main/
│       ├── AndroidManifest.xml       # izin INTERNET (pembaruan & Asisten AI) + REQUEST_INSTALL_PACKAGES (pasang pembaruan); allowBackup=false
│       ├── java/id/vidprompt/app/
│       │   ├── MainActivity.kt       # WebView + WebViewAssetLoader (origin https://appassets.androidplatform.net)
│       │   └── NativeBridge.kt       # Bridge JS↔Kotlin: simpan/load data, clipboard, SAF ekspor/impor, info, flag Back
│       ├── assets/www/
│       │   ├── index.html            # kerangka UI (Bahasa Indonesia)
│       │   ├── styles.css            # mobile-first; token docs/DESIGN.md di :root (warna, font, radius, elevasi); tanpa overflow horizontal
│       │   ├── fonts/                # font bundel woff2 variabel (Plus Jakarta Sans, JetBrains Mono; OFL 1.1) + lisensi
│       │   ├── core.js               # LOGIKA MURNI (tanpa DOM): skema v2 (library bank + projects), migrasi v1→v2, validasi, penyusun prompt, CSV, backup v1/v2
│       │   └── app.js                # UI: render, navigasi, modal, aksi; semua data pengguna di-escape
│       └── res/                      # tema, warna, ikon launcher adaptif (vector)
├── tests/
│   ├── core.test.js                  # 28 uji logika inti (node --test)
│   ├── ui/ui.test.cjs                # 146 asersi UI end-to-end (Playwright/Chromium): HP, tablet, desktop, migrasi v1 + 12 aturan docs/DESIGN.md
│   └── ui/a11y.test.cjs              # 60 asersi regresi aksesibilitas & mobile (fokus, target sentuh, sticky, reduced motion, aria-current/pressed)
├── audit/                              # bukti audit UI: laporan before/after, data mentah, screenshot, skrip ukur
├── ROADMAP.md                          # acuan perbaikan: semua kritik terkodifikasi + status ceklis
├── docs/
│   ├── DESIGN.md                    # salinan DESIGN.md pemilik (Drive, draft-v1): token & aturan desain yang diterapkan
│   ├── TEST-REPORT.md                # daftar ceklis + bukti uji
│   └── ui-test-results.json          # hasil terakhir uji UI
├── dist/                             # APK release (biner) — hasil build
├── keystore.properties               # (TIDAK di-commit) konfigurasi kunci rilis
├── gradlew, gradle/wrapper/          # Gradle 8.9 wrapper
└── README.md
```

**Pembagian tanggung jawab**

- `core.js` — tidak menyentuh DOM/jaringan. Menyimpan definisi field, template bawaan, data contoh, **skema v2 (`library` bank universal + `projects` yang hanya merujuk `characterId` / `activeProductId` / `activeTemplateId`)**, **migrasi otomatis v1→v2** (`isLegacyData`, `migrateData` → `{ data, report }`; dedupe identik, penanda `possibleDuplicate`), aturan hapus (`remove*` → `{ ok, reason }`, ditolak bila dirujuk project lain), validasi (character, BAHAN per template, input template), penyusun prompt (bagian wajib selalu ditambahkan), parser CSV (RFC 4180: kutip, koma, baris baru dalam kutip, deteksi pemisah `,` `;` tab `|`), format & validasi backup v1/v2, normalisasi/sanitasi data impor. Diekspor sebagai `window.VP` di browser dan `module.exports` di Node (untuk uji).
- `app.js` — state UI, render aman (`esc()` untuk semua data pengguna, tidak ada `innerHTML` dengan data mentah), modal konfirmasi kustom (WebView tidak andal untuk `confirm()` bawaan), persistensi, clipboard dengan fallback `execCommand`, integrasi bridge native bila ada (APK) atau fallback browser (localStorage, unduhan, `<input type=file>`).
- `MainActivity.kt` — memuat aset lewat `WebViewAssetLoader`; **memblokir semua request ke host selain aset aplikasi**; akses file/content dinonaktifkan; `onShowFileChooser` untuk foto referensi; tombol Kembali menutup modal/drawer lewat flag dari JS; impor/ekspor memakai **Storage Access Framework** (pemilih file Android).
- `NativeBridge.kt` — hanya method yang dibutuhkan (`saveData`, `loadData`, `saveCorrupt`, `savePreV2` (salinan data v1 sebelum migrasi), `copyText`, `exportFile`, `importFile`, `getAppInfo`, `setBackFlag`).

**Format data (ringkas)**

```jsonc
// Skema v2 (v1.1.0). Data v1 (formatVersion 1, entitas di dalam project) otomatis dimigrasikan saat aplikasi dibuka.
{ "formatVersion": 2, "schema": "vidprompt-data", "activeProjectId": "prj_…",
  "library": {
    "products":   [ { "id": "prd_…", "name": "…", "link": "…", "category": "…", "problem": "…", "experience": "…", "weakness": "…",
                      "alternatives": "…", "visual": "…", "consistency": "…", "isSample": false, "possibleDuplicate": false,
                      "referencePhoto": { "name": "…", "dataUrl": "data:image/jpeg;base64,…" } } ],
    "characters": [ { "id": "chr_…", "fields": { "name": "…", "…": "…(13 field)" }, "locked": true, "isSample": false,
                      "log": [ { "at": "ISO", "text": "…" } ] } ],
    "templates":  [ { "id": "tpl_…", "name": "…", "instructions": "…", "requiredSoft": ["problem"], "isSample": false,
                      "extraInputs": [ { "id": "storyboard", "label": "…", "required": true } ] } ] },
  "projects": [ { "id": "prj_…", "name": "…", "code": "…", "isSample": false,
                  "characterId": "chr_…",            // null = belum memilih
                  "activeProductId": "prd_…",        // null = belum ada produk aktif (satu per project)
                  "activeTemplateId": "tpl_…",
                  "drafts":  { "tpl_…": { "storyboard": "…" } },
                  "history": [ { "id": "…", "at": "ISO", "productName": "…", "templateName": "…", "content": "…", "isDemo": true } ] } ] }
```

Struktur ini tidak bergantung pada UI; integrasi model AI (mis. Gemini) dapat ditambahkan sebagai modul terpisah yang membaca `project` dan `VP.buildPrompt()` tanpa mengubah skema.

---

## 3. Keamanan & privasi

- Izin **INTERNET** hanya dipakai di sisi Kotlin untuk (1) memeriksa dan mengunduh pembaruan dari halaman rilis GitHub dan (2) Asisten AI bila diaktifkan dengan kunci API milik pengguna. WebView tetap terkunci: request ke host selain aset aplikasi diblokir di `shouldInterceptRequest`, jadi halaman aplikasi tidak bisa mengirim data sendiri.

| Izin di manifest | Untuk apa | Kapan dipakai |
|---|---|---|
| `android.permission.INTERNET` | Memeriksa dan mengunduh APK pembaruan dari halaman rilis GitHub; memanggil API Gemini/OpenAI pada Asisten AI | Hanya saat menekan "Cek pembaruan"/memasang pembaruan, atau saat menekan "Susun dengan AI" dengan kunci API yang Anda isi |
| `android.permission.REQUEST_INSTALL_PACKAGES` | Memasang APK pembaruan lewat pemasang sistem Android | Hanya saat memasang pembaruan dari dalam aplikasi |
- Bridge JS hanya dipasang pada WebView aplikasi; halaman dimuat dari origin aset aplikasi (`https://appassets.androidplatform.net`), bukan dari file/content/URL luar.
- Semua data pengguna dirender lewat `esc()`; data impor dinormalisasi (`normalizeProject`) dan foto hanya diterima bila `dataUrl` berupa gambar (`png/jpeg/webp`) di bawah batas ukuran.
- Tidak ada API key, token, atau kunci penandatanganan di repositori (lihat `.gitignore`). Kunci rilis disimpan di luar repo.
- `allowBackup="false"`: data tidak ikut backup otomatis sistem; backup dilakukan manual lewat file JSON dari aplikasi.

---

## 4. Build

Prasyarat: JDK 17 atau 21, Android SDK (platform 34, build-tools 34.0.0). `local.properties` berisi `sdk.dir=/path/ke/android-sdk` (dibuat otomatis oleh Android Studio atau manual).

```bash
# Debug
./gradlew assembleDebug

# Release (ditandatangani bila keystore.properties tersedia di akar project)
./gradlew assembleRelease
# → app/build/outputs/apk/release/app-release.apk
```

`keystore.properties` (contoh, **jangan di-commit**):

```properties
storeFile=/path/privat/vidprompt-release.jks
storePassword=********
keyAlias=vidprompt
keyPassword=********
```

Versi terkunci: AGP 8.5.2 · Kotlin 1.9.24 · Gradle 8.9 · compileSdk/targetSdk 34 · minSdk 26.

---

## 5. Kunci penandatanganan & update berikutnya

- Kunci rilis **tidak** ada di repositori. Simpan `vidprompt-release.jks` + `keystore.properties` di tempat privat (password manager / drive pribadi). Kehilangan kunci = tidak bisa mengupdate aplikasi dengan tanda tangan yang sama.
- Untuk update: pakai **package ID yang sama** (`id.vidprompt.app`), **kunci yang sama**, dan `versionCode` lebih tinggi di `app/build.gradle.kts`, lalu `./gradlew assembleRelease`.

---

## 6. Memasang APK (tanpa coding)

1. Salin file `dist/VidPrompt-1.1.1-release.apk` ke HP Android (8.0 / API 26 ke atas).
2. Buka file itu dari File Manager / browser unduhan HP.
3. Bila diminta, izinkan **“Instal aplikasi tidak dikenal”** untuk aplikasi yang dipakai membuka file (hanya untuk instalasi ini).
4. Tekan **Pasang**, lalu buka **VidPrompt** dari launcher (ikon teal dengan balon bicara putih berisi simbol prompt `>_` – logo pemilik).
5. Update berikutnya: pasang APK baru di atas yang lama (tanda tangan sama) — data tetap ada.

## 7. Backup tanpa coding

**Export**: buka menu ☰ (atau sidebar di tablet) → **Backup & Pengaturan** → *Export project ini* atau *Export semua project* → pilih lokasi di pemilih file Android (mis. Documents/Download) → Simpan. Salin file `.json` itu ke Drive/PC untuk aman. Foto referensi **ikut** di dalam file.

**Import**: *Import ke project…* / *Import semua project…* → pilih file `.json` → baca **ringkasan isi backup** → pilih **Buat salinan baru** atau **Ganti data yang dituju** → *Import*. Mengganti **semua** data meminta konfirmasi tambahan. File yang rusak/tidak valid ditolak dan data lama tidak tersentuh.

---

## 8. Pengujian

```bash
# Logika inti (tanpa dependensi)
node --test tests/core.test.js

# UI end-to-end (Playwright + Chromium headless) — antarmuka yang sama dengan yang dibundel di APK
cd tests/ui && npm init -y && npm i -D playwright@1.49.1 && npx playwright install chromium && cd ../..
node tests/ui/ui.test.cjs        # butuh modul playwright di NODE_PATH atau dipasang di tests/ui
node tests/ui/a11y.test.cjs       # regresi aksesibilitas/mobile (fokus keyboard, target sentuh, sticky, reduced motion)
```

Hasil terakhir dan daftar ceklis dengan bukti: **[docs/TEST-REPORT.md](docs/TEST-REPORT.md)**.

Ringkas (v1.1.1, 2026-12-03; suite sama dengan v1.1.0 + verifikasi logo): **28/28** uji logika inti lolos; **146/146** asersi UI lolos (HP 360×740, tablet 820×1180, desktop 1280×800, migrasi data v1 tiruan; termasuk aturan `docs/DESIGN.md`: maks satu tombol primary per layar, tanpa tombol berbentuk pil, font bundel termuat, token `:root` = DESIGN.md, tanpa emoji, lebar konten/baris, tile status, satu blok `night`, error di bawah input); **60/60** asersi aksesibilitas/mobile (`tests/ui/a11y.test.cjs`); tanpa error konsol; tanpa scroll horizontal di semua halaman. Verifikasi desain (kontras token, font, ekstraksi ElevateOS): `audit/scripts/{design-contrast,fonts-verify,elevateos-extract}.cjs` → `audit/raw/`, ringkasan di `audit/anti-slop/audit-002-design-2026-12-02.md`. APK **v1.1.1** (`dist/VidPrompt-1.1.1-release.apk`, versionCode 6) diverifikasi dengan `apksigner verify` (skema v2 OK, sertifikat sama dengan v1.0.0–v1.1.0) dan `aapt2 dump badging` (package `id.vidprompt.app`, versionCode 6, versionName 1.1.1, label VidPrompt; manifest v1.1.1 saat itu belum meminta izin jaringan apa pun); logo/ikon baru diverifikasi bentuknya (IoU 99,57 % EPS vs SVG, `audit/icons/logo-2026-12-03/`); rincian di `docs/RELEASE-NOTES-v1.1.1.md`.

**Belum diuji**: aplikasi **belum dijalankan di HP/emulator Android sungguhan** (lingkungan build tidak menyediakan perangkat/emulator). Yang diuji hanyalah logika inti (Node), antarmuka (Chromium headless), dan artefak APK (signature, badging, alignment). Lihat daftar lengkap di `docs/TEST-REPORT.md`.

---

## 8b. Known issues & roadmap

Semua kritik audit (18 temuan + temuan baru) dipecah dan diberi kode di **[ROADMAP.md](ROADMAP.md)**, lengkap dengan status ceklis, bukti sebelum/sesudah (`audit/`). Putaran 3 (2026-12-02): `DESIGN.md` pemilik diverifikasi Playwright lalu diterapkan (ROADMAP §3b, DES-01…DES-12; keputusan T-14: tema terang + satu blok `night` pada sidebar). Putaran 4 (2026-12-02): **bank universal** (ROADMAP ARCH-01…05; audit-004). Putaran 5 (2026-12-03): **logo & ikon pemilik** (ROADMAP ICON-06). Masih ditunggu dari pemilik: T-17 (kepadatan header mobile), BARU-03 (`aria-live`), dan TANYA-05 (impor XLS/XLSX).

## 8c. Kredit & lisensi pihak ketiga

- Ikon aplikasi & merek: **logo milik pemilik** (`VidPrompt_logo_icon.eps`, Adobe Illustrator, 2024) – dikonversi ke vektor (Ghostscript → PDF → SVG) **tanpa mengubah bentuk**; hanya warna (putih di atas aksen `#0F5C5A`; `currentColor` di sidebar) dan skala seragam (zona aman ikon adaptif Ø66 dp). Ikon sebelumnya (trace Vecteezy 47428370) sudah **tidak dipakai** sejak v1.1.1.
- Font: Plus Jakarta Sans (tokotype) & JetBrains Mono (JetBrains) — SIL OFL 1.1 (`app/src/main/assets/www/fonts/OFL-*.txt`).
- Ikon perintah & navigasi: **with-icons-brutal** v0.6.0 — MIT (`app/src/main/assets/www/licenses/with-icons-brutal.txt`), 35 ikon terpilih dari paket neo-brutalism milik pemilik, digambar inline tanpa CDN.

## 9. Repositori & deploy key

Repositori: https://github.com/faizqurthubi/vidprompt · Rilis & APK: https://github.com/faizqurthubi/vidprompt/releases (terbaru **v1.1.1**: https://github.com/faizqurthubi/vidprompt/releases/tag/v1.1.1 · catatan rilis: `docs/RELEASE-NOTES-v1.0.0.md`, `docs/RELEASE-NOTES-v1.0.1.md`, `docs/RELEASE-NOTES-v1.1.0.md`, `docs/RELEASE-NOTES-v1.1.1.md`, `docs/RELEASE-NOTES-v1.0.2.md`, `docs/RELEASE-NOTES-v1.0.3.md`)

Deploy key (SSH ed25519, khusus repositori ini) dibuat di luar repositori; **kunci privat tidak pernah dibagikan lewat chat**. Tambahkan kunci publik di GitHub → *Settings → Deploy keys → Add deploy key* (centang *Allow write access* bila dipakai untuk push), lalu:

```bash
git remote set-url origin git@github.com:faizqurthubi/vidprompt.git
git push -u origin main
```
