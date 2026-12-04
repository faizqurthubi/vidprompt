# ROADMAP VidPrompt — acuan perbaikan (known issues, kritik, status)

- **Dokumen:** acuan tunggal untuk perbaikan VidPrompt. Setiap butir kritik dipecah dan diberi kode agar mudah dilacak.
- **Sumber kritik:** `HANDOFF-AI.md` (Drive, folder privat VidPrompt, 2026-12-02) → 18 temuan + 6 kritik utama + 11 aturan kerja + DoD + 4 pertanyaan.
- **Bukti:** `audit/anti-slop/audit-001-2026-12-02.md` (sebelum), `audit/anti-slop/audit-001-after-2026-12-02.md` (sebelum/sesudah), data mentah `audit/raw/baseline-2026-12-02.json` & `audit/raw/after-2026-12-02.json`, screenshot `audit/screenshots/{before,after}/`.
- **Bukti putaran 3:** `audit/anti-slop/audit-002-design-2026-12-02.md`; data mentah `audit/raw/{design-contrast-design,design-contrast-app,fonts-fetch,fonts-verify,elevateos-extract}-2026-12-02.json`, `audit/raw/after-2026-12-02.json` (diperbarui), screenshot `audit/screenshots/after/` (diperbarui); `docs/DESIGN.md` = salinan `DESIGN.md` pemilik (Drive, draft-v1).
- **Diperbarui:** 2026-12-02, setelah putaran perbaikan 1 (T-01…10, 12, 16, 18), persetujuan T-11 (em dash), **putaran 3: verifikasi Playwright + penerapan `DESIGN.md` pemilik**, dan **putaran 4: bank universal (ARCH-01…05, v1.1.0)**, **putaran 5: logo & ikon pemilik (ICON-06, v1.1.1, 3 Des 2026)**, dan **putaran 6: redesign Tuckii (RD-01…16, token v2 + font Sora/Caveat, 3 Des 2026)**, dan **rilis v1.2.0 (versionCode 7, 3 Des 2026)**. **Putaran 7: sidebar panel terang + chip label referensi (RD-17/18, 3 Des 2026)**. **Putaran 8: ikon launcher logo baru (ICON-07, 3 Des 2026)**. **Putaran 9: perbaikan kunci gulir modal + lencana nomor (RD-19/20, 3 Des 2026)**. **Putaran 10: seluruh ikon Lucide diganti with-icons-brutal (RD-21, 3 Des 2026)**, **putaran 11: umpan balik pemilik (RD-22 tab stroke hitam + tombol hapus ikon, RD-23 ceklis brutal, 3 Des 2026)**, dan **rilis v1.2.1 (versionCode 8, 3 Des 2026)**, **putaran 12-13: umpan balik pemilik (RD-24…31: kotak brutal, tab, navigasi kontekstual, keyboard-modal, halaman awal, 3 Des 2026)**, dan **rilis v1.2.2 (versionCode 9, 3 Des 2026)**, **putaran 21: warna ikon tunduk token (RD-32/33, 3 Des 2026)**, **rilis v1.2.3 (versionCode 10, 3 Des 2026)**, **rilis v1.2.4 (versionCode 11, koreksi warna ikon, 3 Des 2026)**, dan **rilis v1.2.5 (versionCode 12, ikon hapus merah, 3 Des 2026)**.

## Legenda status

| Tanda | Arti |
|---|---|
| ✅ | Selesai dikerjakan, dibuktikan dengan data terkomputasi, suite hijau |
| 🔄 | Sebagian selesai / sedang berjalan |
| ⏳ | Menunggu keputusan pemilik (desain / persetujuan eksplisit) |
| 📝 | Hanya dicatat (belum dikerjakan, belum disetujui) |

Arahan pemilik (2026-12-02): *"kerjakan perbaikan yang bisa tanpa konfirmasi"* → semua butir yang **tidak** bergantung pada keputusan desain (palet, font, radius, shadow, motion baru, build step, `DESIGN.md`) dikerjakan. Persetujuan eksplisit berikutnya: **T-11** (*"hapus emdash, jika harus gunakan strip pendek"*) → dikerjakan. Butir yang bergantung pada keputusan desain menunggu.

Jawaban pemilik atas 5 pertanyaan tindak lanjut `DESIGN.md` (2026-12-02): **(1)** token draft-v1 (*token_status: proposed*) **belum mengikat** → "uji via Playwright dulu"; **(2)** kalimat Produk: *"untuk vidprompt alat menyusun prompt video"*; **(3)** font: *"lakukan verifikasi Playwright"*; **(4)** tema gelap vs terang: *"ikut rekomendasi kamu"*; **(5)** pola tile aksi: *"rekomendasi kamu. Pola tile aksi mungkin bagus"*. Hasil verifikasi dan keputusan yang kami ambil: §3b (DES-01…DES-12), `audit/anti-slop/audit-002-design-2026-12-02.md`.

## 0. Ringkasan

| Kode kelompok | Jumlah | ✅ | 🔄 | ⏳ | 📝 |
|---|---|---|---|---|---|
| KRIT — kritik utama | 6 | 4 | 1 | 1 | 0 |
| T — temuan bernomor (handoff) | 18 | 18 | 0 | 0 | 0 |
| BARU — temuan baru (audit kami) | 3 | 2 | 0 | 0 | 1 |
| BAIK — yang harus dipertahankan | 5 | 5 terjaga | – | – | – |
| ATUR — aturan kerja wajib | 11 | 10 dijalankan | – | 1 (tidak tersedia) | – |
| DOD — definition of done | 7 | 7 dijalankan untuk tiap nomor ✅ | – | – | – |
| TANYA — pertanyaan ke pemilik | 4 | 3 (terjawab) | 1 (sebagian) | 0 | – |
| DES — penerapan `DESIGN.md` (putaran 3) | 12 | 12 | 0 | 0 | 0 |
| RD — redesign Tuckii (putaran 6-23) | 36 | 33 | 0 | 2 | 1 |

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
| Focus ring field: warna, rasio vs putih | `#bfdbfe` 1,42:1 (ring default) | putaran 1: `#1d4ed8` 6,7:1 (3 px) → **putaran 3: `accent #0F5C5A` 7,8:1, 2 px + offset 2 px**; sidebar: ring `on-night` 16,2:1 |
| Aturan `:active` / `:focus-visible` di CSS | 0 / 0 | 7 / 12 |
| `prefers-reduced-motion`: transisi sidebar / `scrollIntoView` | 0,25 s / `smooth` | 1e-05 s / `auto` (tetap `smooth` tanpa reduce) |
| Panjang baris rute satu kolom (desktop) | ≈137 karakter | putaran 1: 75 ch → **putaran 3: 70 karakter nyata = `34em` (≈544 px)**; `70ch` ditolak karena glyph "0" Plus Jakarta Sans 0,75 em (= 109 karakter) |
| Atribut `title` nama project (nama lengkap) | tidak ada | ada, plus maks. 2 baris |
| Tinggi header mobile | 236,5 px (29,1 %) | 236 px (29,1 %) — **belum** (T-17; DESIGN.md tidak membahas kepadatan header) |
| Em dash tampil di UI (6 rute) · di prompt hasil | 20 · ada | **0 · 0** (header prompt `## TUGAS: …`, `## BAHAN PRODUK: …`) |
| Overflow horizontal (3 viewport × 6 rute) | tidak ada | tidak ada |
| Hex / `rgb()` ditulis langsung di luar `:root` | 55 / 6 | **0 / 0** (13 token + turunan alpha di `:root`; `DESIGN_TOKENS_STATIC`) |
| Kontras token (Playwright, WCAG 2.x) | (palet lama tidak diuji terhadap token) | **27/27 pasangan wajib lulus**: teks ≥ 4,5:1, batas/ring ≥ 3:1 (`design-contrast-app`) |
| Font antarmuka / prompt | system-ui / ui-monospace | **Plus Jakarta Sans / JetBrains Mono** dibundel (woff2 variabel, 2 file, 58.780 B, OFL 1.1); termuat, sumbu variabel bekerja, tanpa overflow 375/768/1440 (`fonts-verify`) |
| Tombol primary per layar | 2–3 (sidebar + kepala halaman + tiap item Riwayat) | **maks 1** (diuji 6 rute + state hasil: D1/D2) |
| Emoji di antarmuka | 7 lokasi (🔒 🔓 📷 🗑 ✕ ☰ ▶) | **0** (SVG `aria-hidden`) |
| Konten maks / transisi sidebar | 1200 px / 250 ms | **1120 px / 200 ms** |
| Suite: core / UI / a11y | 17/17 · 90/0 · (belum ada) | 17/17 · **118/0** (90 + 28 aturan DESIGN.md) · **58/0** |

---

## 1. Kritik utama (KRIT)

