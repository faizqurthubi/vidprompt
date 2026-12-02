# AUDIT-004 — Arsitektur: Character, Produk, Template sebagai bank universal

Tanggal: 2 Des 2026 · Pemicu: pemilik menemukan bahwa setiap project harus membuat character, produk, dan template sendiri (tangkapan layar HP: project "Baju renang anak" mulai dengan "Belum ada produk") · Status: **analisis & rekomendasi; menunggu keputusan pemilik (ARCH-01…05)**.

## 0. Ringkasan

**Analisis pemilik benar.** Model data saat ini menyimpan `character`, `products[]`, dan `templates[]` **di dalam masing-masing project** (`core.js` `createProject`), sehingga entitas yang sifatnya lintas-project (produk, profil talent, template prompt) harus dibuat ulang untuk setiap project. Pola yang benar untuk alat produksi konten adalah **bank universal + project yang merujuk** (reference), bukan salinan per project. Ini juga pola yang dipakai DaVinci Resolve (Power Bins), Premiere (Productions/MOGRT), dan Canva (Brand Kit). Riwayat prompt tetap beku karena sejak awal disimpan sebagai *snapshot*.

## 1. Fakta arsitektur saat ini (bukti dari kode)

| Temuan | Bukti | Akibat |
|---|---|---|
| Produk hidup di dalam project | `createProject`: `products: []`, `activeProductId: null`; impor CSV ("Impor produk dari CSV") menulis ke project aktif | Produk yang sama harus dibuat ulang (13 field + foto referensi) untuk project lain |
| Character (Character Bible) satu per project | `character: { fields, locked, log }` di dalam project | Talent yang sama harus diisi ulang (dan dikunci ulang) per project |
| Template disalin ke setiap project | `templates = opts.templates \|\| defaultTemplates()` (5 template bawaan disalin per project); "Pulihkan bawaan" bekerja per project | Mengubah template di project A tidak berlaku di B; salinan berpotensi divergen; setiap project membawa salinan instruksi yang sama |
| Duplikat project menyalin semua | `duplicateProject`: produk & template diberi ID baru, komentar kode *"Data mandiri; perubahan di sini tidak memengaruhi project asal"* | Isolasi per project adalah keputusan desain awal, bukan kebetulan; trade-off-nya duplikasi |
| Project baru mulai kosong | `createProject` tanpa produk/character | Sesuai tangkapan layar: "Belum ada produk" di project baru |
| Riwayat beku | `history[]` menyimpan snapshot (`product`, `template`, `character`, `is`) saat generate | Aman untuk dipertahankan saat bank dibuat global |
| Format data | `FORMAT_VERSION = 1`; backup `{ projects[], activeProjectId }` | Perlu skema v2 + migrasi otomatis dari v1 |

Alasan yang masuk akal untuk desain awal: satu object project = satu unit backup yang mandiri, dan snapshot riwayat sederhana. Yang tidak diperhitungkan: frekuensi pemakaian ulang produk/template/character jauh lebih tinggi daripada kedaulanan-isolasi project.

## 2. Analisis domain (VidPrompt: penyusun prompt video untuk kreator Shopee)

- **Produk** = entitas dunia nyata (nama, link marketplace, kategori, masalah, pengalaman, kekurangan, alternatif, visual, konsistensi, foto). Satu produk biasanya menghasilkan **beberapa video** (varian storyboard, UGC, ulang bulan depan) → satu produk, banyak project. Membuat ulang per project = duplikasi murni dan sumber ketidakkonsistenan (field berbeda antar salinan).
- **Template** = set instruksi prompt yang generik (Storyboard Video Produk, UGC & gaya video, dll.). Tidak terikat project; perbaikan template harus berlaku untuk **semua** project berikutnya, sedangkan riwayat lama tetap memakai snapshot-nya.
- **Character** = profil presenter/talent. Biasanya tetap lintas project (host yang sama); bila ada banyak talent → bank berisi beberapa entitas, project memilih salah satu. Kasus "character khusus untuk satu project" tetap mungkin: buat di bank, pilih hanya di project itu.
- **Project** = satu tujuan produksi: nama, kode, pilihan aktif (`characterId`, `activeProductId`, `activeTemplateId`), draf per template, riwayat, pengaturan.

