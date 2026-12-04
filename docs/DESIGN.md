---
name: vidprompt
status: draf-usulan-v2 (sebagian diterapkan: putaran RD 3 Des 2026; mode gelap menyusul)
dasar: revisi dari docs/DESIGN.md draft-v1, dengan prinsip hierarki tegas hasil analisis Tuckii
keputusan_pemilik: 3 Desember 2026, palet dan font mengikuti Tuckii supaya senada. Maskot, stiker, foto, ilustrasi, teks, dan logo Tuckii tetap tidak boleh disalin.
catatan_repo: salinan DESIGN.md pemilik di Drive (id 1kkvOl0Tg-Lq5Vy7DvT5g4LZEzIHKgs0a). Bila berbeda, Drive yang berlaku.
lisensi_font: Sora dan Caveat keduanya SIL OFL 1.1, boleh dibundel dan dipakai komersial
---

# DESIGN.md usulan v2: vidprompt

Arah: alat kerja yang tenang tapi berkarakter, dengan rasa yang senada dengan Tuckii. Palet dan tipografi memakai bahasa visual yang sama, hierarki dibuat dengan ketegasan yang terukur, dan setiap baris teks di layar harus membantu tindakan pengguna.

## Produk

vidprompt: alat menyusun prompt video. Satu tugas utama per layar. Pengguna harus tahu apa yang dikerjakan dalam 3 detik.

## Project dan alur langkah (keputusan pemilik, 4 Des 2026)

- Satu project = satu rangkaian langkah kerja menuju satu video. Alur bawaan tiga langkah: **Ide cerita produk & karakter → Storyboard → Prompt video**. Jumlah dan nama langkah bebas diubah (tambah, ubah nama, naik-turun, hapus; minimal satu langkah).
- Tiap langkah memuat: satu template dari bank, input tambahannya sendiri, kotak **Hasil dari AI lain** (opsional), tombol **Buat prompt**, dan kotak hasilnya. Hasil tiap langkah adalah teks prompt untuk ditempel ke AI eksternal; storyboard, gambar karakter, dan video dikerjakan di luar aplikasi.
- Isi "Hasil dari AI lain" pada suatu langkah otomatis menjadi bahan langkah berikutnya (bagian HASIL LANGKAH SEBELUMNYA di prompt).
- Produk maksimal satu per project. Character boleh lebih dari satu; semua yang terpilih wajib terkunci dan lengkap sebelum prompt dibuat. Prompt memuat tiap Character Bible sebagai blok terpisah bernomor bila lebih dari satu.
- Lencana nomor langkah (warna bergilir) menandai urutan langkah, bukan bagian form.
- Template adalah instruksi untuk AI eksternal. Deskripsi template tidak ditampilkan di layar Generator (keputusan pemilik: kegunaan template terbaca dari alur langkah).

## Warna (ikut Tuckii, nilai diukur dari CSS aslinya)

| Nama | Nilai | Peran |
|---|---|---|
| kertas | `#FFFBF1` | latar aplikasi |
| putih | `#FFFFFF` | kartu, input, modal |
| tinta | `#161714` | teks utama, border gaya tegas, warna bayangan keras, isian tombol kuat |
| tinta-lembut | `#4A4840` | subjudul dan teks isi sekunder |
| redup | `#5A584F` | label, meta, teks pendukung, batas input |
| garis | `#D3CEC1` | garis tenang kartu dan tabel (dari batas stiker Tuckii) |
| kuning | `#FFD166` | aksen utama: tombol aksi, highlighter, isian penekanan |
| stempel | `#C8203F` | bahaya, penekanan merah |
| sukses | `#06D6A0` | status sukses sebagai isian, ikon, dan garis (di atas tinta) |

Turunan yang dibutuhkan agar kontras lulus (hue sama, tingkat lebih gelap, perlu verifikasi ulang):

- `sukses-teks` sekitar `#046B4B` untuk teks sukses di atas kertas. Warna `#06D6A0` hanya lulus sebagai teks di atas tinta (sekitar 9,6:1), di atas kertas hanya sekitar 1,9:1.
- `peringatan` sekitar `#7A5A00` untuk teks peringatan (Tuckii tidak punya warna ini, dibuat dari keluarga kuning yang digelapkan).