| Kode | Kritik (ringkas, dari handoff) | Terkait | Status |
|---|---|---|---|
| KRIT-01 | Suite 90/90 memberi rasa aman yang sempit: tidak menangkap focus trap, akses keyboard ke file picker, tap target kecil, kegagalan sticky, semantik kurang. | T-01…T-10 | ✅ Ditambah `tests/ui/a11y.test.cjs` (58 pemeriksaan) yang mengunci semua perbaikan; suite lama tetap 90/0. |
| KRIT-02 | Hambatan terbesar adalah operasi tanpa mouse: fokus keluar modal, drawer tanpa fokus/Escape, picker CSV tak bisa keyboard, beberapa field tanpa label. | T-01, 02, 04, 05 | ✅ Semua diukur ulang: 0 Tab keluar modal/drawer, Escape bekerja, picker dibuka Enter, label lengkap. |
| KRIT-03 | Mobile belum dirancang untuk sentuhan: tombol 38 px, chip 34 px, checkbox 22 px, link 21 px. | T-03 | ✅ Tombol kecil 44 px, chip 44 px, checkbox 24 px dengan label 44 px sebagai area sentuh, link 45 px. |
| KRIT-04 | Perilaku scroll diperbaiki sebelum polesan visual: header sticky tidak menahan; hasil generate memindahkan pengguna tanpa heading. | T-06, T-07 | ✅ Sticky menempel (top = 0); heading H2 + fokus + gulir ke hasil. |
| KRIT-05 | Sistem visual belum memiliki alasan tertulis; `DESIGN.md` harus datang dari pemilik. | T-13, T-14, T-15 | ✅ `DESIGN.md` pemilik (Drive, draft-v1) diverifikasi Playwright (kontras 27/27, font termuat) dan diterapkan penuh (DES-01…DES-12); alasan tertulis = `docs/DESIGN.md`. |
| KRIT-06 | Motion dan shadow tidak dilarang; yang dihindari: motion tanpa tujuan, motion yang mengabaikan reduced motion, elevasi berlebihan. | T-12, KONTEK-05…08 | ✅ Aturan DESIGN.md diterapkan: gerak 150–200 ms hanya untuk umpan balik (sidebar .2 s, tombol .15 s, toast .2 s), reduced motion dihormati (T-12), elevasi dua level (`--shadow-rest` tidak ada, `--shadow-raised` untuk modal/toast). Tidak ada motion baru. |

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
- **Catatan desain:** kepadatan bertambah (tombol kecil 44 px) — ditinjau pada putaran 3: DESIGN.md menetapkan tinggi min 44 px, jadi kepadatan ini sesuai desain.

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
- **Catatan desain:** putaran 3 mengganti nilai state dengan aturan DESIGN.md: hover primary `accent-hover`, secondary border/teks `accent`, active `accent-hover` + `--shadow-pressed`, ghost latar `canvas`; tetap 7 aturan `:active`.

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

### T-13 · MEDIUM · Tidak ada `DESIGN.md` ✅
- **Kritik:** "Tidak ada `DESIGN.md`; semua keputusan visual tetap draft tanpa arah."
- **Status:** ✅ Isi disediakan pemilik (Drive, folder vidprompt, `DESIGN.md` 7.653 byte, 2 Des 2026 13:59 UTC; `status: draft-v1`, `token_status: proposed`, referensi elevateos.com). Salinan verbatim di `docs/DESIGN.md` (kalimat Produk diisi dari jawaban pemilik). Verifikasi Playwright sebelum diterapkan: (a) ekstraksi CSS asli elevateos.com (`elevateos-extract.cjs`) → situs asli **gelap** (latar oklch 16 %, aksen bronze, Instrument Sans/Archivo, radius 8 px, gradient + glow) = bukan sumber nilai DESIGN.md, dan DESIGN.md sendiri melarang gradient/glow → nilai usulan tetap dipakai (lihat audit-002 §2); (b) kontras 27/27 (`design-contrast.cjs`). Diterapkan sebagai DES-01…DES-12. AI tidak mengarang isi.
- [x] Isi disediakan pemilik  [x] Salinan verbatim (hanya kalimat Produk dari jawaban pemilik)  [x] Diverifikasi Playwright  [x] Diterapkan (DES-01…12)

### T-14 · MEDIUM · Tidak ada dark theme ✅ (keputusan: tetap terang + satu blok `night`)
- **Kritik:** "Tidak ada dark theme nyata; konteks browser dark tetap menampilkan UI light."
- **Keputusan** (pemilik: "ikut rekomendasi kamu", 2026-12-02): aplikasi tetap **terang** (canvas `#F6F4EF` + kartu `#FFFFFF`); token `night`/`on-night` dipakai untuk **satu** blok kontras per layar = sidebar navigasi (desktop rail / drawer mobile); blok prompt, toast, dan banner semuanya terang. Dark theme penuh **tidak** dibuat karena DESIGN.md tidak mendefinisikan token dark ("Don't: jangan menambah warna… tanpa mengubah file ini dulu") dan deskripsinya menyebut aplikasi "terang". `<meta name="color-scheme" content="light">` dipertahankan. Diuji: D8 (hanya `.sidebar` berlatar `night`), `14_DARK_THEME` (meta light, 0 aturan `prefers-color-scheme`).
- [x] Keputusan pemilik (tidak, untuk sekarang)  [x] Token `night` diterapkan pada satu blok  [x] Implementasi  [x] After (D8, `14_DARK_THEME`)

