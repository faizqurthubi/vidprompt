---
name: vidprompt
status: draft-v1
reference: https://www.elevateos.com
token_status: proposed
colors:
  canvas: "#F6F4EF"
  surface: "#FFFFFF"
  ink: "#14181F"
  ink-muted: "#5B6270"
  line: "#E3DFD6"
  accent: "#0F5C5A"
  accent-hover: "#0B4745"
  on-accent: "#FFFFFF"
  night: "#0E1A1C"
  on-night: "#F6F4EF"
  success: "#1E7B4F"
  warning: "#9A5B00"
  danger: "#B3261E"
typography:
  ui: "'Plus Jakarta Sans', system-ui, sans-serif"
  prompt: "'JetBrains Mono', ui-monospace, monospace"
  weights: [400, 500, 700]
  scale: { caption: 13px, body: 16px, lead: 20px, h2: 28px, h1: 40px }
rounded: { control: 10px, card: 16px, chip: 999px }
spacing: [4, 8, 12, 16, 24, 32, 48, 64]
---

<!--
  Salinan verbatim dari Google Drive (folder vidprompt, DESIGN.md, id 1kkvOl0Tg-Lq5Vy7DvT5g4LZEzIHKgs0a,
  7653 byte, dibaca 2 Des 2026). Sumber tetap file di Drive; bila berbeda, Drive yang berlaku.
  Satu-satunya perubahan di salinan ini: kalimat Produk diisi dari jawaban pemilik (2 Des 2026):
  "untuk vidprompt alat menyusun prompt video".
-->

# DESIGN.md: vidprompt

Referensi rasa: elevateos.com. Aplikasi yang tenang, terang, percaya diri, seperti lobi hotel yang rapi. Bukan dashboard teknologi yang ramai.

> **Status token.** Isi bagian "Yang diamati dari ElevateOS" berasal dari halaman publik elevateos.com (Oktober 2026). Nilai hex dan font di frontmatter adalah USULAN, bukan hasil ekstraksi CSS ElevateOS. Kalau mau yang persis, jalankan ekstraksi Playwright di bagian paling bawah, lalu ganti nilainya.

## Produk
vidprompt: alat menyusun prompt video.
Satu tugas utama per layar. Pengguna harus tahu apa yang dikerjakan dalam 3 detik.

## Yang diamati dari ElevateOS
- **Satu aplikasi, satu tujuan.** Layar utama aplikasi residen mereka: sapaan ("Good evening, Maya"), satu tile aksi besar paling atas ("Tap to unlock"), lalu tile kecil setara (Packages, Rooftop, Cleaning, Guests), lalu satu kartu agenda ("Tonight").
- **Fotografi dulu, dekorasi nol.** Kartu bukti memakai foto bangunan nyata, lokasi, nama properti, dan satu hasil terukur sebagai judul.
- **Copy konkret.** Kalimat polos, angka spesifik dengan konteks ("3,200 pickups a month. Zero at the desk."), catatan tanggal data ("As of October 2026"), kutipan dengan nama, jabatan, dan tempat.
- **Struktur masalah lalu solusi.** Bagian bernomor 01 sampai 04, judul kalimat lengkap diakhiri titik.
- **Dua CTA saja.** Satu utama ("Book a demo"), satu sekunder ("See pricing"). Logo punya varian putih (di atas gelap) dan berwarna (di atas terang).
- **Kepercayaan di dekat aksi.** Lencana keamanan di sebelah hero, bukan disembunyikan di footer.

## Warna
- Canvas hangat `canvas`, kartu putih `surface`. Teks `ink`; teks pendukung `ink-muted`; garis `line`.
- Satu aksen saja: `accent`. Dipakai untuk aksi utama, link aktif, dan fokus. Tidak untuk dekorasi.
- `night` hanya untuk satu blok kontras per halaman (mis. hero atau pratinjau video), teks `on-night`.
- Warna status (`success`, `warning`, `danger`) selalu disertai ikon atau teks. Warna saja tidak cukup.
- Kontras: teks normal min 4.5:1, teks besar dan batas komponen min 3:1. Verifikasi dengan Playwright, jangan percaya angka di sini.
- Dilarang: gradient ungu-biru, gradient pada teks, glow, lebih dari satu aksen.

## Tipografi
- `ui` untuk semua antarmuka. `prompt` (monospace) HANYA untuk teks prompt, kode, dan nilai teknis. Alasannya fungsional: pengguna membaca dan menyalin teks itu.
- Hanya bobot 400, 500, 700. Judul 700, label 500, isi 400.
- Skala: caption 13, body 16, lead 20, h2 28, h1 40. Line-height isi 1.5, judul 1.2.
- Lebar baris teks panjang maks 70 karakter. Tidak ada teks isi di bawah 14px.
- Huruf kapital semua hanya untuk label pendek (maks 3 kata), dengan letter-spacing 0.04em.

