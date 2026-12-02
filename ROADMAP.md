# ROADMAP VidPrompt — acuan perbaikan (known issues, kritik, status)

- **Dokumen:** acuan tunggal untuk perbaikan VidPrompt. Setiap butir kritik dipecah dan diberi kode agar mudah dilacak.
- **Sumber kritik:** `HANDOFF-AI.md` (Drive, folder privat VidPrompt, 2026-12-02) → 18 temuan + 6 kritik utama + 11 aturan kerja + DoD + 4 pertanyaan.
- **Bukti:** `audit/anti-slop/audit-001-2026-12-02.md` (sebelum), `audit/anti-slop/audit-001-after-2026-12-02.md` (sebelum/sesudah), data mentah `audit/raw/baseline-2026-12-02.json` & `audit/raw/after-2026-12-02.json`, screenshot `audit/screenshots/{before,after}/`.
- **Diperbarui:** 2026-12-02, setelah putaran perbaikan 1 (T-01…10, 12, 16, 18) dan persetujuan T-11 (em dash) oleh pemilik.

## Legenda status

| Tanda | Arti |
|---|---|
| ✅ | Selesai dikerjakan, dibuktikan dengan data terkomputasi, suite hijau |
| 🔄 | Sebagian selesai / sedang berjalan |
| ⏳ | Menunggu keputusan pemilik (desain / persetujuan eksplisit) |
| 📝 | Hanya dicatat (belum dikerjakan, belum disetujui) |

Arahan pemilik (2026-12-02): *"kerjakan perbaikan yang bisa tanpa konfirmasi"* → semua butir yang **tidak** bergantung pada keputusan desain (palet, font, radius, shadow, motion baru, build step, `DESIGN.md`) dikerjakan. Persetujuan eksplisit berikutnya: **T-11** (*"hapus emdash, jika harus gunakan strip pendek"*) → dikerjakan. Butir yang bergantung pada keputusan desain menunggu.

## 0. Ringkasan

| Kode kelompok | Jumlah | ✅ | 🔄 | ⏳ | 📝 |
|---|---|---|---|---|---|
| KRIT — kritik utama | 6 | 4 | 1 | 1 | 0 |
| T — temuan bernomor (handoff) | 18 | 14 | 1 | 3 | 0 |
| BARU — temuan baru (audit kami) | 3 | 2 | 0 | 0 | 1 |
| BAIK — yang harus dipertahankan | 5 | 5 terjaga | – | – | – |
| ATUR — aturan kerja wajib | 11 | 10 dijalankan | – | 1 (tidak tersedia) | – |
| DOD — definition of done | 7 | 7 dijalankan untuk tiap nomor ✅ | – | – | – |
| TANYA — pertanyaan ke pemilik | 4 | 1 (terjawab via arahan) | 1 (sebagian) | 2 | – |

Hasil pengukuran (Chromium headless, 375×812 / 768×1024 / 1440×900):

| Ukuran | Sebelum | Sesudah |
|---|---|---|
| Tab keluar modal (12× Tab) | 12 | 0 |
| Fokus di dalam modal saat dibuka | tidak | ya (`#pjName`), latar `inert`, fokus kembali ke pembuka |
| Tab keluar drawer (10× Tab) | 10 | 0; Escape menutup; fokus kembali ke tombol menu; sidebar `inert` saat tertutup |
| Target sentuh < 44 px — halaman (6 rute) | 32 | 0 |
| Target sentuh < 44 px — state modal/edit | 55 | 0 |
| Picker CSV `#csvFile` focusable / Enter membuka chooser | tidak / tidak | ya / ya |
| Label `#productPhoto` | 0 | 1 (`<label for>`) |
| Header `top` setelah scroll 600 px (mobile) / 464 px (desktop) | −600 / −464 | 0 / 0 (menempel) |
| Heading di hasil generate / fokus setelah generate | tidak ada / `BODY` | `H2 "Hasil prompt"` / fokus pada heading |
| Jumlah H1 / `aria-current` tab aktif | 0 / tidak ada | 1 (nama project) / `page` |
| Focus ring field: warna, rasio vs putih | `#bfdbfe` 1,42:1 | `#1d4ed8` 6,7:1 (3 px); tombol: `solid 3px` offset 2 px (sebelumnya ring default browser 1 px) |
| Aturan `:active` / `:focus-visible` di CSS | 0 / 0 | 7 / 12 |
| `prefers-reduced-motion`: transisi sidebar / `scrollIntoView` | 0,25 s / `smooth` | 1e-05 s / `auto` (tetap `smooth` tanpa reduce) |
| Panjang baris rute satu kolom (desktop) | ≈137 karakter | 75 ch (≈86 estimasi) |
| Atribut `title` nama project (nama lengkap) | tidak ada | ada, plus maks. 2 baris |
| Tinggi header mobile | 236,5 px (29,1 %) | 236,5 px — **belum** (T-17, menunggu arahan desain) |
| Em dash tampil di UI (6 rute) · di prompt hasil | 20 · ada | **0 · 0** (header prompt `## TUGAS: …`, `## BAHAN PRODUK: …`) |
| Overflow horizontal (3 viewport × 6 rute) | tidak ada | tidak ada |
| Suite: core / UI / a11y | 17/17 · 90/0 · (belum ada) | 17/17 · 90/0 · **58/0** |

