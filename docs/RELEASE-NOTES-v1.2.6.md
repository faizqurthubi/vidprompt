# VidPrompt v1.2.6 — 4 Desember 2026

Rilis ini memuat empat perubahan besar sesuai keputusan pemilik 3–4 Des 2026, plus penyempurnaan pemilih character.

## Yang baru

### Alur langkah per project
Satu project kini berisi rangkaian langkah kerja, bukan satu prompt saja. Alur bawaan: **Ide cerita produk & karakter → Storyboard → Prompt video**. Tiap langkah punya template dan input sendiri, plus kotak "Hasil dari AI lain" yang otomatis menjadi bahan langkah berikutnya. Nama dan jumlah langkah bebas diubah (tambah, ubah nama, urutkan, hapus). Hasil tiap langkah adalah teks prompt untuk ditempel ke ChatGPT atau AI lain; storyboard, gambar karakter, dan video tetap dikerjakan di luar aplikasi. Template baru "Ide Cerita Produk & Character" ditambahkan ke bank.

### Beberapa character per project
Project kini boleh memakai lebih dari satu character (produk tetap satu per project). Pemilihan berupa baris dropdown: satu baris per karakter terpilih, tombol × di dalam kotak untuk melepas, dan tombol kuning "Tambah character" di bawahnya (otomatis nonaktif saat semua character sudah terpilih). Prompt memuat tiap Character Bible sebagai blok terpisah bernomor.

### Pembaruan dalam aplikasi
Tombol "Cek pembaruan" di halaman Backup memeriksa rilis terbaru GitHub, mengunduh APK, dan membuka pemasang sistem tanpa keluar dari aplikasi. Termasuk tombol "Buka setelan izin" bila Android meminta izin pemasangan.

### Asisten AI (opsional)
Tombol "Susun dengan AI" di tiap langkah merapikan prompt yang disusun otomatis menjadi lebih terstruktur. Memakai kunci API milik pengguna sendiri (Google Gemini atau OpenAI) yang disimpan di perangkat dan tidak ikut file backup. Aturan kejujuran dijaga: AI tidak boleh menambah atau mengubah fakta. Tanpa kunci dan tanpa internet, tombol "Buat prompt" tetap berjalan offline seperti biasa.

## Penyempurnaan

- Pemilih character kini dropdown bertingkat skala: 10 karakter di bank bukan berarti 10 baris tampil; hanya yang dipilih yang muncul, dan karakter yang sudah dipakai baris lain tidak muncul ganda di pilihan.
- Opsi "Character baru" di dropdown langsung memakai karakter yang baru dibuat di project aktif.
- Ikon hapus merah (v1.2.5) dan koreksi aturan warna ikon di DESIGN.md.

## Catatan teknis

- Izin baru aplikasi: INTERNET (pembaruan dan Asisten AI bila diaktifkan) dan REQUEST_INSTALL_PACKAGES (pemasangan pembaruan). Tidak ada data atau foto pengguna yang dikirim ke layanan mana pun di luar kedua fungsi itu.
- Data lama dimigrasikan otomatis saat pertama dibuka: character tunggal menjadi daftar character, draf masuk ke input langkah yang templatenya sama, dan project lama mendapat alur bawaan tiga langkah. Salinan data lama tetap disimpan.
- Pembaruan bisa dipasang di atas v1.2.5 (sertifikat penandatanganan sama).