## Bentuk
- Kontrol (tombol, input, select): radius `control` (10px). Kartu dan tile: radius `card` (16px). Pil penuh (`chip`) hanya untuk status dan tag, TIDAK untuk tombol aksi.
- Satu radius per jenis elemen, di seluruh aplikasi. Tidak ada campuran 4px, 8px, 12px tanpa alasan.
- Bayangan: maks dua level (kartu diam, kartu terangkat). Garis `line` 1px lebih utama daripada bayangan.

## Tombol
| Jenis | Tampilan | Pakai untuk |
|---|---|---|
| Primary | isi `accent`, teks `on-accent`, tinggi 44px, padding 0 20px | Satu aksi utama per layar |
| Secondary | latar `surface`, border 1px `line`, teks `ink` | Aksi pendamping |
| Ghost | tanpa border, teks `accent` | Aksi tersier, "Batal" |
| Destructive | isi `danger`, teks putih | Hapus, selalu dengan konfirmasi |

- Maksimal SATU primary per layar. Dua primary berarti hierarkinya salah.
- Tinggi min 44px dan area tap min 44x44px di mobile.
- State wajib ada dan terlihat berbeda: hover (`accent-hover`), focus (ring 2px `accent` + offset 2px), active, disabled (opacity 0.5 + `cursor: not-allowed`), loading (spinner + teks tetap, lebar tidak berubah).
- Label berupa kata kerja spesifik: "Buat prompt", "Salin prompt", "Simpan draf". Bukan "Submit", "OK", "Klik di sini".
- Tombol selalu terlihat seperti tombol; link selalu terlihat seperti link (bergaris bawah di teks isi).

## Layout dan komponen
- Mobile-first. Satu kolom di 375px, grid tile 2 kolom untuk aksi cepat, maks lebar konten 1120px di desktop.
- Tile aksi (meniru pola ElevateOS): ikon, label, satu baris status. Tile utama lebih besar dari tile lain. Tidak lebih dari satu tile utama per layar.
- Kartu hasil: judul hasil dulu, detail di bawah. Blok prompt memakai `prompt` di atas `canvas`, dengan tombol "Salin prompt" di pojok.
- Form: label di atas input, pesan error di bawah input memakai teks yang menjelaskan cara memperbaiki, bukan hanya "Invalid".
- Empty state: satu kalimat apa yang kosong, satu tombol untuk mengisinya.
- Gerak: 150 sampai 200ms, hanya untuk umpan balik (hover, buka panel). Hormati `prefers-reduced-motion`.

## Suara dan teks UI
- Kalimat polos, kalimat biasa (sentence case), langsung ke tindakan. Bahasa Indonesia sehari-hari.
- Angka hanya yang nyata dan berasal dari data. Tidak ada statistik karangan, tidak ada "10x lebih cepat" tanpa sumber.
- Dilarang: "Next-gen", "AI-powered", "revolusioner", pil "Beta/2.0" tanpa fungsi, emoji sebagai bullet, ikon percikan (sparkle) sebagai logo.

## Do dan Don't
**Do**
- Mulai dari tugas pengguna, bukan dari fitur.
- Pakai token di atas lewat CSS variable. Tidak ada hex yang ditulis langsung di komponen.
- Uji di 375, 768, 1440px, terang dan gelap.

**Don't**
- Jangan menambah warna, font, atau radius baru tanpa mengubah file ini dulu.
- Jangan memakai dekorasi (blob, partikel, gradient mesh) yang tidak membawa informasi.
- Jangan menyembunyikan aksi utama di balik menu.

## Ekstraksi token asli dari ElevateOS (opsional)
Jalankan dengan Playwright Chromium headless di mesin yang punya internet, lalu salin hasilnya ke frontmatter:

```js
// node extract.mjs
import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('https://www.elevateos.com/', { waitUntil: 'networkidle' });
const out = await p.evaluate(() => {
  const pick = (sel) => [...document.querySelectorAll(sel)].slice(0, 12).map(e => {
    const s = getComputedStyle(e);
    return { text: e.textContent.trim().slice(0, 30), color: s.color, bg: s.backgroundColor,
      font: s.fontFamily, size: s.fontSize, weight: s.fontWeight, radius: s.borderRadius,
      height: e.getBoundingClientRect().height };
  });
  const root = getComputedStyle(document.documentElement);
  const vars = [...document.styleSheets].flatMap(ss => { try { return [...ss.cssRules]; } catch { return []; } })
    .filter(r => r.selectorText === ':root').flatMap(r => [...r.style].filter(n => n.startsWith('--')).map(n => [n, root.getPropertyValue(n).trim()]));
  return { buttons: pick('a[href*="demo"], button'), headings: pick('h1, h2, h3'), body: pick('p'), vars };
});
console.log(JSON.stringify(out, null, 2));
await b.close();
```
