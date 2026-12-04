# VidPrompt v1.2.8 — 5 Desember 2026

Rilis ini berisi perbaikan hasil audit UX/UI (Chromium, mobile 360 & desktop 1280) tanggal 5 Desember 2026.

## Perbaikan penting

- **Prompt tidak lagi membocorkan variabel mentah.** Bila input opsional template (mis. Arah cerita, Catatan tambahan) dikosongkan, barisnya sekarang dihapus dari prompt hasil — tidak ada lagi teks `{{input.…}}` yang ikut tersalin. Uji baru C5f di `tests/core.test.js` (total 32/32 lolos).
- **Pratinjau hasil bersih.** Blok hasil dan detail riwayat tidak lagi menampilkan fence ```text sebagai baris pertama; fence hanya dipakai saat menyalin.

## Tampilan & navigasi

- **Layar awal langsung membuka project aktif** — tidak ada lagi layar kosong berisi satu tombol. Bila belum ada project, tampil empty state satu kalimat + tombol.
- **Warna tab aktif diganti tinta** (`#161714`, teks putih, bayangan kuning): navigasi tidak lagi berebut warna kuning dengan tombol aksi. "Buat prompt" sekarang selalu kuning saat aktif; "Susun dengan AI" memakai pastel kuning `#FFF1C2`.
- **Bahan project bisa diciutkan** menjadi ringkasan; tombol "Buat prompt" menempel (sticky) di langkah yang sedang dibuka.
- Setelah generate, guliran halus ke awal blok hasil; toast pindah ke atas agar tidak menutupi tombol.
- "Tambah character…" yang nonaktif kini bergaya garis putus-putus dengan alasan ("2/2 character sudah dipakai di project ini."); nama character di HP tidak terpotong.
- Menu "…" kini berlabel **Pengaturan project**; aria-label hamburger menjadi "Buka menu".
- Kartu project aktif di sidebar berpenanda jelas (latar pastel kuning + tepi kiri kuning); footer status simpan tidak terpotong; banner data contoh ringkas satu baris di HP.
- Link checklist "Buka" menjadi spesifik ("Buka Character", "Buka Produk"); tombol hapus mendapat bingkai setara tombol edit.
- Deskripsi screen-reader untuk input opsional diperbaiki (tidak lagi diumumkan wajib).
- "Cek pembaruan" di pratinjau web menampilkan pesan manusiawi, bukan error mentah.
- Versi yang tampil di aplikasi disamakan ke 1.2.8; README diperbarui (font Sora/Caveat, unduh APK dari Releases).

## Catatan

- Tidak ada perubahan format data; data v1.2.7 terbaca langsung.
- Pembaruan bisa dipasang di atas v1.2.7 (sertifikat penandatanganan sama, versionCode 15).
- Sebagian asersi UI lama di `tests/ui/` (layar awal 'mulai', pratinjau ber-fence, aturan primary D1/D2) perlu disesuaikan dengan perilaku baru yang disetujui pemilik — lihat ROADMAP/audit UX 2026-12-05.
