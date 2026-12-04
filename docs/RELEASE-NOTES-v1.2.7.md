# VidPrompt v1.2.7 — 4 Desember 2026

Rilis ini berisi hasil perbaikan audit keamanan dan kualitas (temuan S-1 s/d S-11), plus penyesuaian tampilan dari keputusan pemilik.

## Keamanan

- **Kunci API Asisten AI dienkripsi** (Android Keystore, AES-GCM). Kunci utuh tidak pernah disimpan sebagai teks biasa, tidak pernah ditampilkan kembali, dan tidak pernah dikirim ke lapisan web. Kunci Gemini dikirim lewat header sesuai dokumentasi resmi.
- **Unduhan pembaruan diverifikasi**: sumber hanya host GitHub resmi, ukuran berkas dan checksum SHA-256 dicocokkan dengan `SHA256SUMS.txt` pada rilis, berkas dihapus otomatis bila verifikasi gagal. Tombol unduh tidak lagi mengirim URL dari antarmuka.
- **Content-Security-Policy** di halaman aplikasi: hanya sumber lokal yang boleh dimuat; halaman tidak bisa mengirim request ke mana pun (jaringan hanya lewat sisi Android).

## Perbaikan

- **Perubahan character tidak hilang diam-diam.** Draf edit kini milik masing-masing character (beberapa bisa terbuka bersamaan), ada penanda "Belum disimpan" di kartu dan "Sedang diedit" di editor; meninggalkan layar dengan perubahan belum disimpan selalu meminta konfirmasi. Setelah disimpan, semua project otomatis mengikuti versi terbaru.
- **Tombol Back sistem berurutan**: tutup modal → tutup drawer → dari Bank/Backup kembali ke layar project → dari Riwayat ke Generator → keluar dari Generator.
- **Bank lebih netral**: relasi antar entitas ditampilkan sebagai chip "Dipakai N project"; pemasangan entitas ke project hanya lewat layar project.
- **Backup dipecah**: ekspor satu project ada di menu project (tombol … → Pengaturan project); backup semua project, impor, Asisten AI, dan pembaruan tetap di halaman Backup & Pengaturan.
- Repo sumber lebih ringan: APK rilis tidak lagi disimpan di git (hanya di halaman rilis ini bersama `SHA256SUMS.txt`).

## Catatan

- Layar awal tetap seperti sekarang (tombol "Project baru"; project lama dibuka lewat sidebar).
- Tidak ada perubahan format data; data v1.2.6 terbaca langsung.
- Pembaruan bisa dipasang di atas v1.2.6 (sertifikat penandatanganan sama).