Angka kontras yang sudah saya hitung dari nilai di atas (verifikasi ulang dengan `audit/scripts/design-contrast.cjs`, jangan percaya angka di sini):

| Pasangan | Perkiraan rasio |
|---|---|
| tinta di kertas | 16,7:1 |
| tinta-lembut di kertas | 8,6:1 |
| redup di kertas | 6,7:1 |
| tinta di kuning | 12,4:1 |
| putih di tinta | 17,9:1 |
| stempel di kertas | 5,3:1 |
| putih di stempel | 5,6:1 |

Persiapan mode gelap (implementasi menyusul, keputusan terpisah). Tuckii menyediakan token gelapnya di CSS, ini nilai yang terukur dan bisa langsung dipakai:

- `gelap` `#161714`, `gelap-2` `#201F1C`, `garis-gelap` `#3B3934`
- `di-atas-gelap` `#F5F2EA`, `salinan-gelap` `#CFCAC0`, `redup-gelap` `#A39E93`
- `stempel-gelap` `#FF7B95` untuk teks merah di atas gelap

## Warna pelangi kategori (ikut Tuckii, nilai terukur)

Selain palet inti, Tuckii memakai set warna kedua untuk lencana nomor, titik kategori, dan gelembung kutipan. Warna-warna ini boleh kita ambil juga (pilihan warna bukan hak cipta) dan aturan mainnya mengikuti Tuckii: selalu bertepi tinta 2 sampai 2,5px, hanya untuk benda kecil berbentuk lencana, titik, atau stiker.

| Nama | Nilai | Dipakai Tuckii untuk |
|---|---|---|
| merah muda | `#ff5c8a` | lencana nomor 01, titik TikTok |
| cyan | `#00c9a7` | lencana nomor 02 |
| kuning terang | `#f5c518` | lencana nomor 03 |
| ungu | `#b07fff` | lencana nomor 04, titik Instagram |
| biru | `#4a90e2` | titik Screenshot, titik koleksi |
| oranye | `#ff7a1a` | ikon koleksi di layar fokus |
| pastel kuning | `#fff1c2` | latar gelembung kutipan |
| pastel biru | `#dceff8` | latar gelembung kutipan |
| pastel pink | `#ffdce7` | latar gelembung kutipan |
| pastel ungu | `#e6deff` | latar gelembung kutipan |
| pastel hijau | `#d8f1de` | latar gelembung kutipan |
| label kuning | `#ffe88d` | label chip (`.guide-label`) |
| label hijau | `#c7e7cf` | label chip (`.guide-label`) |
| label pink | `#ffc3d4` | label chip (`.guide-label`) |

Aturan pemakaian di vidprompt:

- Lencana nomor langkah di Generator memakai warna bergilir: 1 merah muda, 2 cyan, 3 kuning terang, 4 ungu, 5 biru. Angkanya boleh ditulis dengan font Caveat seperti Tuckii.
- Titik atau tab kategori di Bank memakai warna bergilir yang sama untuk membedakan Produk, Character, Template, dan tag.
- Gelembung pastel hanya untuk catatan atau kutipan di empty state, maksimal satu per layar.
- Tombol aksi tetap memakai kuning, tinta, putih, atau stempel. Warna pelangi tidak untuk tombol dan tidak untuk teks.
- Teks di atas warna-warna ini wajib tinta. Semua kombinasi di atas sudah saya hitung minimal 5,4:1 terhadap tinta, tetap diverifikasi ulang sebelum dipakai.

Aturan warna:

- Kuning tetap aksen utama untuk aksi dan highlighter. Warna pelangi hanya untuk kategori dan lencana.
- Warna status selalu disertai ikon atau teks. Warna saja tidak cukup.
- Dilarang: gradient ungu-biru, gradient di teks, glow, warna di luar daftar ini tanpa mengubah file ini dulu.

## Tipografi (ikut aturan Tuckii)

Dua font dibundel, plus satu pengecualian fungsional:

- `font-ui`: **Sora** (variabel, bobot 400 sampai 800) untuk seluruh antarmuka. Ini font utama Tuckii.
- `font-aksen`: **Caveat** (variabel, bobot 400 sampai 700) untuk catatan tulisan tangan. Dipakai Tuckii untuk anotasi di samping QR dan kutipan.
- `font-prompt`: **JetBrains Mono** tetap HANYA untuk blok prompt, kode, dan nilai teknis. Ini pengecualian keputusan saya karena fungsinya nyata (pengguna membaca dan menyalin teks itu) dan Tuckii tidak punya padanannya. Kalau Anda mau seragam penuh, blok prompt bisa memakai Sora dan JetBrains Mono dilepas.
- Plus Jakarta Sans dilepas dari bundel. Total perkiraan ukuran font baru: Sora dan Caveat subset latin sekitar 60 sampai 100 KB (angka perkiraan, belum diunduh). Lisensi OFL kedua font wajib ikut disertakan di `www/fonts/`, seperti yang Anda lakukan untuk font sekarang.

Aturan hierarki yang terukur dari Tuckii (disesuaikan untuk layar aplikasi):

| Peran | Ukuran | Bobot | Letter-spacing | Catatan |
|---|---|---|---|---|
| judul layar | 24-28px | 800 | -0,02em | maksimal satu per layar |
| judul bagian / langkah | 18-21px | 800 | -0,02em | boleh ditemani kotak nomor |
| isi | 16px | 400 | normal | line-height 1,55 |
| isi penekanan | 16px | 500-600 | normal | label form, tombol |
| caption | 12-13px | 500 | normal | meta yang benar-benar perlu |
| label kapital | 11px (tag kecil 10px) | 800 | 0,06em | uppercase, untuk chip status dan indikator |
| catatan tangan | 20-24px | 700 | normal | font Caveat |

Aturan pemakaian font:

- Judul selalu bobot 800 dengan letter-spacing negatif. Inilah wajah Tuckii yang paling menonjol.
- Caveat untuk catatan sifatnya manusiawi (misal saran singkat di empty state) dan angka di lencana nomor, seperti yang dilakukan Tuckii. Jangan untuk label, data teknis, atau tombol.
- Line-height: judul 1,05 sampai 1,2, isi 1,55. Lebar baris isi maksimal sekitar 70 karakter (`max-width: 34em` yang sudah ada).
- Huruf kapital semua hanya untuk label status seperti "DATA CONTOH". Jangan untuk judul bagian.

## Border, bayangan, radius

Dua tingkat perlakuan, dan ini inti desainnya.

| | Tenang (default) | Tegas (terbatas) |
|---|---|---|
| Border | 1px `garis` untuk kartu, 1px `redup` untuk input (kontras 3:1), atau warna status | 2px `tinta` (Tuckii memakai 2-2,5px) |
| Bayangan | tidak ada | keras: offset Npx, blur 0 |
| Dipakai untuk | kartu biasa, item daftar, tab, input, tabel, pill | lihat daftar izin di bawah |

Bayangan keras mengikuti pola Tuckii (warna bayangan bisa tinta atau kuning, lihat bagian Tombol):

- `--shadow-press: 3px 3px 0 ...` untuk tombol dan kontrol yang bisa ditekan.
- `--shadow-lift: 4px 4px 0 ...` untuk blok hasil prompt dan kartu aksi utama. Di desktop boleh 6px seperti Tuckii.
- Saat hover, elemen naik 2px dan bayangan membesar jadi 6px. Saat ditekan, elemen turun 2px dan bayangan hilang. Transisi 150ms untuk transform dan box-shadow saja, hanya di perangkat yang punya hover, dan mati total di `prefers-reduced-motion`. Ini persis perilaku tombol Tuckii yang saya ukur.

Radius ikut Tuckii persis. Semua sudut membulat, tidak ada sudut siku sama sekali. Inilah yang membedakan gaya kita dari neo-brutalism klasik yang serba siku.

| Elemen | Radius | Padanan di Tuckii |
|---|---|---|
| tombol, input, kontrol | 10px | `.get-app--header` |
| tombol CTA kecil, kotak nomor langkah | 12px | `.faq-panel-link`, `.step-number` |
| tombol toko, kartu kecil | 14px | `.store-button`, `.pile-card` di mobile |
| kartu umum | 16px | `.pile-card`, `.faq-item`, `.faq-panel` di mobile |
| kartu besar | 20px di mobile, 22px di desktop | `.step-card` |
| label chip dan tag | 6px | `.guide-label` Tuckii |