---

## 1. Kritik utama (KRIT)

| Kode | Kritik (ringkas, dari handoff) | Terkait | Status |
|---|---|---|---|
| KRIT-01 | Suite 90/90 memberi rasa aman yang sempit: tidak menangkap focus trap, akses keyboard ke file picker, tap target kecil, kegagalan sticky, semantik kurang. | T-01…T-10 | ✅ Ditambah `tests/ui/a11y.test.cjs` (58 pemeriksaan) yang mengunci semua perbaikan; suite lama tetap 90/0. |
| KRIT-02 | Hambatan terbesar adalah operasi tanpa mouse: fokus keluar modal, drawer tanpa fokus/Escape, picker CSV tak bisa keyboard, beberapa field tanpa label. | T-01, 02, 04, 05 | ✅ Semua diukur ulang: 0 Tab keluar modal/drawer, Escape bekerja, picker dibuka Enter, label lengkap. |
| KRIT-03 | Mobile belum dirancang untuk sentuhan: tombol 38 px, chip 34 px, checkbox 22 px, link 21 px. | T-03 | ✅ Tombol kecil 44 px, chip 44 px, checkbox 24 px dengan label 44 px sebagai area sentuh, link 45 px. |
| KRIT-04 | Perilaku scroll diperbaiki sebelum polesan visual: header sticky tidak menahan; hasil generate memindahkan pengguna tanpa heading. | T-06, T-07 | ✅ Sticky menempel (top = 0); heading H2 + fokus + gulir ke hasil. |
| KRIT-05 | Sistem visual belum memiliki alasan tertulis; `DESIGN.md` harus datang dari pemilik. | T-13, T-14, T-15 | ⏳ Inventaris token aktual dibuat (Lampiran A) sebagai bahan; `DESIGN.md` menunggu pemilik. |
| KRIT-06 | Motion dan shadow tidak dilarang; yang dihindari: motion tanpa tujuan, motion yang mengabaikan reduced motion, elevasi berlebihan. | T-12, KONTEK-05…08 | 🔄 Reduced motion dihormati (T-12 ✅); tidak ada motion baru ditambahkan sampai TANYA-03 dijawab. |

Hal yang sudah baik (dipertahankan): lihat §4.

---

## 2. Peta temuan (T-01 … T-18)

Setiap temuan memuat: kutipan kritik, bukti **sebelum**, perubahan yang dilakukan, bukti **sesudah**, dan checklist. Definition of done lengkap ada di §6.

### T-01 · HIGH · Fokus modal tidak dipindah & tidak terkurung ✅
- **Kritik:** "Fokus modal project/settings tetap di luar modal; 12 Tab berikutnya juga keluar modal."
- **Sebelum:** `activeElement` = tombol di belakang scrim; 12/12 Tab keluar; Enter di belakang modal membuka modal kedua (BARU-01).
- **Perubahan (`app.js`):** `openModal()` memindahkan fokus ke kontrol pertama di body modal (atau tombol footer, atau wadah modal `tabindex=-1`), lalu `.app` dibuat `inert` + `aria-hidden`; `trapTab()` mengunci Tab/Shift+Tab pada modal teratas; `closeTopModal()` melepas inert dan mengembalikan fokus ke pembuka.
- **Sesudah:** fokus awal `#pjName`; 12 Tab + 3 Shift+Tab = 12/12 + 3/3 di dalam; `appInertWhileOpen=true`; Escape menutup; `focusRestoredToOpener=true`.
- [x] Before tercatat  [x] Diperbaiki  [x] After diukur 3 viewport  [x] Suite hijau (a11y 01a–01b2)
- **Risiko:** atribut `inert` butuh Chromium ≥ 102 (Android System WebView yang tidak diperbarui): di sana JS trap tetap bekerja, tetapi tombol di belakang scrim tetap bisa diklik mouse — sama seperti sebelumnya.

### T-02 · HIGH · Drawer: fokus, Escape, inert ✅
- **Kritik:** "Fokus drawer mobile tidak masuk ke drawer; 10 Tab berikutnya keluar dan Escape tidak menutup."
- **Sebelum:** fokus tetap di `.menu-btn`; 10/10 Tab keluar; `closedByEscape=false`; sidebar tanpa `inert`/`tabindex`.
- **Perubahan:** `openDrawer()` memindahkan fokus ke `#sidebar` (`tabindex=-1`); Tab dikunci di sidebar saat drawer terbuka (layout < 1024 px); Escape menutup dan fokus kembali ke tombol menu; `aria-expanded`/`aria-controls` pada tombol menu; sidebar `inert` saat tertutup di layout mobile (dan saat pindah layout lewat `matchMedia`).
- **Sesudah:** 10/10 Tab di dalam; Escape menutup; fokus kembali; `sidebarInertAfterClose=true`; `aria-expanded=false`.
- [x] Before  [x] Diperbaiki  [x] After (mobile + tablet)  [x] Suite hijau (02a–02j)