Konsekuensi logis: produk, character, template adalah **data induk (master data)**; project adalah **data transaksi** yang merujuk keduanya.

## 3. Presiden industri (forum & dokumentasi)

- **DaVinci Resolve — Power Bins vs regular bins.** Regular bin = "current project"; Power Bin = "projects in the current Project Library". Aturan praktisnya: *"If the same asset should be there when you open a different project, go Power Bins"*, dan Power Bins sebaiknya diorganisir *"by client or asset category, never by project, since a project-specific Power Bin defeats the entire point"* [1](https://davinciresolveclub.com/davinci-resolve-smart-bins-power-bins/) [2](https://davinciresolve21.com/blog/davinci-resolve-folder-and-bin-naming-conventions-for-organized-projects). Blackmagic Forum mengutip manual: Power Bins *"shared among all the projects in your current database, making them ideal for shared title generators, graphics movies and stills, sound effects library files…"* [3](https://forum.blackmagicdesign.com/viewtopic.php?f=21&t=109987). Batasannya penting: objek yang **merujuk** material project lain (timeline, compound clip) tidak boleh jadi Power Bin → analog VidPrompt: riwayat & draf tetap milik project; produk/character/template layak jadi bank.
- **Premiere Pro (Reddit r/premiere).** Pertanyaan pengguna: ingin *"a common library … so that instead of having to import the picture and music everytime for each separate project I can simply pull the already created sequence from there"*; jawaban komunitas: Productions / MOGRT yang *"accessible in any project"* [4](https://www.reddit.com/r/premiere/comments/z10y7k/shared_library_to_reuse_assets_and_sequences_within_premiere_pro_2020/). Keluhan CapCut (r/CapCut) tentang project yang bersifat one-off dan template yang tidak bisa dipakai ulang menunjukkan rasa sakit yang sama [5](https://www.reddit.com/r/CapCut/comments/1ap6trx/creating_a_video_editing_template_using_capcut/).
- **Canva — Brand Kit.** Aset dan *Brand Templates* disimpan di satu tempat (kit) dan dirujuk oleh desain; folder dapat mempunyai kit bawaan sehingga *"every design opened from that folder will load the correct kit automatically"* [6](https://www.canva.com/help/brand-kit/) [7](https://starpop.ai/blog/articles/canva-brand-kit).
- **Desain basis data (Stack Overflow).** Entitas bersama diletakkan terpusat, bukan diduplikasi per "sub-project" (*"you should likely have the users in the big db instead of doing duplication"*) [8](https://stackoverflow.com/questions/7432695/how-to-design-a-db-for-several-projects).

Pola yang sama di semua sumber: **pustaka bersama untuk yang dipakai ulang, project hanya menyimpan pilihan + hasil kerja.**

## 4. Rekomendasi arsitektur (skema data v2)

```
data = {
  formatVersion: 2, schema: 'vidprompt-data', activeProjectId,
  library: { products: [...], characters: [...], templates: [...] },   // BANK UNIVERSAL
  projects: [{ id, name, code, characterId, activeProductId, activeTemplateId,
               drafts: { [templateId]: {...} }, history: [...], createdAt, updatedAt, isSample }]
}
```

1. **Project merujuk, tidak menyalin.** `characterId`, `activeProductId`, `activeTemplateId` menunjuk entitas di `library`. Mengubah produk/template/character berlaku untuk semua project berikutnya; riwayat tetap beku (snapshot sudah ada).
2. **Template bawaan** di-seed **sekali** ke library (bukan per project); "Pulihkan bawaan" menjadi operasi global.
3. **Hapus entitas bank**: bila dirujuk project lain → ditolak dengan penjelasan (atau diarsipkan); hapus produk dari project aktif boleh bila hanya project itu yang memakainya. Rujukan hilang (data impor rusak) → validasi menandai "produk tidak ditemukan", bukan crash.
4. **Duplikat project** = salin pengaturan + draf + pilihan aktif saja (tanpa produk/template).
5. **Impor CSV produk** masuk ke bank (bukan project); dialog tetap sama.
6. **Data contoh**: flag `isSample` pindah ke entitas bank (produk contoh, character contoh); banner "Data contoh" tetap ditampilkan untuk entitas tersebut.
7. **Backup**: `formatVersion: 2`. Impor backup **v1 tetap didukung** (dimigrasikan saat impor). "Ekspor project ini" menyertakan entitas bank yang dirujuk supaya file mandiri; impor menggabungkan (ID baru bila nama sama agar tidak menimpa).
8. **Migrasi v1 → v2 otomatis saat aplikasi dibuka**: kumpulkan produk (dedupe berdasarkan nama+link), character (dedupe field identik), template (bawaan → satu salinan; template ubahan pengguna dipertahankan sebagai entitas tersendiri) dari semua project; **simpan salinan data lama** ke berkas `vidprompt-pre-v2-<tanggal>.json` di storage aplikasi sebelum menulis data baru; tampilkan ringkasan sekali ("12 produk, 3 character, 7 template dipindahkan ke bank"). Tidak ada data dibuang.
9. **Navigasi**: section **Bank** (Produk · Character · Template) menjadi halaman global yang dapat dijangkau dari mana saja; tab project: Generator · Riwayat · Pengaturan. Dropdown Generator memilih dari bank (ditambah pencarian bila daftar panjang). Tautan "Kelola Product Bank/Prompt Bank" tetap.

## 5. Dampak, risiko, mitigasi

| Aspek | Perubahan | Risiko → mitigasi |
|---|---|---|
| `core.js` | Model v2, validasi, penyusun prompt (ambil entitas dari library), `migrateV1toV2`, backup/impor v1+v2, duplikat project | Migrasi salah → fungsi murni + uji unit + backup otomatis sebelum migrasi |
| `app.js` | Halaman Bank global, navigasi, aksi produk/character/template berbasis ID bank, dialog hapus dengan aturan rujukan | Daftar panjang → pencarian; kejutan "edit berlaku semua project" → catatan di UI |
| Uji | Uji inti baru (migrasi, rujukan, backup v1→v2); UI/a11y disesuaikan (selektor `data-nav` berubah) | Suite dijalankan berurutan seperti biasa |
| Dokumentasi | README (fitur, format backup), RELEASE-NOTES v1.1.0, ROADMAP, DESIGN.md **tidak** berubah (hanya navigasi, bukan token) | — |
| Versi | **v1.1.0** (skema data berubah; tetap dipasang di atas v1.0.x, tanda tangan sama) | — |

Yang **tidak** berubah: penyusun prompt, format keluaran, tile status, aturan aksesibilitas, token desain, ikon.

## 6. Urutan pengerjaan (bila disetujui)

1. `core.js`: model v2 + `migrateV1toV2` + backup/impor + uji unit (termasuk kasus data contoh & backup v1).
2. `app.js`: halaman Bank + navigasi + aksi; dialog migrasi; aturan hapus.
3. Suite inti/UI/a11y + screenshot; README, catatan rilis v1.1.0, ROADMAP.
4. Build, verifikasi APK, rilis, Drive.

## 7. Keputusan yang diminta dari pemilik

1. Bank universal untuk **ketiganya** (produk, character, template) atau sebagian?
2. Project melihat **seluruh bank** (rekomendasi; paling sederhana) atau hanya entitas yang sengaja ditautkan ke project?
3. Hapus entitas bank yang masih dirujuk project lain: **ditolak** dengan penjelasan (rekomendasi) atau diarsipkan?
4. Dikerjakan sekarang sebagai **v1.1.0** (migrasi otomatis saat buka) atau ditunda setelah uji HP v1.0.3?