Aturannya satu: radius bertambah mengikuti ukuran elemen, dari 6px untuk label chip, 10px untuk kontrol, sampai 22px untuk kartu besar. Jangan membuat sudut 0px ala neo-brutalism klasik, dan jangan memakai angka di luar tabel ini.

## Hierarki: elemen mana yang boleh gaya tegas

Boleh memakai border 2px tinta plus bayangan keras:

1. Tombol aksi utama (maksimal satu per layar).
2. Blok hasil prompt dan kartu hasil.
3. Lencana nomor langkah pada layar Generator (lingkaran atau kotak bertepi tinta, warna bergilir dari set kategori, seperti `.question-number` Tuckii).
4. Status peringatan dan bahaya yang menuntut tindakan.

Semua yang lain tetap tenang. Uji cepatnya: dalam satu layar, elemen konten bergaya tegas maksimal 4. Tombol ikon kecil dan baris aksi mengikuti bahasa tombol dan tidak dihitung.

Sidebar memakai panel terang `putih` dengan tepi 2px `tinta`. Item project atau tautan yang aktif memakai gaya kartu bertepi tinta plus bayangan tekan. Pada tema terang tidak ada blok gelap sama sekali; pasangan warna gelap hanya menunggu mode gelap.

## Tombol (palet baru)

| Jenis | Tampilan | Perilaku |
|---|---|---|
| Primary | isi `kuning`, teks `tinta`, border 2px `tinta`, bayangan `3px 3px 0 tinta` | satu per layar. Ini gaya tombol "Unduh" Tuckii |
| Secondary | isi `putih`, teks `tinta`, border 2px `tinta`, bayangan `3px 3px 0 tinta` | aksi pendamping, seperti tombol App Store Tuckii |
| Solid kuat | isi `tinta`, teks `putih`, border 2px `tinta`, bayangan `3px 3px 0 kuning` | satu aksi puncak di layar atau blok kontras, seperti tombol Google Play Tuckii |
| Ghost | tanpa border dan bayangan, teks `tinta` bergaris bawah | aksi tersier, "Batal" |
| Destructive | isi `stempel`, teks `putih`, bayangan `3px 3px 0 tinta` | hapus, selalu dengan konfirmasi |

- Tombol **Tambah character** (baris tambah di Bahan project) memakai gaya primary kuning seperti **Buat prompt**, dan otomatis menjadi disabled kuning redup saat semua character sudah terpilih (keputusan pemilik, 4 Des 2026). Ini pengecualian yang disetujui pemilik dari aturan "maksimal satu primary per layar".
- Tombol **Susun dengan AI** bersifat opsional dan selalu memakai gaya secondary, sejajar dengan **Buat prompt**. Tanpa kunci API atau tanpa internet, tombol ini menampilkan penjelasan singkat di bawahnya dan **Buat prompt** tetap berjalan offline. Hasil AI ditandai pil "Disusun AI" dan tetap wajib diperiksa pengguna.
- Label kata kerja spesifik: "Buat prompt", "Salin prompt", "Simpan draf". Bukan "Submit", "OK".
- Tinggi minimum 44px, area tap minimum 44x44px.
- State wajib: hover (naik 2px), focus (outline 3px `tinta` dengan offset 3px; di area gelap pakai `di-atas-gelap`), active (turun 2px, bayangan hilang), disabled (opacity 0,5), loading (spinner, lebar tidak berubah).

## Form dan kontrol (tanpa tampilan bawaan browser)

- Dropdown dibuat sendiri: tombol pemicu bergaya input plus panel listbox dengan keyboard lengkap (panah, Enter, Escape, ketik untuk mencari). Jangan `<select>`.
- Kalender atau pemilih tanggal juga dibuat sendiri bila diperlukan. Jangan `<input type="date">`.
- Checkbox dan radio memakai `appearance: none` dengan gambar sendiri, elemen input aslinya tetap dipertahankan agar aksesibel.
- Pemilih file tetap pola yang sudah ada: input disembunyikan di balik label berbentuk tombol.
- Label di atas input. Pesan error di bawah input menjelaskan cara memperbaiki.

## Aturan teks