### T-03 · HIGH · Target sentuh < 44 px ✅
- **Kritik:** "Target sentuh terlalu kecil: tombol 38px, chip 34px, checkbox 22px, link 21px."
- **Sebelum:** halaman 32 elemen < 44 px (`.btn.small` 38 px, `button.link` 41×21); state modal/edit 55 (chip 34 px, checkbox 22 px/label 40 px, input baris template 40 px, input file 21 px).
- **Perubahan (`styles.css`):** `.btn.small` 44 px; `.chip` 44 px; `.link` inline dengan padding 12/10 px (area sentuh 53×45 tanpa mengubah tata letak); checkbox/radio 24 px dengan `.check` min-height 44 px (label = area sentuh); `.input-row input` 44 px; `.check select` 44 px; `input[type=file]` min-height 44 px.
- **Sesudah:** halaman 0; state modal/edit 0 (target efektif = kotak label untuk input berlabel, pola WCAG 2.5.8).
- [x] Before  [x] Diperbaiki  [x] After 3 viewport  [x] Suite hijau (03a–03c, tablet/desktop)
- **Catatan desain:** kepadatan bertambah (chip & tombol kecil lebih tinggi) — layak ditinjau saat `DESIGN.md` ada.

### T-04 · HIGH · Picker file CSV tak terlihat/tak focusable ✅
- **Kritik:** "Picker file CSV tidak visible, tidak focusable, dan tidak dapat dibuka dengan Enter dari label."
- **Sebelum:** `#csvFile hidden` → `display:none`; label tak bisa difokus; Enter mengenai tombol di belakang → modal kedua.
- **Perubahan:** atribut `hidden` dihapus, input diberi kelas `.sr-file` (1×1 px terpotong, tetap di urutan Tab, `opacity:0`); ring fokus ditampilkan pada label lewat `.file-btn:focus-within`; `title="Pilih file CSV"`.
- **Sesudah:** `focusable=true`; saat modal dibuka fokus langsung di `#csvFile`; Enter → event `filechooser` (4d); label tetap bisa diklik pointer.
- [x] Before  [x] Diperbaiki  [x] After  [x] Suite hijau (04a–04e)

### T-05 · HIGH · Label aksesibel `#productPhoto` & 2 input template dinamis ✅
- **Kritik:** "`productPhoto` dan dua input dinamis template tidak memiliki label aksesibel yang memadai."
- **Sebelum:** `#productPhoto.labels=0`; `input[data-ti=label]` & `[placeholder]` hanya placeholder.
- **Perubahan:** `<label class="field-label" for="productPhoto">`; `aria-label` pada ketiga input template dinamis ("Label input tambahan N", "Placeholder input tambahan N", "Input tambahan N wajib diisi").
- **Sesudah:** `labels=1`; semua kontrol di editor produk/template bernama aksesibel (uji 05b, 05e: 0 kontrol tanpa nama).
- [x] Before  [x] Diperbaiki  [x] After  [x] Suite hijau (05a–05e)

### T-06 · HIGH · `overflow: hidden auto` merusak sticky header ✅
- **Kritik:** "`html`/`body` dengan `overflow: hidden auto` membuat header sticky keluar layar."
- **Sebelum:** `top = −600` setelah scroll 600 px (mobile); −464 (desktop).
- **Perubahan:** `overflow-x: hidden` hanya pada `html` (diteruskan ke viewport); `body` kembali `overflow: visible` sehingga bukan scroll container.
- **Sesudah:** `top = 0` pada 3 viewport; tidak ada overflow horizontal di 6 rute × 3 viewport; `.result-card` sticky desktop ikut bekerja.
- [x] Before  [x] Diperbaiki  [x] After  [x] Suite hijau (06a–06c, tablet/desktop)

### T-07 · HIGH · Hasil generate tanpa heading & orientasi ✅
- **Kritik:** "Setelah generate, `resultHtml` tidak memuat heading hasil; pengguna dipindah ke prompt ribuan piksel tanpa orientasi."
- **Sebelum:** 0 heading di kartu hasil; `<pre>` 3815 px (mobile); fokus di `BODY`.
- **Perubahan:** `<h2 id="resultHeading" tabindex="-1">Hasil prompt</h2>` di atas hasil (juga pada placeholder); `generate()` memfokuskan heading lalu `scrollIntoView` ke kartu hasil.
- **Sesudah:** heading H2 ada; `focusedAfterGenerate = H2#resultHeading`; kartu hasil terlihat di viewport; `aria-live` halaman tetap.
- [x] Before  [x] Diperbaiki  [x] After  [x] Suite hijau (07a–07d)