### T-15 · MEDIUM · Sistem visual tidak terdokumentasi ✅
- **Kritik:** "Inventaris warna dan tombol cukup bervariasi, tetapi alasan sistem visualnya belum tertulis."
- **Selesai:** inventaris faktual token yang dipakai (`:root` warna, radius, shadow, font, ukuran, motion) → **Lampiran A**. Ini inventaris, bukan gaya baru.
- **Selesai (putaran 3):** alasan/hierarki tertulis = `DESIGN.md` pemilik (Warna, Tipografi, Bentuk, Tombol, Layout & komponen, Suara, Do/Don't); diterapkan sebagai token CSS + aturan komponen (DES-01…12). Lampiran A tetap sebagai inventaris **sebelum** (historis).
- [x] Inventaris (sebelum)  [x] Alasan tertulis (DESIGN.md)  [x] Diterapkan & diuji

### T-16 · LOW · Panjang baris desktop ✅
- **Kritik:** "Beberapa paragraf desktop mencapai sekitar 103 sampai 124 karakter per baris."
- **Sebelum:** rute satu kolom (character/produk/backup) ≈137 karakter/baris (1094 px); generator 62–77.
- **Perubahan:** putaran 1 `.card p { max-width: 75ch }`; **putaran 3 (DESIGN.md "maks 70 karakter")**: `max-width: 34em` = 70 karakter nyata (rata-rata 0,48 em/karakter pada Plus Jakarta Sans 16 px, terukur Playwright). `70ch` tidak dipakai: glyph "0" font ini 0,75 em sehingga 70ch = 840 px ≈ 109 karakter.
- **Sesudah:** putaran 1: 75 ch; putaran 3: 544 px ≈ 71 karakter nyata (a11y 16 mengukur rata-rata karakter pada font isi, bukan `ch`); generator tidak berubah.
- [x] Before  [x] Diperbaiki  [x] After (desktop)  [x] Suite hijau (16)

### T-17 · LOW · Header mobile 236,5 px (29,1 %) ✅
- **Kritik:** "Header mobile 236,5px atau 29,1% dari viewport 812px."
- **Status:** terverifikasi persis (236,5 px → 236 px setelah tipografi DESIGN.md); belum diubah karena cara memadatkan header adalah keputusan desain (prioritas 7) dan **DESIGN.md tidak membahas kepadatan header** (tetap ⏳). Keputusan tipografi shell yang diambil: h1 topbar = 16 px/700 (skala body; h1 40 px tidak dipakai di shell aplikasi), kode project 13 px. Opsi untuk dipilih pemilik: (a) nama project + kode dalam satu baris; (b) banner Data contoh satu baris; (c) tab 5 kolom satu baris dengan label pendek; (d) tab horizontal scroll. Dampak ke T-18 (nama 2 baris) perlu diperhitungkan.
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
| BARU-04 | Di Android, **Impor produk → Pilih file CSV** membuka pemilih foto (hanya gambar) sehingga CSV tidak bisa dipilih: `onShowFileChooser` di `MainActivity.kt` selalu `launch("image/*")`, mengabaikan atribut `accept`. Ada sejak v1.0.0; tidak tertangkap Playwright karena Chromium menghormati `accept`. Dilaporkan pemilik 2 Des 2026. | ✅ | `acceptMimeTypes()` menerjemahkan `accept` → MIME SAF; hanya gambar → pemilih foto, selain itu `OpenDocument` dengan filter (`text/csv`, `text/plain`). Dikompilasi & diverifikasi di APK v1.0.2; **belum diuji di perangkat Android nyata**. |

---

### 3b. Penerapan `DESIGN.md` (DES) — putaran 3, semua diuji Playwright

Semua butir berasal dari aturan `docs/DESIGN.md`; angka bukti ada di `audit/anti-slop/audit-002-design-2026-12-02.md`. Suite: `tests/ui/ui.test.cjs` bagian D (28 pemeriksaan), `audit/scripts/design-contrast.cjs app`, `audit/scripts/fonts-verify.cjs`, `baseline.cjs` (`DESIGN_TOKENS_STATIC`, `CONTRAST_EXTRA`).

| Kode | Aturan DESIGN.md | Perubahan | Bukti |
|---|---|---|---|
| DES-01 | Token lewat CSS variable; tidak ada hex di komponen; jangan menambah warna/radius baru | `:root` = 13 warna, 2 font, 5 ukuran, 3 radius, 2 elevasi + turunan alpha (`--night-*`, `--scrim`, `--ink-rgb`); `styles.css` ditulis ulang; aset native diselaraskan (`res/values/colors.xml` → canvas/surface/accent, ikon launcher: latar accent, titik amber dihapus = satu aksen, `MainActivity.kt` halaman galat) — baru terlihat setelah build APK berikutnya | hex/rgb di luar `:root`: 55/6 → **0/0**; `design-contrast app`: 13/13 token = DESIGN.md |
| DES-02 | Kontras teks ≥ 4,5:1, batas ≥ 3:1; verifikasi Playwright | Batas input `ink-muted` (6,1:1) bukan `line` (1,3:1); ring `accent`; sidebar tanpa accent (2,3:1) → item aktif = kartu `surface` | **27/27** pasangan wajib lulus (design & app); `CONTRAST_EXTRA` 24 pasangan |
| DES-03 | Font `ui` Plus Jakarta Sans, `prompt` JetBrains Mono; bobot 400/500/700 | Dibundel `www/fonts/*.woff2` (variabel: PJS wght 200–800 27.348 B, JBM wght 400–800 31.432 B; lisensi OFL di `fonts/`), `@font-face` + `unicode-range` latin, `font-display: swap`, fallback system-ui/ui-monospace | `fonts-verify`: kedua font `loaded`, `fonts.check` 400/500/700 ✓, glyph dari bundel, sumbu variabel bekerja (PJS 706→717→731 px; JBM tinta 1,27→1,48→1,68 jt), tanpa overflow 375/768/1440; D4 |
| DES-04 | `night` hanya satu blok kontras per halaman | Sidebar = satu-satunya blok `night`; blok prompt di `canvas`; toast = kartu `surface` terangkat | D8 (elemen berlatar `#0E1A1C` = 1: `#sidebar`), D2d, D8b |
| DES-05 | Primary/Secondary/Ghost/Destructive; tinggi 44 px; state hover/focus/active/disabled; ring 2 px accent + offset 2 px | Kelas `.btn` ditulis ulang; `.btn.big` 48 px (tile utama); `:focus-visible` global 2 px/2 px, sidebar `on-night` | a11y 03 (0 target < 44 px), 09a–d, 10 (state), 12b |
| DES-06 | Maksimal SATU primary per layar | Sidebar "Project baru" → secondary; Riwayat "Buka" → secondary; Backup: hanya "Ekspor project ini"; modal CSV: "Pratinjau" secondary; **Generator**: sebelum ada hasil primary = "Buat prompt", setelah ada hasil primary = "Salin prompt" (Buat prompt turun ke secondary) | D1 (6 rute ≤ 1), D2a–b, `DESIGN_TOKENS_STATIC.primaryButtonsInIndexHtml` 0 |
| DES-07 | Pil penuh hanya untuk status/tag, bukan tombol aksi; radius kontrol 10, kartu 16 | Chip aksi ("Tidak berlaku", "Belum diketahui", "Hapus foto", variabel `{{…}}`) → `.btn.small` (radius 10, mono untuk variabel); `.pill`/`.tag` tetap pil untuk status/tag | D3/D3b: 0 tombol beradius pil, 0 `.chip` |
| DES-08 | Tanpa emoji; ikon bukan sparkle | Logo ▶ → SVG play (on-night di night); ☰ menu, ✕ tutup modal, 🗑 hapus input, 🔒/🔓 status character, 📷 foto, ✓/✗ tile, ✓ CSV → SVG stroke `aria-hidden`; toast diberi ikon status + teks | 0 emoji di app.js/index.html/core.js; D5/D5b |
| DES-09 | Label di atas input; error di bawah input dengan teks cara memperbaiki | `setFieldError()`: `<small class="field-error">` di bawah input + `aria-invalid` + `aria-describedby` + fokus; menggantikan toast untuk nama produk/link/nama template/nama & kode project/CSV kosong; input template wajib: error tampil saat `.missing` | D10/D10b; A9 |
| DES-10 | Tile aksi: ikon, label, satu baris status; ≤ 1 tile utama; kartu hasil judul dulu, blok prompt di canvas, "Salin prompt" di pojok | Checklist generator → tile status (`.checklist` grid 2 kolom ≥ 640 px: ikon ✓/✗, label, status, "Buka"); tile utama = kartu form + tombol primary besar; kartu hasil: `card-head` (judul + "Salin prompt"), meta pill, `pre.prompt` monospace di `canvas` | D2c, D2d, D7a–c |
| DES-11 | Mobile-first; konten maks 1120 px; baris maks 70 karakter; teks isi ≥ 14 px; skala 13/16/20/28/40; line-height 1,5/1,2 | `.page` 1120 px; `.card p` 34em; `.small`/`.hint`/`.tbl`/`.prompt` 14 px; caption 13 px (`.side-label`, `.proj-meta`, `.pill`, `.tag`, `.opt`); h2 kartu 20 → 28 px ≥ 640; h1 topbar 16/700 | D6b (1120 px, < 70 karakter, h1 16/700), D6c (0 teks < 13 px), a11y 16, OVERFLOW_X ×6 rute |
| DES-12 | Sentence case; label kata kerja spesifik; gerak 150–200 ms; empty state satu kalimat + satu tombol; status selalu dengan ikon/teks | "Buat Prompt"→"Buat prompt", "Copy Prompt"→"Salin prompt", "Salin Isi Saja"→"Salin isi saja", "+ Tambah Produk"→"Tambah produk", "+ Template"→"Tambah template", "Export/Import"→"Ekspor/Impor", "Buka Kunci"→"Buka kunci", "Simpan dan Kunci"→"Simpan dan kunci", "GAGAL MENYIMPAN"→"Gagal menyimpan"; sidebar .2 s, tombol .15 s, toast .2 s; Riwayat kosong = 1 kalimat + tombol "Buat prompt" (Produk/Template: tombol pengisi = aksi primary di kepala kartu, hindari dua tombol berlabel sama); status/pill/banner diberi ikon | A4–A14 (alur lama tetap hijau), D9, `DESIGN_TOKENS_STATIC.sidebarTransition` .2s |

**Deviasi/keputusan yang perlu diketahui pemilik** (semua mudah dibalik): (1) nilai token = usulan DESIGN.md, bukan ekstraksi ElevateOS (situs asli gelap + bronze + glow); (2) primary Generator berpindah ke "Salin prompt" setelah ada hasil; (3) `34em`, bukan `70ch`, untuk "70 karakter"; (4) empty state Produk/Template tidak mengulang tombol; (5) "Project baru" di mobile hanya ada di drawer (aksi navigasi, bukan aksi utama layar) — bila dianggap melanggar "jangan sembunyikan aksi utama di balik menu", bisa dipindah ke topbar dengan biaya ruang nama project.

---

### 3c. Ikon launcher & teks perintah → ikon Lucide (ICON) — 2 Des 2026, `audit/anti-slop/audit-003-icons-2026-12-02.md`; ICON-06 3 Des 2026, `audit/icons/logo-2026-12-03/`

| Kode | Butir | Status | Keterangan |
|---|---|---|---|
| ICON-01 | Ikon launcher & merek ditelusuri ulang dari "Simple Prompt icon" Vecteezy 47428370 (Rikas Dzihab; lisensi Free, atribusi wajib → README §8c): balon bicara + `>_`, garis putih 5/108 di latar accent. | ✅ repo | `ic_launcher_foreground/monochrome.xml`, `.logo` sidebar (segitiga play → balon), CSS `.logo svg` stroke; build lolos; pratinjau `audit/icons/preview-2026-12-02.png`. APK v1.0.3 dibangun (ikon + Lucide); **belum dilihat di launcher nyata**. |
| ICON-02 | 13 tombol ikon-saja (Atur→`settings`, Ubah→`pencil`, Hapus→`trash-2`, Duplikat→`copy`, riwayat Buka/Salin/Hapus, Hapus foto) + `aria-label`/`title` 44×44. | ✅ v1.0.3 | Disetujui pemilik 2 Des 2026; `.btn.icon-only` 44×44, nama aksesibel = kata kerja lama (+ nama item); a11y 58/58 & UI 118/118 lolos; screenshot `audit/screenshots/icons-v1.0.3/`. |
| ICON-03 | 31 tombol ikon+teks (Buat prompt, Salin prompt, Tambah produk, Impor CSV, Ekspor/Impor, Simpan…). | ✅ v1.0.3 | Disetujui; "+ Produk" → "Tambah produk"; Batal/Lanjutkan/Tutup tetap teks. |
| ICON-04 | Navigasi sidebar ikon+teks (`text-cursor-input`, `user`, `package`, `layout-template`, `history`, `database-backup`). | ✅ v1.0.3 | Disetujui; tab <640 px menyembunyikan ikon (teks saja). |
| ICON-05 | Ikon buatan sendiri (close/trash/copy/lock/unlock/camera/info/check/cross) → Lucide + `assets/www/licenses/lucide.txt` (ISC). | ✅ v1.0.3 | 30 kunci ikon Lucide di `ICONS`; lisensi ISC dibundel di APK. |
| ICON-06 | **Ganti ikon & logo dengan file pemilik** `VidPrompt_logo_icon.eps` (Illustrator 22, 2024): "jangan ada perubahan bentuk; sesuaikan warna & ukuran proporsional saja". Aturan pemilik: dipakai untuk aplikasi (rileas publik diputuskan pemilik 3 Des 2026). | ✅ v1.1.1 | Konversi vektor (Ghostscript→PDF→SVG), 3 path; hanya skala seragam + translasi; **IoU 99,57 %** vs EPS; putih di atas aksen `#0F5C5A`, zona aman Ø66 dp (52,3×47,0 dp); monochrome + sidebar (`fill: currentColor`) + favicon; atribusi Vecteezy dihapus dari README. Suite core 28 · UI 146 · a11y 60 · kontras 27; APK v1.1.1 diverifikasi. **Belum dilihat di launcher nyata.** |

### 3d. Arsitektur: bank universal produk · character · template (ARCH) — 2 Des 2026, `audit/architecture/audit-004-bank-universal-2026-12-02.md`

| Kode | Butir | Status | Keterangan |
|---|---|---|---|
| ARCH-01 | Temuan pemilik: produk, character, template disimpan **per project** (`createProject`, `duplicateProject`) sehingga harus dibuat ulang untuk tiap project. Analisis: **benar**; preseden DaVinci Power Bins, Premiere Productions/MOGRT, Canva Brand Kit, pola master-data. | ✅ dianalisis | audit-004 §1–3. |
| ARCH-02 | Skema data v2: `library { products, characters, templates }` global; project hanya merujuk (`characterId`, `activeProductId`, `activeTemplateId`); riwayat tetap snapshot. | ✅ | `core.js` v2; `tests/core.test.js` 28/28 (keputusan pemilik 2026-12-02: ketiganya bank, project melihat seluruh bank, hapus-ditolak, satu produk aktif per project). |
| ARCH-03 | Migrasi otomatis v1→v2 saat aplikasi dibuka (dedupe, simpan salinan data lama, ringkasan sekali); impor backup v1 tetap didukung; "Ekspor project ini" mandiri. | ✅ | `isLegacyData`/`migrateData`; salinan `vidprompt.data.v1.pre-v2-*` (localStorage) & `savePreV2` (bridge native); duplikat hampir sama → disimpan keduanya + `possibleDuplicate`; UI A17–A18 + asap 44/44. |
| ARCH-04 | Navigasi: halaman **Bank** global (Produk · Character · Template) di sidebar (keputusan B); tab project: Generator · Riwayat (Pengaturan lewat ikon ⚙); dropdown Generator `[data-gen-character|product|template]`; hapus entitas yang dirujuk → dialog penolakan. | ✅ | `index.html`/`styles.css`/`app.js` v1.1.0; UI 146/146; a11y 60/60 (`aria-current` Bank, `aria-pressed` sub-tab); kontras 27/27; DESIGN.md tidak berubah. |
| ARCH-05 | Rilis **v1.1.0** (skema berubah; tetap dipasang di atas v1.0.x). | ✅ | versionCode 5 / 1.1.0; APK diverifikasi `apksigner` (sertifikat sama) + `aapt2`; `docs/RELEASE-NOTES-v1.1.0.md`; rilis GitHub v1.1.0. |

### 3e. Redesign Tuckii (RD) – 3 Des 2026, mengikuti keputusan pemilik

Sumber: analisis terukur landing page Tuckii dan audit aplikasi (`analisis/LAPORAN-ANALISIS.md` milik pemilik, di luar repo), `DESIGN.md` v2 (Drive, id `1kkvOl0Tg-Lq5Vy7DvT5g4LZEzIHKgs0a`; salinan: `docs/DESIGN.md`). Keputusan pemilik 3 Des 2026: palet, font, radius, dan perilaku tombol **mengikuti Tuckii** supaya senada; maskot, stiker, foto, ilustrasi, teks, dan logo Tuckii tetap tidak disalin. Semua butir dikerjakan di branch `redesign-tuckii` (belum di-push).

- ✅ **RD-01** Analisis terukur Tuckii (token, komponen, perilaku tombol, a11y, bobot halaman) dan audit aplikasi (teks per layar, pola AI, kontrol native, axe).
- ✅ **RD-02** `DESIGN.md` v2: palet, font, radius, bayangan, hierarki tegas, aturan teks ikut Tuckii. Terapkan ke `docs/DESIGN.md`.
- ✅ **RD-03** Warna pelangi kategori (lencana nomor 01-04 Tuckii: `#ff5c8a`, `#00c9a7`, `#f5c518`, `#b07fff`, plus `#4a90e2`/`#ff7a1a` dan 5 pastel) dikonfirmasi pemilik dan masuk token `--kat-1…6` + `--pastel-*`.
- ✅ **RD-04** Migrasi font: bundel Sora (400-800) + Caveat (400-700) dengan lisensi OFL, lepas Plus Jakarta Sans, JetBrains Mono tetap khusus blok prompt. Bobot font bundel: 136 KB (Sora 25 KB, Caveat 75 KB, JBM 31 KB).
- ✅ **RD-05** Token `:root` v2: kertas `#FFFBF1`, tinta `#161714`, kuning `#FFD166`, stempel `#C8203F`, sukses + `sukses-teks`, peringatan, garis `#D3CEC1`, blok gelap, skala radius Tuckii (10/12/14/16/20-22/999), bayangan keras `--shadow-press/lift/hover`.
- ✅ **RD-06** Bahasa tombol Tuckii: border 2px tinta + bayangan keras 3px; hover naik 2px + bayangan 6px; active turun 2px + bayangan hilang; transisi 150ms (hover-only, hormati reduced motion); focus ring 3px. Varian: primary kuning, secondary putih, solid kuat tinta + bayangan kuning, ghost bergaris bawah, destructive stempel. `icon-btn` dan `link` ikut bahasa yang sama.
- ✅ **RD-07** Lencana nomor langkah Generator (`.num-badge` bundar bertepi tinta, warna bergilir kat-1…5, angka font Caveat, pola `.question-number` Tuckii).
- ✅ **RD-08** Highlighter `.marker` (inset shadow kuning), dipakai satu frasa di empty state hasil.
- 🔄 **RD-09** Gelembung pastel `.bubble` (util siap, 5 varian). Belum dipakai di layar; menunggu konten catatan yang cocok (maks satu per layar).
- ✅ **RD-10** Dropdown buatan (listbox) menggantikan 3 `<select>` Generator dan `<select>` target impor: tombol pemicu + daftar opsi dengan keyboard lengkap (panah, Enter, Escape, Home/End, ketik untuk mencari), nilai di input tersembunyi sehingga alur `change` lama tetap berjalan.
- ✅ **RD-11** Checkbox dan radio custom (`appearance: none`, kotak/bulat bertepi tinta), picker file tetap pola label tombol. Kontrol browser bawaan di antarmuka: 0.
- ✅ **RD-12** Potongan teks sesuai anggaran DESIGN.md v2: Generator 206 → 106 kata, Bank 214 → 110, Backup 228 → 116. Tidak ada paragraf lebih dari 2 kalimat, tidak ada baris titik tengah, tidak ada label "(dari ...)".
- ✅ **RD-13** Verifikasi putaran ini: `design-contrast.cjs app` 33/33 pasangan lulus (bukti `audit/raw/design-contrast-app-2026-12-03.json`), axe-core 0 pelanggaran (Generator dan Backup), suite inti 28/28, UI 146/146, a11y 60/60, 0 error JS, 0 kontrol native. Screenshot sesudah 390px di folder `analisis/screenshots/vidprompt-sesudah/` (milik pemilik, di luar repo).
- ⏳ **RD-14** Mode gelap: token gelap Tuckii sudah ada di `:root` (`--gelap`, `--di-atas-gelap`, dst.). Keputusan pemilik 3 Des 2026: dikerjakan putaran berikutnya, setelah v1.2.0 masuk main. Putusan lanjutan (3 Des 2026 malam): **nanti dulu**, ditunda sampai diminta lagi.
- ✅ **RD-15** Keputusan pemilik 3 Des 2026: JetBrains Mono **dipertahankan** khusus blok prompt. Subset file Caveat tidak jadi: file resmi dipertahankan karena subsetting melanggar nama terdaftar lisensi OFL.
- 📝 **RD-16** Uji di perangkat Android nyata (WebView) untuk dropdown buatan, checkbox custom, dan metrik teks Sora. Belum tersedia perangkatnya di putaran ini.
- ✅ **RD-17** Sidebar dirombak ke bahasa baru (putaran 7, umpan balik pemilik "sidebar masih pake yang lama"): panel terang `putih` bertepi tinta 2px, logo kuning bertepi keras, item aktif = kartu bertepi tinta + bayangan tekan, status simpan pakai titik sukses. Blok gelap dihapus dari tema terang.
- ✅ **RD-19** Perbaikan: gulir latar ikut berjalan saat modal/drawer terbuka. Akar masalah: `overflow-x:hidden` di `<html>` membuat kunci `overflow:hidden` di body tidak mengunci viewport. Perbaikan: kunci ganda (`html` + `body` dengan `position:fixed` dan posisi gulir disimpan-dipulihkan), diuji Playwright untuk modal dan drawer.
- ✅ **RD-20** Perbaikan: nomor lencana langkah terlalu ke kanan dan kecil. Diperbesar (lingkaran 42px, angka 28px font Caveat) dan dikompensasi bearing tulisan tangan agar optis center.
- ✅ **RD-28** Perbaikan lanjutan keyboard/modal (laporan pemilik): lapisan modal kini mengikat langsung ke `visualViewport` (tinggi keyboard real terbaca apa pun perilaku browser), modal mengambang dengan ruang nafas 12px + safe-area di bawah (radius seragam 16px), ketuk di luar kotak input menutup keyboard, input yang difokus tetap terlihat.
- ✅ **RD-29** Kilat biru tap browser dihapus (`-webkit-tap-highlight-color: transparent`); umpan balik sentuh tetap lewat animasi tekan.
- ✅ **RD-39** Asisten AI (opsional) untuk penyusunan prompt (permintaan pemilik 4 Des 2026: "ada kecerdasan saat buat prompt, bukan hanya deterministik"). Tombol "Susun dengan AI" di tiap langkah mengirim prompt hasil `buildPrompt` ke Gemini atau OpenAI untuk dirapikan; aturan sistem melarang menambah/mengubah fakta dan mewajibkan bagian wajib tetap ada. Rute kunci API milik pengguna (BYOK): kunci disimpan di SharedPreferences pribadi Android (localStorage di pratinjau web), TIDAK ikut backup. Model bawaan `gemini-3.8-flash` / `gpt-5.6-luna`, bisa diganti di Setelan (nama model sering pensiun, jangan hard-code). Jaringan lewat sisi Android (WebView tetap terkunci aset). Tanpa kunci/offline, tombol menjelaskan singkat dan "Buat prompt" tetap jalan. Keterangan privasi (manifest + Backup) diperbarui: internet untuk pembaruan dan Asisten AI bila diaktifkan.
- ✅ **RD-38** Multi karakter per project (temuan pemilik: "project tidak bisa pasang lebih dari 1 karakter; 1 produk bisa butuh 2 atau lebih karakter; produk boleh 1 saja"). Model project `characterId` tunggal → `characterIds[]` (migrasi otomatis, field lama tetap ditulis demi backup lama). Pemilihan character di "Bahan project" berupa daftar centang; semua character terpilih wajib terkunci & lengkap. Prompt memuat tiap Character Bible sebagai blok terpisah bernomor (`### CHARACTER n – nama`) bila lebih dari satu. Produk tetap satu per project. Data contoh kini memuat dua karakter. Uji inti baru C1b/C2b/B6; UI 151/151, a11y 60/60, core 31/31.
- ✅ **RD-37** Alur langkah per project (permintaan pemilik 4 Des 2026: template membingungkan; goal: 1 project = 3 step — ide cerita produk & karakter, storyboard, prompt video — tiap goal ber-template sendiri, hasil untuk ditempel ke ChatGPT/AI eksternal). Project kini punya `steps[]` (nama, templateId, input sendiri, `isi` = hasil AI eksternal opsional yang otomatis jadi bahan langkah berikutnya). Alur bawaan 3 langkah (template baru F "Ide Cerita Produk & Character" + A + E); langkah bisa ditambah/diubah nama/diurut/dihapus. Layar Generator jadi pipeline: "Bahan project" (multi karakter + produk) di atas, lalu kartu langkah bernomor (lencana warna bergilir), tanpa paragraf penjelas template. Instruksi template bawaan disesuaikan: bahan storyboard/ide datang dari langkah sebelumnya (input wajib "storyboard" dihapus). Migrasi data lama: draf pindah ke input langkah yang templatenya sama; template bawaan yang belum pernah diedit disegarkan ke definisi baru. Backup membawa steps + characterIds. Riwayat mencatat nama langkah.
- ✅ **RD-36** Fitur pembaruan dalam aplikasi (permintaan pemilik: "download update tidak perlu keluar dari aplikasi"). Tombol "Cek pembaruan" di halaman Backup memeriksa rilis terbaru GitHub lewat sisi Android (WebView tetap terkunci ke aset aplikasi), mengunduh APK ke cache, lalu membuka pemasang sistem; termasuk tombol "Buka setelan izin" bila izin pemasangan belum diberikan. Izin INTERNET + REQUEST_INSTALL_PACKAGES ditambahkan dengan komitmen privasi di manifest: hanya untuk pembaruan, tanpa data pengguna. Keterangan "berjalan offline" disesuaikan.
- ✅ **RD-35** Permintaan pemilik: ikon sampah/hapus harus merah, bukan kuning. Isian kuning kedua ikon trash (`trash`, `trash-2`) diganti merah stempel `#C8203F`; ikon lain tidak disentuh. Verifikasi: fill ikon hapus = krem/tinta/merah; UI 149/149, a11y 60/60, core 28/28.
- ✅ **RD-34** Koreksi pemilik (3 Des 2026): yang diminta hanya mengubah warna ikon logo. Ikon antarmuka (duplikat, hapus, salin, dan lainnya) dikembalikan persis ke warna paket v1.2.2 (pink, biru, kuning, krem, hijau); logo dan favicon tetap memakai warna token (putih/kuning/tinta) sesuai permintaan awal. Terverifikasi: icons.js identik dengan v1.2.2, logo di index.html hanya warna token.
- ✅ **RD-33** Perintah pemilik (3 Des 2026): warna ikon tunduk pada token. Latar hijau ikon logo (limau) menjadi `putih`; objek pink (karakter logo dan aksen ikon) menjadi `kuning`; seluruh warna mentah paket ikon dipetakan ke token (kuning paket -> `kuning`, hitam -> `tinta`, krem -> `kertas`, hijau -> `putih`, biru -> biru `kat-5`). Terverifikasi: 0 warna di luar token di icons.js, index.html, ic_launcher_foreground.xml, colors.xml.
- ✅ **RD-32** Laporan pemilik: sub-tab Bank (Produk/Character/Template) mepet atas-bawah. Penyebab: aturan lama `padding: 0` sisa saat sub-tab berada di dalam kartu. Dilepas sehingga mewarisi padding baris tab yang sama dengan Generator/Riwayat (8px 10px 6px, terverifikasi identik).
- ✅ **RD-31** Ketukan di dalam modal tidak lagi menutup modal (hanya menutup keyboard); modal tertutup oleh ketukan di luar area modal atau tombol X. Akar: keyboard menutup = layout bergeser sehingga ketukan jatuh ke scrim; kini asal ketukan dicatat dan scrim mengabaikan ketukan yang bermula di dalam modal.
- ✅ **RD-30** Halaman awal (model final, klarifikasi pemilik 3 Des 2026): aplikasi selalu dimulai dari halaman awal "+Project baru" setiap kali dibuka dari keadaan tertutup (cold start). Pindah aplikasi lalu kembali tidak mengganggu layar (tidak ada pemuatan ulang). Project yang ada, termasuk project contoh, tetap tampil di sidebar dan dibuka dari sana (tombol "Tambah data contoh" di halaman awal dihapus, sesuai koreksi pemilik). Verifikasi: UI 149/149, a11y 60/60, core 28/28.
- ✅ **RD-27** Laporan pemilik: modal tertutup keyboard saat form dibuka di HP. Akar masalah: keyboard layar sentuh mengambang di atas halaman sementara lapisan modal menempel di dasar bingkai halaman. Perbaikan dua lapis: meta viewport `interactive-widget=resizes-content` (Chrome mengecilkan halaman saat keyboard muncul) + pelacak `visualViewport` yang memasang `--keyboard-inset` dan mengangkat lapisan modal, toast, serta auto-scroll input yang sedang diedit. Uji simulasi keyboard 320px: dasar modal naik tepat ke batas atas keyboard. Verifikasi: UI 147/147, a11y 60/60, core 28/28.
- ✅ **RD-26** Restrukturisasi navigasi (disetujui pemilik 3 Des 2026 malam): shell kontekstual. Layar project (Generator/Riwayat): judul = nama project + kode, tab Generator/Riwayat, tombol dot 3 (ikon `more-horizontal`) pengganti gerigi untuk pengaturan project, banner data contoh. Layar global (Bank/Backup): judul = nama layar, sub-tab Bank (Produk/Character/Template) pindah ke baris tab atas, tanpa tab di Backup, tombol kembali 44px (`arrow-left`) ke layar project terakhir, dot 3 dan banner disembunyikan. H1 menjadi judul layar (test 08a/18a-c disesuaikan). Verifikasi: UI 147/147, a11y 60/60, core 28/28; bukti `analisis/screenshots/vidprompt-navigasi/`. Restrukturisasi navigasi (usulan pemilik 3 Des 2026 malam): tab Generator/Riwayat hanya di layar project; layar Bank/Backup memakai judul layar ("Bank", "Backup & Pengaturan"); sub-tab Bank (Produk/Character/Template) pindah ke baris tab atas. Analisis lengkap dikirim ke pemilik; menunggu persetujuan sebelum implementasi.
- ✅ **RD-24** Umpan balik pemilik (3 Des 2026): (a) kotak status "BAHAN lengkap" dan "Belum ada produk" yang keluar tema dirombak jadi gaya stiker brutal (border 2px tinta, bayangan keras, latar pastel chip hijau/kuning/pink); (b) underline teks klik-able ("Buka", "Kelola ... Bank") diganti kuning 3px seperti garis stabilo; (c) tab Generator/Riwayat/Bank disamakan dengan tombol lain (border + bayangan keras + perilaku tekan). Untuk tab aktif usulan pemilik "stroke kuning" dikonversi jadi kuning mengisi dengan stroke tetap hitam: stroke kuning di atas kertas hanya 1,4:1 (di bawah ambang 3:1 non-teks) dan kuning mengisi mengikuti bahasa tombol Unduh Tuckii (12,4:1).
- ✅ **RD-23** Umpan balik pemilik: ikon ceklis memakai neo-brutalism juga. Centang teks di dropdown buatan diganti ikon check paket; centang checkbox custom memakai ikon brutal yang sama (latar kuning saat tercentang).
- ✅ **RD-22** Umpan balik pemilik (3 Des 2026): tab Generator/Riwayat dan sub-tab Bank diseragamkan memakai stroke hitam 2px (tanpa bayangan, sesuai permintaan "stroke hitam saja"); tombol hapus project menjadi ikon saja di kiri bawah modal (nama aksesibel `aria-label` dan dialog konfirmasi tetap ada).
- ✅ **RD-21** Semua ikon Lucide diganti dengan paket **with-icons-brutal** (MIT, 1000 ikon, zip 2 MB milik pemilik; jalur EPS 250 MB tidak diperlukan lagi). 35 ikon dipilih (lihat `analisis/INVENTARIS-IKON.md`), dibuat `icons.js` baru, 8 SVG inline di `index.html` ikut diganti, 4 entri mati dibuang. Substitusi nama: `x` menjadi `x-circle`, `info` menjadi `info-circle`, `lock-open` memakai `unlock` (varian gembok jadi 2 ikon). Lisensi MIT disertakan di `www/licenses/with-icons-brutal.txt`, jejak kredit Lucide dibersihkan. Verifikasi: core 28/28, UI 147/147, a11y 60/60, screenshot `analisis/screenshots/vidprompt-ikon-brutal/`.
- ✅ **ICON-07** Logo baru pemilik (`logo_icon_vidprompt_baru.eps`, CorelDRAW X7) dijadikan ikon launcher (3 Des 2026): konversi vektor serupa ICON-06 (IoU **99,64%**), latar limau `#B8FB00` sebagai `ic_launcher_background`, karakter warna asli sebagai foreground zona aman, plus `ic_launcher_monochrome`. Logo sidebar dan favicon web ikut memakai karakter baru. Bukti: `audit/icons/logo-baru-2026-12-03/`.
- ✅ **RD-18** Chip status dan indikator mengikuti label referensi pemilik (gambar kartu panduan Tuckii): kapital 11px/800/0,06em, border 2px tinta, radius 6px, latar `chip-hijau`/`chip-kuning`/`chip-pink` (nilai `.guide-label` Tuckii). Aturan D6c test disesuaikan: teks isi tetap >= 13 px, label chip dijaga >= 11 px (aturan label DESIGN.md v2).

Perubahan yang menyentuh test: asersi yang memegang token/font lama (D2d, D4, D4b, D6, D8, A14a, A14a2, A17e) diperbarui ke nilai v2; interaksi `selectOption` diganti klik dropdown buatan. Inti verifikasi tetap sama, hanya nilai acuannya yang mengikuti keputusan desain baru.


### 3f. Audit saran-vidprompt (S) — 4 Des 2026 · sumber: file "saran-vidprompt.md" di Drive pemilik

Kritik atas hasil kerja AI pengerja (dibaca dari kode v1.2.6 oleh penulis saran). Aturan main: satu saran per giliran, rencana + diff dulu, persetujuan pemilik sebelum lanjut, tes setelah tiap perubahan, tanpa klaim "diuji di Android" bila belum dijalankan di perangkat. **✅ = selesai, ⏳ = menunggu persetujuan pemilik / belum dikerjakan.**

Catatan kejujuran sumber: pengamatan penulis saran berbasis baca kode + tes inti + simulasi jsdom; belum ada render browser sungguhan, uji HP/emulator, maupun suite Playwright dari sisi penulis saran.

- ✅ **S-1** (= T-1) Dokumen tidak cocok dengan manifest — README & TEST-REPORT masih mengklaim "tanpa izin INTERNET" dan "Gemini belum diimplementasikan". Kritik: dokumentasi tidak disinkronkan saat fitur pembaruan & Asisten AI masuk. **Selesai 4 Des 2026** (plus perapian bocoran operasional di dokumen publik: ID Drive dihapus, bagian deploy key/push dihapus).
- ✅ **S-2** (= T-2) Pembaruan APK tanpa verifikasi integritas — `unduhDanPasang` menerima URL apa pun dari JS dan memasang tanpa cek host/ukuran/SHA256. Kritik: kode pembaruan ceroboh; jembatan yang bisa dipanggil JS bisa mengarahkan unduhan ke APK lain (Android hanya menolak bila tanda tangan beda). Perbaikan: URL disimpan di sisi native, hanya https ke host GitHub resmi, cocokkan ukuran + SHA256 dengan aset SHA256SUMS.txt pada rilis, hapus file bila gagal. **Selesai 4 Des 2026:** hasil cek disimpan di sisi native (URL JS diabaikan), host diperiksa (https github.com / objects.githubusercontent.com), ukuran + SHA-256 dicocokkan dengan aset SHA256SUMS.txt rilis, berkas dihapus bila verifikasi gagal; tes kontrak baru E1a–E1c.
- ✅ **S-3** (= T-3) Kunci API Asisten AI — disimpan sebagai teks biasa, `kunciAi()` mengembalikan kunci utuh ke JS, kunci Gemini dikirim lewat query string URL, nama model default belum diverifikasi. Kritik: kelola kredensial ceroboh di kode yang saya buat. Perbaikan: enkripsi Android Keystore (tanpa dependensi besar), JS hanya menerima provider/model/status terisi (mis. 4 karakter terakhir), kunci via header (cek dokumentasi resmi), model default divalidasi atau beri pesan jelas. **Selesai 4 Des 2026:** kunci dienkripsi Android Keystore (AES-GCM), JS hanya menerima status (akhiran 4 karakter), Gemini memakai header x-goog-api-key (terverifikasi di dokumentasi resmi), pesan jelas bila nama model ditolak; kunci tidak lagi pernah dikirim dari JS. Catatan: siapkan alur "isi ulang kunci" bila data aplikasi dibersihkan.
- ✅ **S-4** (= T-4) Tanpa Content-Security-Policy — index.html belum punya CSP (yang sudah baik: `esc()` konsisten, akses file/konten dimatikan, aset lewat WebViewAssetLoader). Perbaikan: meta CSP sumber lokal saja + uji semua layar (font, ikon, gaya). **Selesai 4 Des 2026:** meta CSP di index.html (default-src none; script/style/font/gambar dari aset; img data:; connect-src none), seluruh layar diuji ulang (font, ikon, gaya utuh; tanpa error konsol); tes baru H1–H3 membuktikan request keluar diblokir. Catatan: fallback pratinjau web (cek pembaruan & Asisten AI via fetch) ikut diblokir CSP — hanya berjalan di aplikasi Android lewat sisi native.
- ✅ **S-5** (= T-5) Repo gemuk — dist/ berisi 13 APK (±24 MB) dan audit/ ±10 MB padahal updater sudah memakai GitHub Releases. Perbaikan: hentikan pelacakan dist/*.apk, tambah ke .gitignore, simpan SHA256SUMS.txt; penghapusan dari riwayat git hanya dengan izin pemilik. **Selesai 4 Des 2026:** dist/*.apk dilepas dari pelacakan (13 APK tetap ada di disk lokal & seluruhnya sudah ada di GitHub Releases), SHA256SUMS.txt tetap di repo, .gitignore diperbarui, SHA256SUMS.txt diunggah ke rilis v1.2.6 (melengkapi verifikasi S-2). Riwayat lama TIDAK diubah — **keputusan pemilik (4 Des 2026): riwayat dipertahankan apa adanya** (menulis ulang riwayat membuat riwayat tidak asli); biaya ukuran riwayat diterima.
- ✅ **S-6** (= T-6) Tombol Back sistem — Back hanya menutup modal/drawer; dari Bank/Backup/Riwayat langsung keluar aplikasi. Perbaikan: modal → drawer → layar global kembali ke layar project terakhir → Riwayat kembali ke Generator → keluar dari Generator. Perlu tes UI baru. **Selesai 4 Des 2026:** flag Back aktif juga di Bank/Backup/Riwayat; handleBack mengikuti urutan persis seperti diminta (dari Generator/Mulai, Back diteruskan ke Android untuk keluar); tes UI baru G1a–G2.
- ✅ **S-7** (= T-7) Layar awal (keputusan desain pemilik) — A buka project terakhir, B daftar project di layar awal, C tetap seperti sekarang. Dokumen saran condong B (sejalan S-8). **Keputusan pemilik (4 Des 2026): opsi C — tetap seperti sekarang** (layar awal '+ Project baru'; membuka project lama lewat sidebar). Tidak ada perubahan kode.
- ✅ **S-8** Struktur navigasi entitas setara (bagian 2 dokumen) — Bank/Backup terasa dinavigasi dari project aktif ("Dipakai project ini"). Usul: tab utama Project | Character | Produk | Template + ikon Pengaturan (backup semua, Asisten AI, pembaruan, izin), relasi antar-entitas sebagai chip ("N project"), pemasangan entitas ke project hanya di dalam project, Backup dipecah (per-project di menu project, semua di Pengaturan), layar awal = daftar project. Model data tidak berubah; yang berubah shell navigasi + teks + selektor tes. **Selesai 4 Des 2026 (versi yang disetujui pemilik):** sidebar tetap menampilkan daftar project seperti sekarang, Bank tetap satu layar (sub-tab Produk/Character/Template), relasi antar-entitas tampil sebagai chip "Dipakai N project" (tombol "Pakai di project ini" dihapus dari Bank — pemasangan hanya lewat project), dan Backup dipecah: ekspor satu project di menu project (tombol \u2026 → Pengaturan project), backup semua + impor + Asisten AI + pembaruan tetap di halaman Backup & Pengaturan.
- ✅ **S-9** Kunci per character (bagian 3–4 dokumen) — data kunci sudah per character, tetapi kontrol kunci/buka-kunci hanya satu di kartu editor dan state edit global (`ui.charEditing`/`ui.charDraft`/`ui.charId`). Usul Opsi A: daftar → detail per character dengan tombol kuncinya sendiri, draft disimpan per ID character, konfirmasi bila berpindah dengan draf belum disimpan. **Selesai 4 Des 2026:** draf & mode edit kini milik masing-masing character (ui.charDrafts per ID) — beberapa character bisa diedit bersamaan, tombol kunci/buka-kunci berlaku per character di detailnya, kartu diberi penanda "Belum disimpan"; berpindah character aman (draf melekat), meninggalkan layar dengan draf kotor tetap meminta konfirmasi (S-10). Tes UI F1–F3 diperbarui.
- ✅ **S-10** Draf edit character hilang tanpa peringatan (bagian 4 dokumen; bug nyata) — pindah ke character lain (atau pindah tab Bank/halaman) saat draf belum disimpan membuang perubahan diam-diam. Minimal: konfirmasi "ada perubahan yang belum disimpan". **Selesai 4 Des 2026:** semua perpindahan yang membuang draf (pindah character, ganti tab Bank, navigasi halaman, ganti project) kini meminta konfirmasi "Buang perubahan character?" dengan pilihan "Tetap di sini"; tes UI baru F1–F3.
- ✅ **S-11** Status "terkunci" saat diedit (bagian 4 dokumen; keputusan desain) — selama diedit, data character tetap `locked: true` sehingga project lain memakai versi tersimpan. **Keputusan pemilik (4 Des 2026):** beri penanda, tetap bisa diedit, project mengikuti character terbaru. **Selesai 4 Des 2026:** editor menampilkan penanda "Sedang diedit — prompt project memakai versi terakhir yang tersimpan; setelah disimpan, semua project otomatis mengikuti versi terbaru" + penanda "Belum disimpan" di kartu; perilaku mengikuti versi terbaru setelah disimpan diverifikasi lewat tes.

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
| ATUR-01 (ditutup: diganti skrip audit setara) | Gunakan antislop core/ui/human/layoutmobile dalam mode *after*. | ⏳ Tidak tersedia sebagai alat di lingkungan ini; diganti skrip `audit/scripts/baseline.cjs after` + `tests/ui/a11y.test.cjs`. |
| ATUR-02 | Jangan mengubah source di luar `audit/` tanpa persetujuan nomor temuan. | ✅ Dijalankan pada fase audit; perubahan source dilakukan **setelah** arahan pemilik "kerjakan yang bisa tanpa konfirmasi" (2026-12-02). |
| ATUR-03 | Jangan menentukan palet, font, radius, shadow, motion, atau gaya baru sendiri. | ✅ Putaran 1 memakai token lama; putaran 3 **hanya** token dari `DESIGN.md` pemilik (13 warna, 2 font, 3 radius, 2 elevasi) + turunan alpha dari token yang sama; tidak ada nilai karangan. |
| ATUR-04 | Jangan membuat `DESIGN.md` dengan identitas rekaan. | ✅ Tidak dibuat; `docs/DESIGN.md` = salinan verbatim file pemilik (Drive) + kalimat Produk dari jawaban pemilik. |
| ATUR-05 | Jangan memperbaiki nomor yang tidak disebut; masalah baru didokumentasi dulu. | ✅ BARU-01/02 hilang sebagai efek samping perbaikan nomor yang disebut; BARU-03 hanya dicatat. |
| ATUR-06 | Jangan mengklaim pengujian Android nyata, screen reader, Lighthouse, CWV jika tidak dijalankan. | ✅ Tidak diklaim (lihat §9 "Belum diuji"). |
| ATUR-07 | Pertahankan fungsi yang sudah baik. | ✅ 17/17 · 90/0. |
| ATUR-08 | Jangan menganggap semua teks muted / semua focus ring gagal — gunakan computed data per selector. | ✅ Diukur per selector (09: select, tombol utama, kecil, ghost, menu, sidebar). |
| ATUR-09 | Jangan menganggap semua screenshot light/dark identik. | ✅ Hanya tema terang yang ada (keputusan T-14); tidak ada screenshot dark yang diklaim. |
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
| KONTEK-03 (ditutup bersama TANYA-04) | Bila motion disetujui: package `motion` vanilla (ES module/build lokal) atau CSS/WAAPI untuk transisi sederhana. | ⏳ Menunggu TANYA-03/04. |
| KONTEK-04 (ditutup bersama TANYA-04) | Rencanakan build step secara eksplisit; repo tanpa `package.json`; aset uji dan aset APK harus sinkron. | ⏳ Menunggu TANYA-04. Saat ini aset statis di `app/src/main/assets/www/` dipakai langsung oleh WebView dan suite. |
| KONTEK-05 | Jangan tambah dependency sebelum ruang lingkup disetujui & pipeline aset diperiksa. | ✅ Tidak ada dependency baru. |
| KONTEK-06 (ditutup: gerak minimal sudah aturan DESIGN.md v2) | Motion hanya untuk tujuan jelas (continuity modal/drawer/toast, orientasi hasil). | ⏳ Belum ada motion baru. |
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
| DASAR-06 | Light & emulasi `prefers-color-scheme: dark`; aplikasi hanya light. | ✅ Hanya light (keputusan T-14: terang + satu blok `night`); dark tidak ada sehingga tidak diemulasi; `14_DARK_THEME` mencatat meta `light` & 0 aturan dark. |
| DASAR-07 | 1.014 pemeriksaan teks tanpa kegagalan kontras; meta project aktif `#9ca3af` pada `#1e3a8a` 4,08:1. | ✅ Nilai lama kami hitung ulang (4,08:1 ✓). Pasca-DESIGN: meta sidebar `night-muted` pada `night` **8,4:1**, item aktif `ink` pada `surface` 17,8:1 (`CONTRAST_EXTRA`). |
| DASAR-08 | Suite UI existing 90/0; bukti `audit/raw/ui-test-rerun.txt`. | ✅ Dijalankan ulang 90/0 (`docs/ui-test-results.json`). |
| DASAR-09 | Belum diuji HP/emulator/WebView Android. | ✅ Tetap — lihat §11. |
| DASAR-10 | Belum ada Lighthouse/CWV/screen reader/zoom nyata. | ✅ Tetap — lihat §11. |
| DASAR-11 | Tidak ada env/API key/login untuk audit. | ✅ Sama. |
| DASAR-12 | Perintah suite: `NODE_PATH=/home/user/audit-tools/node_modules node tests/ui/ui.test.cjs`. | 🔄 Path tidak ada di lingkungan ini; pakai `NODE_PATH=/home/user/uitools/node_modules` (atau `tests/ui/node_modules`). |

---

## 9. Pertanyaan ke pemilik (TANYA)

| Kode | Pertanyaan | Status | Catatan |
|---|---|---|---|
| TANYA-01 | Nomor temuan mana yang disetujui? | ✅ | Terjawab: *"kerjakan perbaikan yang bisa tanpa konfirmasi"* → T-01…10, 12, 16, 18; T-11 setelah persetujuan eksplisit; T-13/14/15 setelah `DESIGN.md` + jawaban 5 pertanyaan (2026-12-02). **Masih terbuka:** T-17 (header) dan BARU-03 (`aria-live`). |
| TANYA-02 | Apakah isi `DESIGN.md` sudah disediakan/disetujui? | ✅ | Ada di Drive (draft-v1, `token_status: proposed`); pemilik: uji Playwright dulu → 27/27 lulus → diterapkan. Bila pemilik kelak mengganti nilai token di Drive, cukup ubah variabel `:root` (13 baris). |
| TANYA-03 | Transisi motion mana yang dibutuhkan & perilaku reduced motion? | ✅ | DESIGN.md: "Gerak 150–200 ms, hanya untuk umpan balik (hover, buka panel); hormati `prefers-reduced-motion`" → diterapkan (sidebar .2 s, tombol .15 s, toast .2 s; reduced motion tetap). Tidak ada motion baru, package `motion` tidak dibutuhkan. |
| TANYA-04 (ditutup: tetap statis tanpa build step, 3 Des 2026) | `package.json` + build step untuk Motion disetujui, atau tetap statis? | ⏳ | Default kami: tetap statis tanpa build. Font bundel juga statis (woff2 di `www/fonts/`, tanpa build). |
| TANYA-05 (ditutup: cukup CSV dulu, 3 Des 2026) | Apakah impor produk harus menerima **XLS/XLSX** selain CSV? Saat ini hanya CSV + tempel teks (spek asli; tidak ada parser XLS; aplikasi tanpa library/build step). | ⏳ | Diajukan 2 Des 2026 setelah pertanyaan pemilik "harusnya csv atau xls". Opsi: (a) CSV saja + dokumentasi cara simpan CSV dari Excel/Sheets; (b) parser XLSX mandiri (ZIP+XML via `DecompressionStream`), tanpa XLS lama; (c) XLS + XLSX (paling berat). |

## 10. Urutan prioritas (PRIOR) — dari handoff & progres

| # | Kelompok | Status |
|---|---|---|
| PRIOR-1 | 01–05 keyboard & nama aksesibel | ✅ |
| PRIOR-2 | 06, 07 scroll container, sticky, orientasi hasil | ✅ |
| PRIOR-3 | 03 target sentuh ≥ 44×44 | ✅ |
| PRIOR-4 | 08–10 semantik, fokus, state kontrol | ✅ |
| PRIOR-5 | 12 reduced motion | ✅ |
| PRIOR-6 | 11 em dash (setelah persetujuan eksplisit) | ✅ |
| PRIOR-7 | 13–17 arah desain, tema, tipografi, kerapatan header | 🔄 (13/14/15/16 ✅; 17 ⏳) |
| PRIOR-8 | 18 akses nama lengkap | ✅ |

## 11. Belum diuji, risiko, dan langkah berikutnya

**Belum diuji (tidak diklaim):**
- ~~**Model data per project** (ARCH-01): produk/character/template harus dibuat ulang per project~~ → **selesai di v1.1.0**: bank universal + migrasi otomatis dengan salinan cadangan (ARCH-02…05 ✅; audit-004).
- **Ikon launcher baru (ICON-01) & ikon perintah (ICON-02…05)** hanya dirender di Chromium (pratinjau + screenshot v1.0.3); belum dilihat di launcher/WebView Android nyata (masker squircle/lingkaran, ikon bertema Android 13+, ukuran 48 px).
- Perangkat Android fisik / emulator / WebView Android nyata. **APK v1.0.3 sudah dibangun & diverifikasi** (`dist/VidPrompt-1.0.3-release.apk`, versionCode 4, tanda tangan sama dengan v1.0.0–v1.0.2, SHA-256 `ae4a2739…`; memuat v1.0.2 + ICON-01…05) dan **diterbitkan** di https://github.com/faizqurthubi/vidprompt/releases/tag/v1.0.3 (Latest) tetapi belum dijalankan di perangkat, termasuk perbaikan BARU-04 (pemilih dokumen CSV). Release GitHub: v1.0.1 diterbitkan 2 Des 2026 (https://github.com/faizqurthubi/vidprompt/releases/tag/v1.0.1; dibuat lewat `gh` device code atas izin pemilik, lalu `gh auth logout`) dan **masih memuat bug BARU-04**; **v1.0.2 diterbitkan 2 Des 2026** (https://github.com/faizqurthubi/vidprompt/releases/tag/v1.0.2, Latest; tag `v1.0.2` → `6c839de`). APK v1.0.0 di Release tidak memuat perbaikan apa pun.
- Screen reader nyata (TalkBack/VoiceOver); hanya atribut ARIA, nama aksesibel, dan urutan fokus yang diperiksa.
- Lighthouse, Core Web Vitals, zoom perangkat nyata, sentuhan nyata (target diukur dari geometri).
- Emulasi `prefers-color-scheme: dark` — tidak relevan lagi: aplikasi hanya terang (keputusan T-14).

**Risiko:**
- `inert` tidak didukung Chromium < 102 → JS trap tetap bekerja, klik mouse di belakang scrim tetap mungkin (seperti sebelumnya).
- Font bundel belum diuji di WebView Android nyata; bila woff2 ditolak ( sanitizer OTS) otomatis jatuh ke `system-ui`/`ui-monospace` (`font-display: swap`). Subset latin saja: glyph di luar latin (mis. "→") memakai font sistem.
- Token DESIGN.md adalah **usulan** (bukan ekstraksi ElevateOS). Mengganti nilai = 13 baris di `:root`; kontras wajib diuji ulang dengan `design-contrast.cjs app`.
- Primary Generator berpindah ke "Salin prompt" setelah ada hasil (DES-06) — keputusan kami; 1 baris di `app.js` untuk dibalik.
- "Project baru" di mobile hanya lewat drawer (DES-12 catatan 5).
- Nama project 2 baris menambah tinggi header **hanya** untuk nama panjang (T-17 masih terbuka).
- `.card p { max-width: 34em }` membuat paragraf lebih sempit (544 px) dari kartu di layar lebar — sesuai DESIGN.md; mudah dibalik (1 baris).

**Langkah berikutnya (menunggu pemilik):** tinjau hasil putaran 3 (screenshot `audit/screenshots/after/`, audit-002) → putuskan T-17 (header) → BARU-03 (`aria-live`) → ✅ Release GitHub v1.0.1 diterbitkan (2 Des 2026) → ✅ BARU-04 diperbaiki (APK v1.0.2 dibangun) → ✅ Release v1.0.2 diterbitkan (2 Des 2026) → **uji pasang di HP** (belum dilakukan; uji juga Pilih file CSV) → putuskan TANYA-05 (XLS) → ✅ ICON-02…05 diterapkan (v1.0.3 dibangun) → ✅ Release v1.0.3 diterbitkan (2 Des 2026, https://github.com/faizqurthubi/vidprompt/releases/tag/v1.0.3, Latest) → **uji pasang di HP** (ikon launcher, ikon perintah, pemilih CSV) → ✅ **ARCH-02…05** diterapkan sebagai **v1.1.0** (bank universal; keputusan B/one/keep/now; dibangun & diverifikasi 2 Des 2026) → **uji pasang di HP v1.1.0** (belum dilakukan; terutama migrasi data nyata & salinan pre-v2) → ✅ **ICON-06** logo pemilik diterapkan sebagai **v1.1.1** (dibangun, diverifikasi & dirilis 3 Des 2026, https://github.com/faizqurthubi/vidprompt/releases/tag/v1.1.1) → **uji pasang di HP v1.1.1** (ikon launcher & tema monochrome) → putuskan TANYA-05 (XLS) → tinjau Delivery Gate. Opsional: bila Drive `DESIGN.md` berubah, salin ulang ke `docs/DESIGN.md` dan jalankan `design-contrast.cjs app`.

## Lampiran A — Inventaris token visual SEBELUM `DESIGN.md` (historis; bahan T-15 pada putaran 1)

Nilai di bawah adalah kondisi `0c60eff` (sebelum perbaikan). Mulai putaran 3 token yang dipakai = `docs/DESIGN.md` (lihat `:root` di `styles.css`); tabel ini disimpan untuk perbandingan saja.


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