- Kalimat biasa, bahasa Indonesia sehari-hari, langsung ke tindakan.
- Anggaran kata per layar: Generator maksimal 140 per kartu langkah (belum termasuk isi prompt hasil generate), Bank maksimal 130, Backup maksimal 160 (termasuk kartu Pembaruan dan Asisten AI).
- Tidak ada paragraf lebih dari 2 kalimat. Penjelasan cara kerja sistem pindahkan ke halaman bantuan.
- Tidak ada baris meta berpemisah titik tengah. Pakai koma atau baris terpisah.
- Tidak ada label berkurung penjelas asal seperti "Character (dari Character Bank)". Cukup "Character".
- Empty state: satu kalimat, satu tombol.
- Larangan gaya tulisan dari standar anti-AI-slop: kata pengembung ("komprehensif", "inovatif", "seamless", "optimal"), "yang mana" atau "di mana" sebagai kata sambung, pola "bukan X, melainkan Y", tanda seru promosi, emoji sebagai penanda daftar.

## Ikon dan gerak

- Ikon Lucide yang sudah ada, stroke 2px, 18px di tombol dan 20px mandiri.
- Tombol "Susun dengan AI" sementara tanpa ikon: paket with-icons-brutal belum punya ikon berbentuk "sparkles/AI". Bila pemilik menyetujui ikon baru yang sesuai tema, tambahkan lebih dulu ke `icons.js` sebelum dipasang di tombol ini.
- Tidak ada animasi masuk saat scroll. Gerak hanya untuk umpan balik tekan, buka-tutup panel, dan toast.
- Yang tidak diambil dari Tuckii: maskot, stiker miring, ilustrasi, foto, teks, dan logo. Karakter aplikasi datang dari tipografi Sora yang tebal, kontras tinta-kertas-kuning, dan ketegasan garis.
- Logo dan ikon launcher memakai bentuk logo milik pemilik (`logo_icon_vidprompt_baru.eps`), tetapi warnanya tunduk pada token: latar putih, karakter kuning, garis tinta. Aturan warna aset lama (limau/pink/rose) dicabut atas keputusan pemilik (3 Des 2026), dan itu berlaku untuk logo serta favicon saja. Ikon antarmuka dari paket with-icons-brutal memakai warna paketnya apa adanya, jangan dipetakan ke token (koreksi pemilik atas RD-33, rilis v1.2.4). Pengecualian satu-satunya: ikon hapus (`trash`, `trash-2`) memakai `stempel` menggantikan kuning paket (RD-35).

## Label chip (status dan indikator)

Gaya ini mengikuti label pada kartu panduan Tuckii, sesuai gambar referensi pemilik (3 Des 2026).

- Bentuk: padding 3px 9px, border 2px `tinta`, radius 6px, teks kapital 11px bobot 800 letter-spacing 0,06em.
- Latar bergantung makna: `chip-hijau` untuk status baik, `chip-kuning` untuk peringatan dan data contoh, `chip-pink` untuk informasi netral. Teks selalu `tinta`.
- Chip hanya untuk label pendek. Bila isinya lebih dari 3 kata, pertimbangkan memindahkannya ke teks biasa.
- `.tag` kecil di form memakai gaya yang sama dengan padding 2px 7px dan font 10px.

## Highlighter

- Blok kuning setinggi sepertiga em di bawah teks (inset box-shadow, teknik `.marker` Tuckii).
- Maksimal satu frasa per layar. Lebih dari satu berarti penekanannya tidak jujur.

## Do dan Don't

**Do**

- Semua warna, font, radius, dan bayangan lewat CSS variable di `:root`.
- Uji di 360, 390, 768, dan 1440px. Screenshot sebelum-sesudah.
- Jalankan `design-contrast.cjs` dan axe-core setiap kali warna atau ukuran teks berubah. Palet baru berarti semua pasangan dihitung ulang.

**Don't**

- Jangan menambah warna, font, radius, atau level bayangan baru tanpa mengubah file ini dulu.
- Jangan memberi border tebal dan bayangan keras pada semua elemen.
- Jangan memakai kontrol bawaan browser dalam bentuk apa pun.
- Jangan meniru aset merek Tuckii (maskot, stiker, ilustrasi, foto, teks, logo).