### T-08 · HIGH · Tidak ada H1; tab aktif hanya class ✅
- **Kritik:** "Tidak ada H1 dan tab aktif hanya memakai class, tanpa state ARIA."
- **Sebelum:** `h1Count=0`; `aria-current`/`role`/`aria-selected` null.
- **Perubahan:** nama project menjadi `<h1 id="projectName">`; tab & tautan sidebar aktif diberi `aria-current="page"` (dinonaktifkan pada yang lain).
- **Sesudah:** 1 H1; tab aktif `aria-current="page"`.
- **Keputusan:** navigasi antar-tampilan memakai pola `nav` + `aria-current`, bukan `role="tablist"` (tidak ada panel terpisah; satu `#page` dirender ulang).
- [x] Before  [x] Diperbaiki  [x] After  [x] Suite hijau (08a–08c)

### T-09 · HIGH · Focus ring kontras rendah ✅
- **Kritik:** "Focus ring field `#bfdbfe` hanya 1,42:1 pada putih dan 1,29:1 pada body; fokus tombol memakai outline browser yang berbeda."
- **Sebelum (fokus keyboard):** field `3px solid #bfdbfe` = 1,42:1; tombol `outline: auto 1px` default browser (2,84:1 terhadap tombolnya).
- **Perubahan:** satu sistem ring untuk semua kontrol: `:focus-visible` → `3px solid var(--brand) #1d4ed8`, offset 2 px (tombol/chip/link/tab) atau 0 (field); di sidebar (latar gelap) ring putih offset −3 px. Tidak ada warna baru: `--brand` dan `#fff` sudah ada.
- **Sesudah:** field & tombol `solid 3px`, rasio vs putih 6,7:1, vs body 6,1:1; sidebar putih 17,7:1 pada `#0f172a`.
- [x] Before  [x] Diperbaiki  [x] After  [x] Suite hijau (09a–09d)

### T-10 · HIGH · State hover/active/focus/disabled tidak konsisten ✅
- **Kritik:** "Hover, active, focus, dan disabled tidak konsisten antar-varian kontrol; tidak ada aturan `:active` khusus."
- **Sebelum:** `:active` 0, `:focus-visible` 0, state chip/link 0.
- **Perubahan:** aturan seragam dengan token yang sudah ada: hover (`.btn` → `--bg`, primary → `--brand-dark`, danger → `brightness`), `:active` (`brightness`) untuk `.btn`, `.icon-btn`, `.chip`, `.link`, `.tabs button`; hover/active dinonaktifkan saat `:disabled`; `.chip` & `.link` punya hover/active/focus.
- **Sesudah:** `:active` 7, `:focus-visible` 12, chip 1, link 3 (hitungan aturan CSS).
- [x] Before  [x] Diperbaiki  [x] After  [x] Suite hijau (09*, tidak ada regresi)
- **Catatan desain:** nilai hover/active adalah pilihan minimal dari palet yang ada; bisa disempurnakan saat `DESIGN.md` tersedia.

### T-11 · HIGH · Em dash berlebihan ✅ (disetujui pemilik: "hapus emdash, jika harus gunakan strip pendek")
- **Kritik:** "Em dash muncul pada 54 instance elemen teks dalam ekstraksi rute."
- **Sebelum (ukuran kami):** 20 tampil di UI (generator 2, character 3, produk 3, template 7, riwayat 1, backup 4); 45 karakter em dash di source (app.js 27, index.html 4, core.js 12, styles.css 1, MainActivity.kt 1); prompt hasil memuat `## TUGAS — …`, `## BAHAN PRODUK — …`. Angka 54 tidak kami dapatkan dengan hitungan ini.
- **Perubahan:** semua em dash dihapus dari aset aplikasi. Diganti tanda baca yang tepat: titik dua (daftar "label: alasan", variabel, judul modal, header prompt `## TUGAS: …` / `## BAHAN PRODUK: …`, `(WAJIB, TERKUNCI, …)`), koma/titik kala/kalimat baru (penjelasan), titik tengah `·` (pemisah meta "DATA CONTOH" di ringkasan backup, sama seperti sidebar). **Strip pendek `–` hanya di 3 tempat** yang memang merupakan strip: status koneksi "Online – fungsi utama bekerja tanpa internet" (2 teks) dan placeholder awal `#projectName`/`#saveStatus` (langsung ditimpa JS). Komentar kode memakai `–`.
- **Tes ikut diperbarui:** `core.test.js` (2 asersi header `## BAHAN PRODUK: …`), `ui.test.cjs` (A4c header prompt; A14a "Tidak ada. Belum diimplementasikan").
- **Sesudah:** 0 em dash di 6 rute × 3 viewport; 0 di prompt hasil (`copyFull`), 0 di `csvExample()` dan backup JSON; core 17/17, UI 90/0, a11y 58/0.
- [x] Before  [x] Persetujuan pemilik  [x] Diperbaiki  [x] After  [x] Suite hijau
- **Batasan:** template bawaan yang **sudah tersimpan** di data pengguna lama masih memuat teks lama (snapshot); hanya project/template baru yang memakai teks baru. Riwayat lama = snapshot, tidak berubah.

### T-12 · HIGH · Smooth scroll & transisi mengabaikan reduced motion ✅
- **Kritik:** "Smooth scroll dan transisi tetap berjalan saat `prefers-reduced-motion: reduce`."
- **Sebelum:** 0 aturan `@media (prefers-reduced-motion)`, 0 pengecekan di JS; dengan reduce: transisi sidebar 0,25 s, `scrollIntoView smooth`.
- **Perubahan:** `@media (prefers-reduced-motion: reduce)` menonaktifkan transisi/animasi/`scroll-behavior`; `prefersReducedMotion()` di `app.js` memilih `behavior: 'auto'`.
- **Sesudah:** transisi 1e-05 s; `scrollIntoView` → `auto` saat reduce, `smooth` tanpa reduce. Tidak ada motion baru ditambahkan.
- [x] Before  [x] Diperbaiki  [x] After  [x] Suite hijau (12a–12c)

### T-13 · MEDIUM · Tidak ada `DESIGN.md` ⏳
- **Kritik:** "Tidak ada `DESIGN.md`; semua keputusan visual tetap draft tanpa arah."
- **Status:** menunggu pemilik (TANYA-02). AI tidak mengarang identitas; arah "ElevateOS" disebut di handoff tetapi detailnya tidak tersimpan. Bahan untuk pemilik: Lampiran A (inventaris token aktual).
- [ ] Isi disediakan pemilik  [ ] Diformat AI  [ ] Diterapkan

### T-14 · MEDIUM · Tidak ada dark theme ⏳
- **Kritik:** "Tidak ada dark theme nyata; konteks browser dark tetap menampilkan UI light."
- **Status:** menunggu arahan desain (prioritas 7). `<meta name="color-scheme" content="light">` dipertahankan agar tidak ada paduan gelap/terang setengah jadi.
- [ ] Keputusan pemilik (perlu / tidak)  [ ] Token dark  [ ] Implementasi  [ ] After

### T-15 · MEDIUM · Sistem visual tidak terdokumentasi 🔄
- **Kritik:** "Inventaris warna dan tombol cukup bervariasi, tetapi alasan sistem visualnya belum tertulis."
- **Selesai:** inventaris faktual token yang dipakai (`:root` warna, radius, shadow, font, ukuran, motion) → **Lampiran A**. Ini inventaris, bukan gaya baru.
- **Tersisa:** alasan/hierarki tertulis = isi `DESIGN.md` → menunggu pemilik (T-13).
- [x] Inventaris  [ ] Alasan tertulis (DESIGN.md)

### T-16 · LOW · Panjang baris desktop ✅
- **Kritik:** "Beberapa paragraf desktop mencapai sekitar 103 sampai 124 karakter per baris."
- **Sebelum:** rute satu kolom (character/produk/backup) ≈137 karakter/baris (1094 px); generator 62–77.
- **Perubahan:** `.card p { max-width: 75ch; }`.
- **Sesudah:** 75 ch (≈86 estimasi karakter dengan metode 0,5 em); generator tidak berubah.
- [x] Before  [x] Diperbaiki  [x] After (desktop)  [x] Suite hijau (16)

### T-17 · LOW · Header mobile 236,5 px (29,1 %) ⏳
- **Kritik:** "Header mobile 236,5px atau 29,1% dari viewport 812px."
- **Status:** terverifikasi persis (236,5 px); belum diubah karena cara memadatkan header adalah keputusan desain (prioritas 7). Opsi untuk dipilih pemilik: (a) nama project + kode dalam satu baris; (b) banner DATA CONTOH lebih ringkas/ satu baris; (c) tab 5 kolom dalam satu baris dengan label pendek; (d) tab horizontal scroll. Dampak ke T-18 (nama 2 baris) perlu diperhitungkan.
- [ ] Pemilik memilih opsi  [ ] Diperbaiki  [ ] After (tinggi & %)

### T-18 · LOW · Nama project panjang terpotong tanpa akses ✅
- **Kritik:** "Nama project panjang memakai elipsis mobile; ini bukan overflow, tetapi nama lengkap harus tetap dapat diakses."
- **Sebelum:** nama 78 karakter: `scrollWidth 680 > clientWidth 230`, elipsis 1 baris, tanpa `title`.
- **Perubahan:** `title` = nama lengkap (diperbarui di `renderTopbar`); nama ditampilkan maks. 2 baris (`-webkit-line-clamp: 2`, `overflow-wrap: anywhere`); nama penuh tetap di DOM dan di sidebar.
- **Sesudah:** `titleAttr` ada; nama 2 baris; tidak ada pelebaran dokumen.
- [x] Before  [x] Diperbaiki  [x] After  [x] Suite hijau (18a–18c)

---

## 3. Temuan baru (di luar daftar handoff)

| Kode | Temuan | Status | Keterangan |
|---|---|---|---|
| BARU-01 | Modal bisa bertumpuk: Enter pada tombol di belakang scrim membuka modal kedua (ditemukan saat mengukur T-04). | ✅ | Hilang bersama T-01 (inert + trap); diuji 04e & 01c. |
| BARU-02 | Setelah generate di mobile, hasil berada di bawah viewport tanpa penanda visual; fokus tetap di body. | ✅ | Hilang bersama T-07 (heading terfokus + gulir); diuji 07a–07c. |
| BARU-03 | `#page` memakai `aria-live="polite"` pada seluruh halaman: setiap render (ganti tab, simpan) membacakan ulang seluruh isi halaman ke screen reader — potensi kebisingan. | 📝 | Belum diuji dengan screen reader nyata; tidak diubah karena di luar daftar. Usulan: pindahkan `aria-live` ke region hasil/toast saja. **Minta persetujuan.** |

---

## 4. Yang sudah baik dan harus dipertahankan (BAIK)

| Kode | Butir | Status |
|---|---|---|
| BAIK-01 | Tidak ada overflow horizontal dokumen pada rute & viewport yang diuji. | ✅ terjaga (diukur ulang 6 rute × 3 viewport; UI suite A2/B/C1) |
| BAIK-02 | Teks utama kontras baik (meta `#9ca3af` pada `#1e3a8a` 4,08:1 — tetap). | ✅ terjaga (CONTRAST_EXTRA) |
| BAIK-03 | Fungsi utama berjalan: generate, copy, CRUD, CSV, backup, snapshot riwayat, validasi. | ✅ (core 17/17, UI 90/0) |
| BAIK-04 | Data contoh diberi label jujur (banner DATA CONTOH, pill). | ✅ terjaga |
| BAIK-05 | Tidak ada console error; tidak ada gradient/glassmorphism/glow berlebihan; alt foto referensi ada. | ✅ (tidak ada error konsol di a11y suite; tidak ada efek baru ditambahkan) |

---

## 5. Aturan kerja wajib (ATUR) — dari handoff

| Kode | Aturan | Status |
|---|---|---|
| ATUR-01 | Gunakan antislop core/ui/human/layoutmobile dalam mode *after*. | ⏳ Tidak tersedia sebagai alat di lingkungan ini; diganti skrip `audit/scripts/baseline.cjs after` + `tests/ui/a11y.test.cjs`. |
| ATUR-02 | Jangan mengubah source di luar `audit/` tanpa persetujuan nomor temuan. | ✅ Dijalankan pada fase audit; perubahan source dilakukan **setelah** arahan pemilik "kerjakan yang bisa tanpa konfirmasi" (2026-12-02). |
| ATUR-03 | Jangan menentukan palet, font, radius, shadow, motion, atau gaya baru sendiri. | ✅ Tidak ada token warna/font/radius/shadow baru; ring fokus & state memakai `--brand`, `--bg`, `--line`, `--brand-dark`, `#fff` yang sudah ada; tanpa motion baru. |
| ATUR-04 | Jangan membuat `DESIGN.md` dengan identitas rekaan. | ✅ Tidak dibuat. |
| ATUR-05 | Jangan memperbaiki nomor yang tidak disebut; masalah baru didokumentasi dulu. | ✅ BARU-01/02 hilang sebagai efek samping perbaikan nomor yang disebut; BARU-03 hanya dicatat. |
| ATUR-06 | Jangan mengklaim pengujian Android nyata, screen reader, Lighthouse, CWV jika tidak dijalankan. | ✅ Tidak diklaim (lihat §9 "Belum diuji"). |
| ATUR-07 | Pertahankan fungsi yang sudah baik. | ✅ 17/17 · 90/0. |
| ATUR-08 | Jangan menganggap semua teks muted / semua focus ring gagal — gunakan computed data per selector. | ✅ Diukur per selector (09: select, tombol utama, kecil, ghost, menu, sidebar). |
| ATUR-09 | Jangan menganggap semua screenshot light/dark identik. | ✅ Di luar lingkup (tidak ada dark theme; T-14). |
| ATUR-10 | Elipsis nama project = truncation, bukan overflow. | ✅ Dicatat sebagai truncation (T-18). |
| ATUR-11 | Jangan mengklaim semua alt image hilang. | ✅ Alt foto tetap ada (`alt="Foto referensi"` / `alt=""`). |

---

## 6. Definition of done per nomor (DOD)

Untuk setiap nomor yang dikerjakan:
1. **DOD-01** Catat kondisi sebelum: screenshot, selector, computed style, geometri, perilaku. ✅ (`audit-001`, `raw/baseline-*.json`, `screenshots/before/`)
2. **DOD-02** Implementasikan hanya perubahan yang diperlukan. ✅
3. **DOD-03** Jalankan ulang Playwright Chromium headless pada rute & viewport terdampak. ✅ (`raw/after-*.json`)
4. **DOD-04** Uji minimal keyboard, focus order, focus ring, tap target, overflow, reduced motion bila relevan. ✅ (`tests/ui/a11y.test.cjs` 58/0)
5. **DOD-05** Buat laporan sebelum/sesudah dengan bukti yang dapat dibandingkan. ✅ (`audit-001-after-2026-12-02.md`)
6. **DOD-06** Jalankan kembali suite existing tanpa regresi. ✅ (core 17/17, UI 90/0)
7. **DOD-07** Laporkan apa yang berubah, apa yang belum diuji, risiko tersisa. ✅ (§9 & §10 dokumen ini)

---

## 7. Konteks pendekatan (KONTEK) — "Vanilla + Motion" (arah, bukan persetujuan)

| Kode | Butir | Status |
|---|---|---|
| KONTEK-01 | Pertahankan arsitektur vanilla HTML/CSS/JS; jangan migrasi ke React. | ✅ Dijalankan (tanpa framework). |
| KONTEK-02 | `motion.div`/`AnimatePresence` bukan target literal. | ✅ Tidak dipakai. |
| KONTEK-03 | Bila motion disetujui: package `motion` vanilla (ES module/build lokal) atau CSS/WAAPI untuk transisi sederhana. | ⏳ Menunggu TANYA-03/04. |
| KONTEK-04 | Rencanakan build step secara eksplisit; repo tanpa `package.json`; aset uji dan aset APK harus sinkron. | ⏳ Menunggu TANYA-04. Saat ini aset statis di `app/src/main/assets/www/` dipakai langsung oleh WebView dan suite. |
| KONTEK-05 | Jangan tambah dependency sebelum ruang lingkup disetujui & pipeline aset diperiksa. | ✅ Tidak ada dependency baru. |
| KONTEK-06 | Motion hanya untuk tujuan jelas (continuity modal/drawer/toast, orientasi hasil). | ⏳ Belum ada motion baru. |
| KONTEK-07 | Hormati `prefers-reduced-motion`: matikan smooth scroll & transisi non-esensial. | ✅ T-12. |
| KONTEK-08 | Jangan menganimasikan semua elemen; elevasi untuk hierarki nyata (modal & toast boleh, kartu tidak). | ✅ Tidak diubah; elevasi kartu tetap shadow kecil. |

---

## 8. Angka & artefak dasar (DASAR) — dari handoff, dan ketersediaannya di repo ini

| Kode | Butir handoff | Tersedia di repo ini? |
|---|---|---|
| DASAR-01 | 18 temuan: 12 HIGH, 3 MEDIUM, 3 LOW. | ✅ Dipetakan T-01…T-18. |
| DASAR-02 | Delivery Gate: FAIL. | ✅ Dicatat; gate ditinjau ulang setelah butir ⏳ selesai. |
| DASAR-03 | 163 PNG dan 90 file data mentah di `audit/`. | ❌ Tidak ada di repo/Drive saat audit kami; kami membuat baseline sendiri (7+7 PNG, 2 JSON). |
| DASAR-04 | Enam rute: Generator, Character, Produk, Template, Riwayat, Backup & Pengaturan. | ✅ Dipakai. |
| DASAR-05 | Viewport 375×812, 768×1024, 1440×900. | ✅ Dipakai. |
| DASAR-06 | Light & emulasi `prefers-color-scheme: dark`; aplikasi hanya light. | 🔄 Light diukur; emulasi dark tidak diulang (T-14 ⏳). |
| DASAR-07 | 1.014 pemeriksaan teks tanpa kegagalan kontras; meta project aktif `#9ca3af` pada `#1e3a8a` 4,08:1. | 🔄 Tidak ada data mentahnya; nilai 4,08:1 kami hitung ulang (`CONTRAST_EXTRA`) ✓. |
| DASAR-08 | Suite UI existing 90/0; bukti `audit/raw/ui-test-rerun.txt`. | ✅ Dijalankan ulang 90/0 (`docs/ui-test-results.json`). |
| DASAR-09 | Belum diuji HP/emulator/WebView Android. | ✅ Tetap — lihat §11. |
| DASAR-10 | Belum ada Lighthouse/CWV/screen reader/zoom nyata. | ✅ Tetap — lihat §11. |
| DASAR-11 | Tidak ada env/API key/login untuk audit. | ✅ Sama. |
| DASAR-12 | Perintah suite: `NODE_PATH=/home/user/audit-tools/node_modules node tests/ui/ui.test.cjs`. | 🔄 Path tidak ada di lingkungan ini; pakai `NODE_PATH=/home/user/uitools/node_modules` (atau `tests/ui/node_modules`). |

---

## 9. Pertanyaan ke pemilik (TANYA)

| Kode | Pertanyaan | Status | Catatan |
|---|---|---|---|
| TANYA-01 | Nomor temuan mana yang disetujui? | ✅ Terjawab sebagian via arahan: *"kerjakan perbaikan yang bisa tanpa konfirmasi"* → T-01…10, 12, 16, 18 dikerjakan; T-11 dikerjakan setelah persetujuan eksplisit (2026-12-02). **Masih perlu jawaban** untuk T-13/14/15 (desain), T-17 (header), BARU-03 (`aria-live`). |
| TANYA-02 | Apakah isi `DESIGN.md` sudah disediakan/disetujui? | ⏳ | Lampiran A = bahan inventaris. Arah "ElevateOS" belum punya detail. |
| TANYA-03 | Transisi motion mana yang dibutuhkan & perilaku reduced motion? | 🔄 | Reduced motion sudah dihormati (T-12). Pertanyaan tersisa: transisi apa yang **ditambahkan** (drawer slide? modal fade? toast?) — default kami: tidak ada motion baru. |
| TANYA-04 | `package.json` + build step untuk Motion disetujui, atau tetap statis? | ⏳ | Default kami: tetap statis tanpa build. |

## 10. Urutan prioritas (PRIOR) — dari handoff & progres

| # | Kelompok | Status |
|---|---|---|
| PRIOR-1 | 01–05 keyboard & nama aksesibel | ✅ |
| PRIOR-2 | 06, 07 scroll container, sticky, orientasi hasil | ✅ |
| PRIOR-3 | 03 target sentuh ≥ 44×44 | ✅ |
| PRIOR-4 | 08–10 semantik, fokus, state kontrol | ✅ |
| PRIOR-5 | 12 reduced motion | ✅ |
| PRIOR-6 | 11 em dash (setelah persetujuan eksplisit) | ✅ |
| PRIOR-7 | 13–17 arah desain, tema, tipografi, kerapatan header | 🔄 (16 ✅; 13/14/15/17 ⏳) |
| PRIOR-8 | 18 akses nama lengkap | ✅ |

## 11. Belum diuji, risiko, dan langkah berikutnya

**Belum diuji (tidak diklaim):**
- Perangkat Android fisik / emulator / WebView Android nyata (APK v1.0.0 di Release **belum** memuat perbaikan ini — perlu build v1.0.1).
- Screen reader nyata (TalkBack/VoiceOver); hanya atribut ARIA, nama aksesibel, dan urutan fokus yang diperiksa.
- Lighthouse, Core Web Vitals, zoom perangkat nyata, sentuhan nyata (target diukur dari geometri).
- Emulasi `prefers-color-scheme: dark` (terkait T-14).

**Risiko:**
- `inert` tidak didukung Chromium < 102 → JS trap tetap bekerja, klik mouse di belakang scrim tetap mungkin (seperti sebelumnya).
- Kepadatan meningkat (chip 34→44 px, tombol kecil 38→44 px) → lebih banyak gulir di mobile; layak ditinjau saat `DESIGN.md` ada.
- Nama project 2 baris menambah tinggi header **hanya** untuk nama panjang (T-17 masih terbuka).
- `.card p { max-width: 75ch }` membuat paragraf lebih sempit dari kartu di layar lebar — perubahan tipografi minimal, mudah dibalik (1 baris).

**Langkah berikutnya (menunggu pemilik):** jawab TANYA-02…04 → `DESIGN.md` → T-13/14/15/17 → BARU-03 → build APK v1.0.1 + catatan rilis → tinjau Delivery Gate.

## Lampiran A — Inventaris token visual aktual (bahan T-15, bukan usulan)

| Kelompok | Nilai yang dipakai (`styles.css`) |
|---|---|
| Warna teks | `--ink #111827`, `--muted #4b5563`, header brand `#1e3a8a` (`.step`), sidebar teks `#e5e7eb`/`#9ca3af` |
| Latar | `--bg #f3f4f8`, `--surface #fff`, sidebar `#0f172a`, item aktif `#1e3a8a`, prompt `#0b1220`, banner `#fde68a` |
| Aksen | `--brand #1d4ed8`, `--brand-dark #1e40af`, `--brand-soft #dbeafe`, sidebar primary `#2563eb` |
| Semantik | ok `#047857/#d1fae5`, warn `#b45309/#fef3c7`, danger `#b91c1c/#fee2e2` |
| Garis | `--line #d1d5db`, `--line-strong #9ca3af` |
| Radius | 12 px kartu, 10 px tombol/field/tab, 8 px kecil, 999 px chip/pill, 16 px modal |
| Elevasi | `--shadow` kecil (kartu, toast), `0 -8px 40px` (modal), tanpa gradient/glass/glow |
| Tipografi | system-ui stack; 20/18/17/16/15/14/13.5/13/12 px; `code` monospace |
| Motion | sidebar `transform .25s ease`, toast `opacity .3s`; `scrollIntoView smooth` saat generate; kini menghormati reduced motion |
| Target | tombol 44 px (kecil 44 px, besar 54 px), ikon 44×44, tab 44 px, chip 44 px, item sidebar 56 px |
