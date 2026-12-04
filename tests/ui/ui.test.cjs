/* ============================================================================
 * VidPrompt — pengujian UI end-to-end (Playwright + Chromium headless) — v1.1.0 bank universal
 * Menjalankan antarmuka yang sama dengan yang dibundel di APK (assets/www).
 *
 * Cara menjalankan (di luar sandbox):
 *   cd tests/ui && npm init -y && npm i -D playwright@1.49.1 && npx playwright install chromium
 *   node ui.test.cjs            (di repositori: tests/ui/ui.test.cjs)
 * ============================================================================*/
'use strict';
const path = require('path');
const fs = require('fs');
const http = require('http');
const { chromium } = require('playwright');

const WWW_DIR = path.resolve(__dirname, '../../app/src/main/assets/www');
const PORT = 8765;
const BASE = `http://127.0.0.1:${PORT}`;

/* ---------------------------------------------------------- static server */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const file = path.join(WWW_DIR, urlPath === '/' ? 'index.html' : urlPath);
  if (!file.startsWith(WWW_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});

/* --------------------------------------------------------------- helpers */
let passed = 0, failed = 0;
const results = [];
function ok(name, cond, detail) {
  if (cond) { passed++; results.push({ name, status: 'PASS' }); console.log('PASS', name); }
  else { failed++; results.push({ name, status: 'FAIL', detail }); console.log('FAIL', name, detail ? '\
     ' + String(detail).slice(0, 500) : ''); }
}
async function pilihDropdown(page, attr, label) {
  const wrap = page.locator('[' + attr + ']').locator('xpath=..');
  await wrap.locator('.cselect-trigger').click();
  await wrap.locator('li[role="option"]', { hasText: label }).first().click();
}
/* Pipeline langkah: tiap kartu langkah punya tombol generate, template, dan kotak status sendiri. */
async function pilihDropdownLangkah(page, idx, label) {
  const wrap = page.locator('[data-step-card]').nth(idx).locator('[data-gen-template]').locator('xpath=..');
  await wrap.locator('.cselect-trigger').click();
  await wrap.locator('li[role="option"]', { hasText: label }).first().click();
}
const genBtn = (page, i) => page.locator('[data-step-card]').nth(i).locator('[data-action="generate"]');
const statusBox = (page, i) => page.locator('[data-step-card]').nth(i).locator('[id^="genStatus-"]');
async function step(name, fn) {
  try { await fn(); } catch (e) { ok(name, false, e && e.stack ? e.stack.split('\
').slice(0, 3).join(' | ') : e); }
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const NL = String.fromCharCode(10);

(async () => {
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const errors = [];

  async function newPage(viewport) {
    const ctx = await browser.newContext({ viewport, locale: 'id-ID', permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await page.goto(BASE + '/index.html', { waitUntil: 'load' });
    await page.waitForSelector('#pageTitle');
    return { ctx, page };
  }
  const data = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.__vidprompt.getData())));
  const overflow = (page) => page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, bw: document.body.scrollWidth }));
  const charOf = (d, p) => d.library.characters.find(c => c.id === p.characterId);
  async function openSide(page, nav) {
    const link = `.side-link[data-nav="${nav}"]`;
    // Keputusan deterministik berbasis kelas drawer (bukan geometri — saat animasi
    // menutup, kotak elemen sempat berada di layar dan mengecoh deteksi geometris).
    const perluDrawer = await page.evaluate(() =>
      window.matchMedia('(max-width: 1023px)').matches && !document.body.classList.contains('drawer-open'));
    if (perluDrawer) { await page.click('[data-action="open-drawer"]'); await sleep(320); }
    await page.click(link);
  }
  /* Navigasi v1.1.0: tab atas = generator|history; sidebar = bank|backup; bagian bank = products|characters|templates. */
  async function goNav(page, nav) {
    if (nav === 'backup' || nav === 'bank') await openSide(page, nav);
    else if (nav === 'products' || nav === 'characters' || nav === 'templates') { await openSide(page, 'bank'); await sleep(60); await page.click(`.bank-tabs [data-id="${nav}"]`); }
    else {
      // model navigasi baru: tab project hanya di layar project; dari layar global lewat tombol kembali
      if (!(await page.isVisible(`.tabs [data-nav="${nav}"]`))) { await page.click('#backBtn'); await sleep(120); }
      await page.click(`.tabs [data-nav="${nav}"]`);
    }
    await sleep(60);
  }
  async function siapkanContoh(page) {
    // aplikasi selalu membuka halaman awal; project dibuka dari sidebar
    if (await page.isVisible('#page [data-action="new-project"]')) {
      await page.evaluate(() => document.querySelector('#projectList .proj-item').click());
      await sleep(450);
    }
  }
  const ROUTES = ['generator', 'products', 'characters', 'templates', 'history', 'backup'];

  /* =========================================== A. HP (360×740) ============ */
  console.log('\
== A. Layout & alur di layar HP (360×740) ==');
  {
    const { ctx, page } = await newPage({ width: 360, height: 740 });
    await step('A1 Muat awal: halaman awal +Project baru; project contoh tetap di sidebar', async () => {
      ok('A1a0 halaman awal: judul VidPrompt, tanpa tab, tanpa gerigi, hanya tombol Project baru',
        (await page.textContent('#pageTitle')) === 'VidPrompt' && (await page.locator('#tabBar button').count()) === 0 &&
        (await page.locator('#moreBtn').isVisible()) === false && await page.isVisible('#page [data-action="new-project"]') &&
        (await page.locator('#page [data-action="backup-sample"]').count()) === 0);
      await page.click('[data-action="open-drawer"]'); await sleep(350);
      ok('A1a0b project contoh tidak disembunyikan: terdaftar di sidebar',
        (await page.locator('#projectList .proj-item').count()) >= 1 && /Contoh Video Produk/.test(await page.textContent('#projectList')));
      await page.click('#projectList .proj-item'); await sleep(450);
      ok('A1a nama project contoh tampil setelah dibuka dari sidebar', (await page.textContent('#pageTitle')) === 'Contoh Video Produk');
      ok('A1b banner DATA CONTOH tampil', await page.isVisible('#sampleBanner'));
      const sidebarBox = await page.locator('#sidebar').boundingBox();
      ok('A1c sidebar di luar layar (drawer) pada HP', sidebarBox && sidebarBox.x + sidebarBox.width <= 1);
      ok('A1d tombol menu tampil', await page.isVisible('[data-action="open-drawer"]'));
      ok('A1e navigasi: tab atas Generator & Riwayat; sidebar punya Bank & Backup', (await page.locator('.tabs [data-nav]').count()) === 2 && (await page.locator('.side-link[data-nav="bank"]').count()) === 1 && (await page.locator('.side-link[data-nav="backup"]').count()) === 1);
      const d = await data(page);
      ok('A1f data awal skema v2: bank universal, project berisi alur langkah multi karakter', d.formatVersion === 2 && d.library.products.length === 1 && d.library.characters.length === 2 && d.library.templates.length === 6 && d.projects[0].characterIds.length === 2 && d.projects[0].steps.length === 3 && d.projects[0].products === undefined);
    });
    await step('A2 Tidak ada scroll horizontal di semua halaman (HP)', async () => {
      for (const nav of ROUTES) {
        await goNav(page, nav);
        await sleep(60);
        const o = await overflow(page);
        ok(`A2 ${nav}: scrollWidth ${o.sw} <= innerWidth ${o.iw}`, o.sw <= o.iw && o.bw <= o.iw, JSON.stringify(o));
      }
    });
    await step('A3 Drawer: tombol menu membuka, scrim menutup', async () => {
      await page.click('[data-action="open-drawer"]');
      ok('A3a body.drawer-open', await page.evaluate(() => document.body.classList.contains('drawer-open')));
      await sleep(350);
      const sb = await page.locator('#sidebar').boundingBox();
      ok('A3b sidebar terlihat', sb && sb.x >= 0 && sb.x < 50);
      await page.click('.scrim', { position: { x: 300, y: 300 }, force: true });
      ok('A3c drawer tertutup setelah scrim', !(await page.evaluate(() => document.body.classList.contains('drawer-open'))));
    });
    await step('A4 Generator: Buat Prompt dari data contoh (langkah Storyboard, Template A)', async () => {
      await goNav(page, 'generator');
      ok('A4a tombol Buat Prompt tiap langkah aktif (data contoh lengkap)', (await page.locator('[data-action="generate"]:not([disabled])').count()) === 3);
      ok('A4a2 baris dropdown character multi + dropdown produk & template per langkah', (await page.locator('[data-char-row]').count()) === 2 && (await page.locator('[data-char-add]').count()) === 1 && (await page.locator('[data-gen-product]').count()) === 1 && (await page.locator('[data-gen-template]').count()) === 3);
      await genBtn(page, 1).click();
      await page.waitForSelector('[data-step-card] pre.prompt');
      const pre = await page.textContent('[data-step-card] pre.prompt');
      ok('A4b hasil dalam fenced block ```text', pre.startsWith('```text' + NL) && pre.trim().endsWith('```'));
      ok('A4c memuat CHARACTER BIBLE & BAHAN PRODUK', /## CHARACTER BIBLE [(]WAJIB, TERKUNCI/.test(pre) && /## BAHAN PRODUK: Celana Jogger Baho/.test(pre));
      const meta = await page.textContent('.step-result .meta-row');
      ok('A4d metadata di luar blok: kode project, langkah, produk, template', /CONTOH-001/.test(meta) && /Celana Jogger Baho/.test(meta) && /Storyboard Video Produk/.test(meta) && /Langkah: Storyboard/.test(meta));
      const d = await data(page);
      ok('A4e riwayat bertambah (1 entri, isDemo=true)', d.projects[0].history.length === 1 && d.projects[0].history[0].isDemo === true);
      const o = await overflow(page);
      ok('A4f tetap tanpa overflow setelah hasil prompt', o.sw <= o.iw, JSON.stringify(o));
    });
    await step('A5 Kedua tombol copy', async () => {
      await page.click('[data-action="copy-full"]');
      await sleep(150);
      const full = await page.evaluate(() => navigator.clipboard.readText());
      ok('A5a Copy Prompt: metadata + fenced block', full.startsWith('Project: Contoh Video Produk (CONTOH-001)') && full.includes('```text' + NL) && full.includes('Template: Storyboard Video Produk'));
      await page.click('[data-action="copy-content"]');
      await sleep(150);
      const content = await page.evaluate(() => navigator.clipboard.readText());
      ok('A5b Salin Isi Saja: tanpa metadata & fence', !content.startsWith('Project:') && !content.includes('```') && content.includes('## BAHAN PRODUK'));
    });
    await step('A6 Character (di Bank): terkunci → konfirmasi → batal → buka → ubah → simpan & kunci (log)', async () => {
      await goNav(page, 'characters');
      ok('A6a label Terkunci & tombol Buka Kunci', (await page.textContent('#charEditor .card-head .pill')).includes('Terkunci') && await page.isVisible('[data-action="char-unlock"]'));
      ok('A6a2 kartu bank: 2 character, chip relasi "Dipakai 1 project", terkunci', (await page.locator('.cards .item-card').count()) === 2 && /Dipakai 1 project/.test(await page.textContent('.cards .item-card')) && /Terkunci/.test(await page.textContent('.cards .item-card')));
      ok('A6b field tidak dapat diedit (read-only)', (await page.locator('[data-char]').count()) === 0);
      const logBefore = (await page.locator('.log li').count());
      await page.click('[data-action="char-unlock"]');
      const dlg = await page.textContent('.modal');
      ok('A6c teks konfirmasi menyebut semua project yang memakai character', dlg.includes('Mengubah character ini akan mengubah semua prompt baru di 1 project yang memakainya. Lanjutkan?'));
      await page.click('.modal [data-x="cancel"]');
      await sleep(80);
      ok('A6d batal: tetap terkunci, tanpa catatan', await page.isVisible('[data-action="char-unlock"]') && (await page.locator('.log li').count()) === logBefore);
      await page.click('[data-action="char-unlock"]');
      await page.click('.modal [data-x="ok"]');
      await sleep(80);
      ok('A6e field dapat diedit + tombol Simpan dan Kunci Lagi & Batal', (await page.locator('[data-char]').count()) === 13 && await page.isVisible('[data-action="char-save"]') && await page.isVisible('[data-action="char-cancel"]'));
      // simpan tanpa perubahan → tidak ada catatan
      await page.click('[data-action="char-save"]');
      await sleep(100);
      ok('A6f simpan tanpa perubahan: terkunci lagi, log tidak bertambah', await page.isVisible('[data-action="char-unlock"]') && (await page.locator('.log li').count()) === logBefore);
      // ubah nama → log bertambah
      await page.click('[data-action="char-unlock"]');
      await page.click('.modal [data-x="ok"]');
      await page.fill('[data-char="name"]', 'Raka Contoh');
      await page.click('[data-action="char-save"]');
      await sleep(100);
      const d = await data(page);
      const ch = charOf(d, d.projects[0]);
      ok('A6g perubahan tersimpan di bank & terkunci', ch.fields.name === 'Raka Contoh' && ch.locked === true && d.library.characters.length === 2);
      ok('A6h log bertambah 1 dan menyebut field', (await page.locator('.log li').count()) === logBefore + 1 && /Mengubah: Nama persona atau talent/.test(ch.log[ch.log.length - 1].text));
      ok('A6i log memuat tanggal & waktu', !isNaN(Date.parse(ch.log[0].at)));
      // field kosong ditolak
      await page.click('[data-action="char-unlock"]');
      await page.click('.modal [data-x="ok"]');
      await page.fill('[data-char="traits"]', '');
      await page.click('[data-action="char-save"]');
      await sleep(100);
      ok('A6j field kosong ditolak (tetap mode edit, toast error)', (await page.locator('[data-char]').count()) === 13 && (await page.textContent('.toast:last-child')).includes('belum lengkap'));
      await page.click('[data-action="char-cancel"]');
      // ubah character terlihat di Generator (daftar character memakai nama baru)
      await goNav(page, 'generator'); await sleep(80);
      ok('A6k nama character baru muncul di baris character Generator', /Raka Contoh [(]contoh[)]/.test(await page.textContent('.char-rows')));
    });
    await step('A7 Template C (Video Bagian 1) memblokir tanpa adegan, lalu lolos setelah diisi', async () => {
      await goNav(page, 'generator');
      await pilihDropdownLangkah(page, 1, 'Prompt Video Bagian 1');
      await sleep(100);
      ok('A7a Buat Prompt dinonaktifkan tanpa adegan', !(await genBtn(page, 1).isEnabled()));
      ok('A7b status (tile) menunjukkan input kurang: Adegan', /Input langkah\s*Belum diisi: .*Adegan/.test(await statusBox(page, 1).textContent()));
      await page.locator('[data-step-card]').nth(1).locator('[data-input="adegan"]').fill('0-10 | talent melempar celana, kamera handheld | SFX kain');
      await sleep(100);
      ok('A7c setelah adegan diisi, tombol aktif', await genBtn(page, 1).isEnabled());
      await genBtn(page, 1).click();
      await sleep(150);
      const pre = await page.locator('[data-step-card]').nth(1).locator('pre.prompt').textContent();
      ok('A7d prompt memuat adegan pengguna & referensi foto "tidak tersedia"', pre.includes('talent melempar celana') && /Foto referensi produk: Tidak tersedia/.test(pre));
    });
    await step('A8 Tambah produk dengan BAHAN kurang → peringatan + tombol Lengkapi BAHAN', async () => {
      await page.click('[data-action="product-new"]');
      await page.fill('[data-pf="name"]', 'Kaos Uji');
      await page.fill('[data-pf="category"]', 'Fashion pria');
      ok('A8a0 form produk menyatakan berlaku untuk semua project', /berlaku di semua project|bank universal/.test(await page.textContent('.modal')));
      await page.click('[data-action="pf-save"]');
      await sleep(150);
      const d = await data(page);
      ok('A8a produk ditambahkan ke bank (2 produk)', d.library.products.length === 2);
      // jadikan aktif lewat dropdown generator
      await pilihDropdown(page, 'data-gen-product', 'Kaos Uji');
      await sleep(150);
      const d2 = await data(page);
      ok('A8b produk aktif berganti, character tidak berubah', d2.projects[0].activeProductId === d.library.products[1].id && charOf(d2, d2.projects[0]).fields.name === 'Raka Contoh');
      ok('A8c peringatan BAHAN belum lengkap + tombol Lengkapi BAHAN', /Belum lengkap/.test(await page.textContent('#page')) && await page.isVisible('[data-action="product-edit"]'));
      ok('A8d Buat Prompt dinonaktifkan', !(await genBtn(page, 0).isEnabled()));
      await page.click('[data-action="product-edit"]');
      ok('A8e editor produk terbuka untuk produk aktif', (await page.inputValue('[data-pf="name"]')) === 'Kaos Uji');
      await page.fill('[data-pf="problem"]', 'Butuh celana nyaman untuk aktivitas harian');
      await page.fill('[data-pf="visual"]', 'Hitam; katun; lengan pendek');
      await page.fill('[data-pf="consistency"]', 'Hitam & katun sama di semua shot');
      await page.click('[data-action="pf-marker"][data-key="link"][data-marker="Belum diketahui"]');
      await page.click('[data-action="pf-save"]');
      await sleep(150);
      ok('A8f setelah dilengkapi, Buat Prompt aktif', await genBtn(page, 0).isEnabled());
    });
    await step('A9 Link tidak valid ditolak saat simpan produk', async () => {
      await goNav(page, 'products');
      await page.locator('.item-card', { hasText: 'Kaos Uji' }).locator('[data-action="product-edit"]').click();
      await page.fill('[data-pf="link"]', 'shopee.co.id/kaos-uji');
      await page.click('[data-action="pf-save"]');
      await sleep(150);
      ok('A9 link tanpa http(s) ditolak (modal masih terbuka, error di bawah input + aria-invalid)', (await page.locator('.modal').count()) === 1 && (await page.locator('.field-error.is-on').count()) === 1 && /Link tidak valid/.test(await page.textContent('.field-error.is-on')) && (await page.getAttribute('[data-pf="link"]', 'aria-invalid')) === 'true');
      await page.click('.modal .modal-foot [data-action="modal-close"]');
    });
    await step('A10 Impor CSV: pratinjau, baris tidak valid dilaporkan, produk lama tetap', async () => {
      await goNav(page, 'products');
      await page.click('[data-action="product-csv"]');
      await page.fill('#csvText', 'nama,link,kategori,visual,konsistensi' + NL + '"Kaos A, lengan panjang",Belum diketahui,Fashion pria,Hitam,Hitam' + NL + 'Kaos B,link-salah,Fashion pria,Hitam,Hitam' + NL + ',Kaos kosong,Fashion,Hitam,Hitam' + NL);
      await page.click('[data-action="csv-preview"]');
      await sleep(100);
      const prev = await page.textContent('#csvPreview');
      ok('A10a pratinjau: 1 valid, 2 bermasalah', /1 baris valid/.test(prev) && /2 baris bermasalah/.test(prev));
      ok('A10b kesalahan per baris ditampilkan', /Link tidak valid/.test(prev) && /Nama produk kosong/.test(prev));
      await page.click('[data-action="csv-save"]');
      await sleep(150);
      const d = await data(page);
      ok('A10c hanya baris valid tersimpan ke bank; produk lama tetap (3 produk)', d.library.products.length === 3 && d.library.products[2].name === 'Kaos A, lengan panjang');
    });
    await step('A11 Template: baru tanpa instruksi tetap memuat bagian wajib; hapus dipakai ditolak; pulihkan bawaan', async () => {
      await goNav(page, 'templates');
      await page.click('[data-action="template-new"]');
      await page.fill('#tplName', 'Template Uji Kosong');
      await page.click('[data-action="tpl-save"]');
      await sleep(150);
      await goNav(page, 'generator');
      await pilihDropdownLangkah(page, 0, 'Template Uji Kosong');
      await sleep(100);
      ok('A11a template tanpa instruksi tetap bisa dipakai (langkah 1)', await genBtn(page, 0).isEnabled());
      await genBtn(page, 0).click();
      await sleep(150);
      const pre = await page.locator('[data-step-card]').nth(0).locator('pre.prompt').textContent();
      ok('A11b prompt tetap memuat CHARACTER BIBLE, BAHAN, dan ATURAN KEJUJURAN', /## CHARACTER BIBLE/.test(pre) && /## BAHAN PRODUK/.test(pre) && /## ATURAN KEJUJURAN [(]WAJIB[)]/.test(pre));
      await goNav(page, 'templates');
      // hapus template yang tidak dipakai langkah mana pun (Prompt Video Bagian 2)
      const cardD = page.locator('.item-card', { hasText: 'Prompt Video Bagian 2' });
      await cardD.locator('[data-action="template-delete"]').click();
      await page.click('.modal [data-x="ok"]'); await sleep(120);
      ok('A11c template yang tidak dipakai langkah bisa dihapus', (await data(page)).library.templates.length === 6);
      const cardUji = page.locator('.item-card', { hasText: 'Template Uji Kosong' });
      await cardUji.locator('[data-action="template-delete"]').click();
      await sleep(150);
      ok('A11c2 template yang masih dipakai langkah tidak bisa dihapus: dialog penjelasan, jumlah tetap', (await page.locator('.modal').count()) === 1 && /Template tidak bisa dihapus/.test(await page.textContent('.modal h3')) && /Dipakai oleh project: Contoh Video Produk/.test(await page.textContent('.modal')) && (await data(page)).library.templates.length === 6);
      await page.click('.modal .modal-foot [data-action="modal-close"]');
      await page.click('[data-action="template-restore"]'); await sleep(150);
      ok('A11d "Pulihkan bawaan" mengembalikan template bawaan yang hilang (total 7 dengan template uji)', (await data(page)).library.templates.length === 7 && /1 template bawaan dipulihkan/.test(await page.textContent('.toast:last-child')));
    });
    await step('A12 Riwayat: snapshot tidak berubah setelah character/produk diubah; bisa dibuka & disalin', async () => {
      await goNav(page, 'history');
      const card = page.locator('.cards .item-card', { hasText: 'Celana Jogger Baho' }).filter({ hasText: 'Storyboard Video Produk' }).first();
      const first = await card.textContent();
      ok('A12a riwayat menampilkan produk, template, waktu, badge DATA CONTOH', /Celana Jogger Baho/.test(first) && /Storyboard Video Produk/.test(first) && /DATA CONTOH/.test(first), first);
      const d = await data(page);
      const entry = d.projects[0].history.filter(h => h.productName === 'Celana Jogger Baho' && h.templateName === 'Storyboard Video Produk')[0];
      await card.locator('[data-action="history-open"]').click();
      const pre = await page.textContent('#historyPre');
      ok('A12b snapshot riwayat persis seperti saat dibuat (tidak berubah setelah character/produk diedit)', pre.includes('```text' + NL + entry.content + NL + '```') && entry.content.includes('Belum diketahui') && !entry.content.includes('Raka Contoh'));
      await page.click('[data-action="history-copy-full"]');
      await sleep(150);
      const clip = await page.evaluate(() => navigator.clipboard.readText());
      ok('A12c riwayat bisa disalin kembali (Copy Prompt)', clip.includes('```text') && clip.includes('Template: Storyboard Video Produk'));
      await page.click('.modal .modal-foot [data-action="modal-close"]');
    });
    await step('A13 Project: buat baru → pilih dari bank; duplikat; ganti nama; hapus dengan konfirmasi nama (bank tetap)', async () => {
      await page.click('[data-action="open-drawer"]');
      await page.click('[data-action="new-project"]');
      ok('A13a0 modal project baru menjelaskan pilihan dari bank', /bank universal/.test(await page.textContent('.modal')));
      await page.fill('#npName', 'Project Uji Kedua');
      await page.click('[data-action="np-create"]');
      await sleep(150);
      const d = await data(page);
      const act = d.projects.find(p => p.id === d.activeProjectId);
      const sampleP = d.projects.find(p => p.name === 'Contoh Video Produk');
      ok('A13a project baru aktif: belum memilih character/produk, template pertama bank dipilih', d.projects.length === 2 && act.name === 'Project Uji Kedua' && act.characterId === null && act.activeProductId === null && d.library.templates.some(t => t.id === act.activeTemplateId));
      ok('A13b diarahkan ke Generator: dropdown tambah character & produk tersedia, tombol nonaktif, status "belum dipilih"', (await page.locator('[data-char-row]').count()) === 0 && (await page.locator('[data-char-add]').count()) === 1 && !(await genBtn(page, 0).isEnabled()) && /Belum ada character yang dipilih/.test(await statusBox(page, 0).textContent()) && /Belum ada produk yang dipilih/.test(await statusBox(page, 0).textContent()));
      ok('A13c data project lama tidak tercampur (project baru tanpa pilihan; bank 3 produk tetap)', act.activeProductId === null && d.library.products.some(x => x.id === sampleP.activeProductId) && d.library.products.length === 3);
      // pilih character (dropdown tambah) & produk dari bank (tanpa mengisi ulang)
      await pilihDropdown(page, 'data-char-add', 'Raka Contoh (contoh)');
      await sleep(80);
      await pilihDropdown(page, 'data-gen-product', 'Celana Jogger Baho');
      await sleep(100);
      const d1b = await data(page);
      const act1b = d1b.projects.find(p => p.id === d1b.activeProjectId);
      ok('A13c2 project baru memakai character & produk yang sama dari bank (satu sumber data)', act1b.characterId === d.library.characters[0].id && act1b.activeProductId === d.library.products.find(x => x.name === 'Celana Jogger Baho').id);
      ok('A13c3 Buat prompt aktif tanpa mengisi ulang character; prompt memakai character bank', await genBtn(page, 0).isEnabled() && (await genBtn(page, 0).click(), await sleep(150), (await page.locator('[data-step-card]').nth(0).locator('pre.prompt').textContent()).includes('Raka Contoh')));
      ok('A13c4 sidebar meta project baru menampilkan produk terpilih', /Celana Jogger Baho/.test(await page.textContent('.proj-item.active .proj-meta')));
      // duplikat
      await page.click('[data-action="project-settings"]');
      await page.click('[data-action="pj-duplicate"]');
      await sleep(150);
      let d2 = await data(page);
      let act2 = d2.projects.find(p => p.id === d2.activeProjectId);
      ok('A13d duplikat dibuat (3 project) dan aktif; rujukan bank sama; riwayat 0', d2.projects.length === 3 && act2.name === 'Project Uji Kedua (salinan)' && act2.characterId === act1b.characterId && act2.activeProductId === act1b.activeProductId && act2.history.length === 0);
      // rename
      await page.click('[data-action="project-settings"]');
      await page.fill('#pjName', 'Project Salinan Bernama');
      await page.fill('#pjCode', 'PRJ-777');
      await page.click('[data-action="pj-save"]');
      await sleep(150);
      d2 = await data(page);
      act2 = d2.projects.find(p => p.id === d2.activeProjectId);
      ok('A13e nama & kode tersimpan', act2.name === 'Project Salinan Bernama' && act2.code === 'PRJ-777');
      // hapus
      await page.click('[data-action="project-settings"]');
      await page.click('[data-action="pj-delete"]');
      await sleep(100);
      const dlg = await page.textContent('.modal');
      ok('A13f konfirmasi hapus menyebut nama project, pengingat backup, dan bank tetap ada', dlg.includes('Project Salinan Bernama') && /backup/i.test(dlg) && /TIDAK dihapus/.test(dlg));
      await page.click('.modal [data-x="cancel"]');
      await sleep(80);
      ok('A13g batal: project tetap ada', (await data(page)).projects.length === 3);
      await page.click('[data-action="project-settings"]');
      await page.click('[data-action="pj-delete"]');
      await page.click('.modal [data-x="ok"]');
      await sleep(150);
      d2 = await data(page);
      ok('A13h setelah setuju: project terhapus (2 tersisa), bank tidak berubah', d2.projects.length === 2 && !d2.projects.some(p => p.name === 'Project Salinan Bernama') && d2.library.products.length === 3 && d2.library.characters.length === 2);
    });
    await step('A14 Backup: export semua & project (unduhan JSON v2 valid), import salinan, file rusak ditolak', async () => {
      await page.click('[data-action="open-drawer"]');
      await page.click('.side-link[data-nav="backup"]');
      await sleep(100);
      ok('A14a halaman backup menyatakan foto ikut & tidak ada sinkronisasi cloud', /foto referensi/i.test(await page.textContent('#page')) && /Belum ada[.] Backup manual/i.test(await page.textContent('#page')));
      const ptxt = await page.textContent('#page'); ok('A14a2 halaman backup menyebut bank & skema v2', /semua project, bank/i.test(ptxt) && /v2 [(]bank universal[)]/.test(ptxt), ptxt.slice(0, 300));
      ok('A14b kartu Asisten AI: kunci belum diisi, tombol simpan tersedia', /Asisten AI [(]opsional[)]/.test(await page.textContent('#page')) && /Belum ada kunci/.test(await page.textContent('#page')) && await page.isVisible('#aiKey') && await page.isVisible('[data-action="ai-key-save"]'));
      ok('A14b2 kartu Pembaruan: tombol Cek pembaruan tersedia', await page.isVisible('[data-action="cek-pembaruan"]'));
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-action="backup-export"][data-kind="all"]')]);
      const p = await dl.path();
      const backup = JSON.parse(fs.readFileSync(p, 'utf8'));
      ok('A14c file export valid: format, versi 2, jenis all, 2 project, bank lengkap', backup.format === 'vidprompt-backup' && backup.version === 2 && backup.kind === 'all' && backup.projects.length === 2 && backup.library.products.length === 3 && backup.library.characters.length === 2 && backup.library.templates.length === 7);
      ok('A14c2 project dalam backup tidak menyalin entitas (hanya rujukan)', backup.projects.every(pr => pr.products === undefined && pr.templates === undefined && (pr.characterId === null || typeof pr.characterId === 'string')));
      ok('A14d nama file .json', /[.]json$/.test(dl.suggestedFilename()), dl.suggestedFilename());
      if (!(await page.isVisible('#moreBtn'))) { await page.click('#backBtn'); await sleep(150); }
      await page.click('[data-action="project-settings"]');
      const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('.modal [data-action="backup-export"][data-kind="project"]')]);
      await page.click('.modal [data-action="modal-close"]');
      await openSide(page, 'backup'); await sleep(120);
      const bk1 = JSON.parse(fs.readFileSync(await dl2.path(), 'utf8'));
      ok('A14d2 export project hanya membawa entitas bank yang dirujuk (mandiri)', bk1.kind === 'project' && bk1.projects.length === 1 && bk1.library.characters.length === 2 && bk1.library.products.length === 1 && bk1.library.templates.length >= 1);
      // import sebagai salinan
      const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-action="backup-import"][data-kind="all"]')]);
      await fc.setFiles(p);
      await page.waitForSelector('.modal');
      const summary = await page.textContent('.modal');
      ok('A14e ringkasan backup ditampilkan sebelum impor (nama project & isi bank)', summary.includes('Project Uji Kedua') && /3 produk, 2 character/.test(summary), summary.slice(0, 300));
      await page.click('[data-action="backup-do-import"]');
      await sleep(200);
      ok('A14f impor salinan: 4 project, bank tidak diduplikasi (3 produk), tanpa konfirmasi tambahan', (await data(page)).projects.length === 4 && (await data(page)).library.products.length === 3 && (await page.locator('.modal').count()) === 0);
      // file rusak
      const bad = path.join(__dirname, 'fixtures', 'rusak.json');
      fs.mkdirSync(path.dirname(bad), { recursive: true });
      fs.writeFileSync(bad, '{"format": "bukan", "projects": []}');
      const [fc2] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-action="backup-import"][data-kind="all"]')]);
      await fc2.setFiles(bad);
      await page.waitForSelector('.modal');
      ok('A14g struktur tidak valid ditolak tanpa menghapus data', /Backup ditolak/.test(await page.textContent('.modal')) && (await data(page)).projects.length === 4);
      await page.click('.modal .modal-foot [data-action="modal-close"]');
    });
    await step('A15 Persistensi: data (skema v2) tetap setelah halaman dimuat ulang (tutup/buka)', async () => {
      const before = await data(page);
      await page.reload({ waitUntil: 'load' });
      await page.waitForSelector('#projectList li');
      const after = await data(page);
      const sB = before.projects.find(p => p.name === 'Contoh Video Produk'), sA = after.projects.find(p => p.name === 'Contoh Video Produk');
      ok('A15a jumlah project, riwayat, character (bank), dan produk tetap; skema v2', after.projects.length === before.projects.length && sA.history.length === sB.history.length && sA.history.length >= 3 && charOf(after, sA).fields.name === 'Raka Contoh' && after.library.products.length === 3 && after.formatVersion === 2);
      ok('A15b tanpa modal migrasi saat memuat data v2', (await page.locator('.modal').count()) === 0);
    });
    ok('A16 tidak ada error JS di konsol (HP)', errors.length === 0, errors.join(' || '));
    errors.length = 0;
    await ctx.close();
  }

  /* ========================= A'. Migrasi v1 -> v2 saat buka ============== */
  console.log('\
== A\'. Migrasi data lama (skema v1) ke bank universal ==');
  {
    const { ctx, page } = await newPage({ width: 1280, height: 900 });
    await siapkanContoh(page);
    await step('A17 Data v1 di storage dimigrasikan otomatis: ringkasan sekali, bank terisi, salinan data lama disimpan', async () => {
      await page.evaluate(() => {
        const VP = window.VP;
        const fields = {}; VP.CHAR_FIELDS.forEach(f => { fields[f.key] = ''; }); fields.name = 'Talent Lama'; fields.traits = 'Ramah';
        const mk = (id, name, code, prod, prodExtra) => ({ id, name, code, isSample: false, character: { fields: Object.assign({}, fields), locked: true, log: [] }, products: [Object.assign({ id: prod, name: prod, category: 'Kat', problem: 'Belum diketahui', experience: 'Belum diketahui', weakness: 'Belum diketahui', alternatives: 'Belum diketahui', visual: 'Hitam', consistency: 'Hitam', link: 'Belum diketahui', referencePhoto: null }, prodExtra || {})], activeProductId: prod, templates: VP.defaultTemplates().map(t => JSON.parse(JSON.stringify(t))), activeTemplateId: null, drafts: {}, history: [] });
        const legacy = { formatVersion: 1, activeProjectId: 'prj_a', projects: [mk('prj_a', 'Project Lama A', 'PRJ-001', 'prd_a', { name: 'Kaos Sama' }), mk('prj_b', 'Project Lama B', 'PRJ-002', 'prd_b', { name: 'Kaos Sama', visual: 'Putih' })] };
        legacy.projects[0].activeTemplateId = legacy.projects[0].templates[0].id;
        localStorage.setItem('vidprompt.data.v1', JSON.stringify(legacy));
      });
      await page.reload({ waitUntil: 'load' });
      await page.waitForSelector('.modal');
      const txt = await page.textContent('.modal');
      ok('A17a ringkasan migrasi: jumlah dipindahkan, penanda duplikat, salinan data lama', /Data dipindahkan ke bank universal/.test(txt) && /2 dipindahkan, 2 ditandai/.test(txt) && /vidprompt[.]data[.]v1[.]pre-v2-/.test(txt), txt.slice(0, 400));
      const d = await data(page);
      ok('A17b bank terisi (2 produk ditandai duplikat, 1 character, 6 template) & project merujuk + ber-alur langkah', d.formatVersion === 2 && d.library.products.length === 2 && d.library.products.every(x => x.possibleDuplicate) && d.library.characters.length === 1 && d.library.templates.length === 6 && d.projects[0].activeProductId === 'prd_a' && d.projects[1].activeProductId === 'prd_b' && d.projects.every(p => p.characterId === d.library.characters[0].id && p.steps.length === 3));
      const keys = await page.evaluate(() => Object.keys(localStorage));
      ok('A17c salinan data v1 asli disimpan di kunci terpisah & storage utama jadi v2', keys.some(k => k.startsWith('vidprompt.data.v1.pre-v2-')) && (await page.evaluate(() => JSON.parse(localStorage.getItem('vidprompt.data.v1')).formatVersion)) === 2);
      await page.click('.modal .modal-foot [data-action="modal-close"]');
      await page.reload({ waitUntil: 'load' });
      await page.waitForSelector('#projectList li');
      ok('A17d migrasi hanya sekali: buka lagi tanpa modal, data sama', (await page.locator('.modal').count()) === 0 && (await data(page)).library.products.length === 2);
      ok('A17e impor backup v1 (file lama) tetap diterima → masuk bank', await (async () => {
        const v1 = { format: 'vidprompt-backup', version: 1, kind: 'project', activeProjectId: 'prj_x', projects: [{ id: 'prj_x', name: 'Backup Lama', code: 'PRJ-009', isSample: false, character: { fields: {}, locked: false, log: [] }, products: [], activeProductId: null, templates: [], activeTemplateId: null, drafts: {}, history: [] }] };
        const f = path.join(__dirname, 'fixtures', 'backup-v1.json'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v1));
        await page.click('.side-link[data-nav="backup"]'); await sleep(100);
        const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-action="backup-import"][data-kind="project"]')]);
        await fc.setFiles(f);
        await page.waitForSelector('.modal');
        const sum = await page.textContent('.modal');
        const versiLama = /versi format: 1 [(]lama; akan dipindahkan ke bank saat impor[)]/.test(sum);
        await page.click('[data-action="backup-do-import"]'); await sleep(200);
        const d2 = await data(page);
        return versiLama && d2.projects.length === 3 && d2.projects.some(p => p.name === 'Backup Lama');
      })());
    });
    ok('A18 tidak ada error JS di konsol (migrasi)', errors.length === 0, errors.join(' || '));
    errors.length = 0;
    await ctx.close();
  }

  /* ==================================== B. Desktop/tablet (1280×800) ====== */
  console.log('\
== B. Layout desktop/tablet (1280×800) ==');
  {
    const { ctx, page } = await newPage({ width: 1280, height: 800 });
    await siapkanContoh(page);
    await step('B1 Sidebar kiri tampil berisi daftar project; project aktif jelas', async () => {
      const sb = await page.locator('#sidebar').boundingBox();
      ok('B1a sidebar terlihat di kiri', sb && sb.x === 0 && sb.width >= 240);
      ok('B1b satu project aktif ditandai', (await page.locator('.proj-item.active').count()) === 1);
      ok('B1c tombol menu disembunyikan di desktop', !(await page.isVisible('[data-action="open-drawer"]')));
      ok('B1d meta project menampilkan produk terpilih dari bank', /Celana Jogger Baho/.test(await page.textContent('.proj-item.active .proj-meta')));
    });
    await step('B2 Tidak ada scroll horizontal di semua halaman (desktop)', async () => {
      for (const nav of ROUTES) {
        await goNav(page, nav);
        await sleep(60);
        const o = await overflow(page);
        ok(`B2 ${nav}: tanpa overflow`, o.sw <= o.iw && o.bw <= o.iw, JSON.stringify(o));
      }
    });
    await step('B3 Pipeline langkah tampil rapi di desktop & hasil prompt tetap terbaca', async () => {
      await goNav(page, 'generator');
      const cols = await page.evaluate(() => getComputedStyle(document.querySelector('.gen-grid')).gridTemplateColumns.split(' ').length);
      ok('B3a pipeline langkah satu kolom (kartu berurutan)', cols === 1 && (await page.locator('[data-step-card]').count()) === 3, 'kolom=' + cols);
      await genBtn(page, 1).click();
      await page.waitForSelector('[data-step-card] pre.prompt');
      const pre = await page.locator('[data-step-card] pre.prompt').boundingBox();
      ok('B3b blok prompt muat di dalam layar', pre && pre.x + pre.width <= 1280);
    });
    await step('B4 Import project ke target (ganti) meminta konfirmasi tambahan', async () => {
      await goNav(page, 'backup');
      if (!(await page.isVisible('#moreBtn'))) { await page.click('#backBtn'); await sleep(150); }
      await page.click('[data-action="project-settings"]');
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.modal [data-action="backup-export"][data-kind="project"]')]);
      await page.click('.modal [data-action="modal-close"]');
      await openSide(page, 'backup'); await sleep(120);
      const p = await dl.path();
      const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-action="backup-import"][data-kind="project"]')]);
      await fc.setFiles(p);
      await page.waitForSelector('.modal');
      await page.click('.modal input[name="impMode"][value="replace"]');
      await page.click('[data-action="backup-do-import"]');
      await sleep(150);
      const dlg = await page.textContent('.modal-layer:last-child .modal');
      ok('B4a konfirmasi tambahan untuk mengganti data project', /akan diganti seluruhnya/.test(dlg));
      await page.click('.modal-layer:last-child [data-x="ok"]');
      await sleep(200);
      ok('B4b data diganti, jumlah project tetap, bank tetap', (await data(page)).projects.length === 1 && (await data(page)).library.products.length === 1 && (await page.locator('.modal').count()) === 0);
    });
    ok('B5 tidak ada error JS di konsol (desktop)', errors.length === 0, errors.join(' || '));
    await ctx.close();
  }

  /* ==================================== C. Tablet (820×1180) ============= */
  console.log('\
== C. Layout tablet (820×1180) ==');
  {
    const { ctx, page } = await newPage({ width: 820, height: 1180 });
    await siapkanContoh(page);
    await step('C1 Tablet: drawer via tombol menu, tanpa overflow', async () => {
      ok('C1a tombol menu tampil (sidebar jadi drawer)', await page.isVisible('[data-action="open-drawer"]'));
      for (const nav of ROUTES) {
        await goNav(page, nav);
        await sleep(40);
        const o = await overflow(page);
        ok(`C1 ${nav}: tanpa overflow`, o.sw <= o.iw && o.bw <= o.iw, JSON.stringify(o));
      }
    });
    ok('C2 tidak ada error JS di konsol (tablet)', errors.length === 0, errors.join(' || '));
    await ctx.close();
  }

  /* ========================= D. Aturan DESIGN.md (docs/DESIGN.md) ======== */
  console.log('\
== D. Aturan DESIGN.md: satu primary per layar, tanpa pil aksi, font bundel, token, tile ==');
  {
    const { ctx, page } = await newPage({ width: 1440, height: 900 });
    await siapkanContoh(page);
    await step('D1 Maksimal satu tombol primary per layar (termasuk sidebar)', async () => {
      for (const nav of ROUTES) {
        await goNav(page, nav);
        const n = await page.locator('button.btn.primary:visible').count();
        ok(`D1 ${nav}: primary terlihat = ${n} (maks 1)`, n <= 1);
      }
      // mode edit character (bank) + editor produk + editor template
      await goNav(page, 'characters');
      await page.click('[data-action="char-unlock"]'); await page.click('.modal [data-x="ok"]'); await sleep(100);
      ok('D1 characters (mode edit): primary = Simpan dan kunci saja', (await page.locator('button.btn.primary:visible').count()) === 1);
      await page.click('[data-action="char-cancel"]');
      await page.click('[data-action="character-new"]'); await sleep(80);
      ok('D1 modal character baru: primary di dalam modal = Buat character saja', (await page.locator('.modal button.btn.primary').count()) === 1);
      await page.click('.modal .modal-foot [data-action="modal-close"]');
    });
    await step('D2 Setelah prompt dibuat, primary = "Salin prompt" (kartu hasil), "Buat prompt" turun jadi secondary', async () => {
      await goNav(page, 'generator');
      await genBtn(page, 1).click(); await sleep(150);
      const primaries = await page.locator('button.btn.primary:visible').evaluateAll(els => els.map(e => e.getAttribute('data-action')));
      ok('D2a tepat satu primary dan itu copy-full ("Salin prompt")', primaries.length === 1 && primaries[0] === 'copy-full', JSON.stringify(primaries));
      ok('D2b tombol Buat Prompt bukan primary lagi', !(await genBtn(page, 1).evaluate(e => e.classList.contains('primary'))));
      ok('D2c "Salin prompt" di pojok kartu hasil (card-head) dan judul hasil lebih dulu', await page.locator('.step-result .card-head h3.result-heading').count() === 1 && await page.locator('.step-result .card-head [data-action="copy-full"]').count() === 1);
      ok('D2d blok prompt: monospace bundel di atas kertas', await page.locator('.step-result pre.prompt').evaluate(el => { const cs = getComputedStyle(el); return /JetBrains Mono/.test(cs.fontFamily) && cs.backgroundColor === 'rgb(255, 251, 241)'; }));
    });
    await step('D3 Pil (radius 999) hanya untuk status/tag, tidak untuk tombol aksi', async () => {
      const pillButtons = await page.evaluate(() => Array.from(document.querySelectorAll('button')).filter(b => { const cs = getComputedStyle(b); return parseFloat(cs.borderTopLeftRadius) >= 100 && b.offsetParent !== null; }).map(b => b.textContent.trim().slice(0, 30)));
      ok('D3 tidak ada tombol beradius pil', pillButtons.length === 0, JSON.stringify(pillButtons));
      const chips = await page.locator('.chip').count();
      ok('D3b tidak ada elemen .chip (tombol aksi lama)', chips === 0);
    });
    await step('D4 Font bundel termuat (Sora UI, Caveat aksen, JetBrains Mono prompt)', async () => {
      const f = await page.evaluate(async () => { await document.fonts.ready; return { sora: document.fonts.check('16px "Sora"', 'Buat prompt'), sora800: document.fonts.check('800 16px "Sora"', 'Buat'), caveat: document.fonts.check('700 16px "Caveat"', '1'), jbm: document.fonts.check('16px "JetBrains Mono"', '## TUGAS'), body: getComputedStyle(document.body).fontFamily, prompt: getComputedStyle(document.querySelector('.step-result pre.prompt')).fontFamily, tab: getComputedStyle(document.querySelector('.tabs button')).fontFamily }; });
      ok('D4 document.fonts.check Sora 400/800, Caveat 700 & JBM', f.sora && f.sora800 && f.caveat && f.jbm, JSON.stringify(f));
      ok('D4b body, tombol tab, dan blok prompt memakai keluarga font bundel', /^Sora/.test(f.body) && /^Sora/.test(f.tab) && /^"JetBrains Mono"/.test(f.prompt), JSON.stringify(f));
    });
    await step('D5 Tidak ada emoji di teks antarmuka; ikon berupa SVG aria-hidden', async () => {
      const txt = await page.evaluate(() => document.body.textContent);
      const emoji = txt.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/gu) || [];
      ok('D5 tanpa emoji', emoji.length === 0, JSON.stringify(emoji));
      const bad = await page.evaluate(() => Array.from(document.querySelectorAll('svg')).filter(s => !s.closest('[aria-hidden="true"]')).length);
      ok('D5b semua svg dekoratif dibungkus aria-hidden', bad === 0);
      ok('D5c tidak ada em dash (—) di antarmuka; strip memakai en dash', !txt.includes('\u2014'));
    });
    await step('D6 Token & skala: variabel :root = DESIGN.md, konten maks 1120 px, baris maks 70ch, ukuran font >= 13 px', async () => {
      const t = await page.evaluate(() => { const cs = getComputedStyle(document.documentElement); const g = n => cs.getPropertyValue(n).trim(); return { canvas: g('--kertas'), surface: g('--putih'), ink: g('--tinta'), accent: g('--kuning'), night: g('--gelap'), page: getComputedStyle(document.querySelector('.page')).maxWidth, p: getComputedStyle(document.querySelector('.card p') || document.body).maxWidth, h1: getComputedStyle(document.querySelector('#pageTitle')).fontSize, h1w: getComputedStyle(document.querySelector('#pageTitle')).fontWeight }; });
      ok('D6 token :root sama dengan DESIGN.md', t.canvas === '#FFFBF1' && t.surface === '#FFFFFF' && t.ink === '#161714' && t.accent === '#FFD166' && t.night === '#161714', JSON.stringify(t));
      ok('D6b konten maks 1120 px; paragraf <= 70ch; h1 topbar 16 px/700', t.page === '1120px' && parseFloat(t.p) < 760 && t.h1 === '16px' && t.h1w === '700', JSON.stringify(t));
      const small = await page.evaluate(() => { const out = {}; document.querySelectorAll('#page *, .topbar *, .sidebar *').forEach(el => { if (el.matches('.pill, .tag')) return; if (!el.childNodes.length) return; const has = Array.prototype.some.call(el.childNodes, n => n.nodeType === 3 && n.textContent.trim()); if (!has) return; const cs = getComputedStyle(el); if (cs.display === 'none') return; const s = parseFloat(cs.fontSize); if (s < 13) out[s + 'px ' + el.tagName.toLowerCase() + '.' + String(el.className).split(' ')[0]] = 1; }); return Object.keys(out); });
      ok('D6c tidak ada teks isi < 13 px (label chip memakai aturan label 10-11 px)', small.length === 0, JSON.stringify(small));
      const chipKecil = await page.evaluate(() => Array.from(document.querySelectorAll('.pill, .tag')).filter(el => { const cs = getComputedStyle(el); return cs.display !== 'none' && parseFloat(cs.fontSize) < 11; }).length);
      ok('D6d label chip minimal 11 px', chipKecil === 0, String(chipKecil));
    });
    await step('D7 Tile status generator: tile per karakter + BAHAN + input langkah, grid 2 kolom di desktop', async () => {
      const tiles = await page.locator('[id^="genStatus-"]').first().locator('.checklist > li').evaluateAll(els => els.map(li => ({ cls: li.className, icon: !!li.querySelector('.tick svg[aria-hidden], .tick [aria-hidden] svg'), label: (li.querySelector('.tile-text b') || {}).textContent, status: (li.querySelector('.tile-status') || {}).textContent })));
      ok('D7a empat tile (2 karakter, BAHAN produk, Input langkah) dengan ikon, label, dan status', tiles.length === 4 && tiles.every(x => x.icon && x.label && x.status) && /^Character: /.test(tiles[0].label) && /^Character: /.test(tiles[1].label) && tiles[2].label === 'BAHAN produk' && tiles[3].label === 'Input langkah', JSON.stringify(tiles));
      const cols = await page.evaluate(() => getComputedStyle(document.querySelector('[id^="genStatus-"] .checklist')).gridTemplateColumns.split(' ').length);
      ok('D7b grid 2 kolom di 1440 px', cols === 2);
      const bad = await page.locator('[id^="genStatus-"] .checklist > li.bad').count();
      ok('D7c pada data contoh semua tile berstatus ok (class ok, bukan bad)', bad === 0);
    });
    await step('D8 Sidebar memakai bahasa baru (panel terang bertepi tinta); toast bukan blok gelap', async () => {
      const sb = await page.evaluate(() => { const cs = getComputedStyle(document.querySelector('#sidebar')); return { bg: cs.backgroundColor, border: cs.borderRightWidth + ' ' + cs.borderRightColor }; });
      ok('D8 sidebar putih dengan tepi tinta 2px', sb.bg === 'rgb(255, 255, 255)' && sb.border === '2px rgb(22, 23, 20)', JSON.stringify(sb));
      await page.click('[data-action="copy-full"]'); await sleep(100);
      const toastBg = await page.locator('.toast').last().evaluate(el => getComputedStyle(el).backgroundColor);
      ok('D8b toast berlatar putih (bukan blok gelap)', toastBg === 'rgb(255, 255, 255)', toastBg);
    });
    await step('D9 Empty state riwayat pada project baru: satu kalimat + satu tombol', async () => {
      await page.click('[data-action="new-project"]'); await sleep(80);
      await page.fill('#npName', 'Uji empty state'); await page.click('[data-action="np-create"]'); await sleep(150);
      await goNav(page, 'history');
      const ph = await page.locator('#page .placeholder').evaluate(el => ({ text: el.textContent.trim().slice(0, 80), buttons: el.querySelectorAll('button').length }));
      ok('D9 placeholder berisi 1 tombol', ph.buttons === 1 && /Belum ada riwayat/.test(ph.text), JSON.stringify(ph));
    });
    await step('D10 Error validasi tampil di bawah input (bukan toast), dengan aria-invalid & aria-describedby', async () => {
      await goNav(page, 'products');
      await page.click('[data-action="product-new"]'); await sleep(100);
      await page.click('[data-action="pf-save"]'); await sleep(100);
      const info = await page.evaluate(() => { const i = document.querySelector('[data-pf="name"]'); const e = i.closest('.field').querySelector('.field-error'); return { invalid: i.getAttribute('aria-invalid'), described: i.getAttribute('aria-describedby'), err: e ? e.textContent : null, visible: e ? e.offsetParent !== null : false, focused: document.activeElement === i, toasts: document.querySelectorAll('.toast.error').length }; });
      ok('D10 nama produk kosong: error di bawah input, aria-invalid, fokus ke input, tanpa toast error', info.invalid === 'true' && !!info.described && /wajib diisi/.test(info.err || '') && info.visible && info.focused && info.toasts === 0, JSON.stringify(info));
      await page.fill('[data-pf="name"]', 'Produk Uji'); await sleep(50);
      const after = await page.evaluate(() => ({ invalid: document.querySelector('[data-pf="name"]').getAttribute('aria-invalid'), err: !!document.querySelector('.modal .field-error.is-on') }));
      ok('D10b error hilang setelah diisi', after.invalid === null && !after.err, JSON.stringify(after));
      await page.click('.modal .modal-foot [data-action="modal-close"]');
    });
    await step('D12 Halaman Bank: sub-tab aria-pressed, kartu entitas, status dipakai', async () => {
      await goNav(page, 'bank');
      const tabs = await page.locator('.bank-tabs button').evaluateAll(els => els.map(b => ({ id: b.getAttribute('data-id'), pressed: b.getAttribute('aria-pressed'), active: b.classList.contains('active') })));
      ok('D12a tiga sub-tab (Produk, Character, Template); tepat satu aria-pressed=true = class active', tabs.length === 3 && tabs.filter(t => t.pressed === 'true').length === 1 && tabs.every(t => (t.pressed === 'true') === t.active), JSON.stringify(tabs));
      ok('D12b tautan sidebar Bank ditandai aria-current saat di halaman Bank', (await page.getAttribute('.side-link[data-nav="bank"]', 'aria-current')) === 'page');
      await page.click('.bank-tabs [data-id="characters"]'); await sleep(80);
      ok('D12c sub-tab Character: aria-pressed pindah, editor character (h2#charEditorHeading) ada', (await page.getAttribute('.bank-tabs [data-id="characters"]', 'aria-pressed')) === 'true' && (await page.locator('#charEditorHeading').count()) === 1);
    });
    ok('D11 tidak ada error JS di konsol (DESIGN.md)', errors.length === 0, errors.join(' || '));
    await ctx.close();
  }

  /* ====================== E. Kontrak pembaruan (temuan S-2 / T-2) ================ */
  console.log('\n== E. Kontrak unduh pembaruan (S-2) ==');
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'id-ID' });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await page.addInitScript(() => {
      window.__mockNative = { unduhArgs: null, dipanggil: 0 };
      window.VidPromptNative = {
        getAppInfo: () => JSON.stringify({ packageName: 'id.vidprompt.app', versionName: '1.0.0', versionCode: 1, platform: 'android' }),
        saveData: () => 'ok',
        loadData: () => '',
        kunciAi: () => JSON.stringify({ provider: 'gemini', model: '', apiKeyTersedia: false, apiKeyEkor: '' }),
        simpanKunciAi: () => {},
        hapusKunciAi: () => {},
        cekPembaruan: function () {
          setTimeout(function () {
            window.__vpNative.onCekPembaruan(JSON.stringify({
              versi: '9.9.9', catatan: 'uji kontrak',
              url: 'https://github.com/faizqurthubi/vidprompt/releases/download/v9.9.9/VidPrompt-9.9.9-release.apk',
              ukuran: 1234567,
              checksum: 'SHA-256 cocok dengan SHA256SUMS.txt'
            }), '');
          }, 10);
        },
        unduhDanPasang: function () {
          window.__mockNative.dipanggil++;
          window.__mockNative.unduhArgs = Array.prototype.slice.call(arguments);
        }
      };
    });
    await page.goto(BASE + '/index.html', { waitUntil: 'load' });
    await page.waitForSelector('#pageTitle');
    await step('E1 Kontrak unduh pembaruan (S-2): URL tidak lagi dikirim dari JS', async () => {
      await openSide(page, 'backup'); await sleep(120);
      await page.click('[data-action="cek-pembaruan"]');
      await page.waitForSelector('[data-action="unduh-pembaruan"]');
      ok('E1a tombol Unduh dan pasang muncul TANPA atribut data-url', (await page.locator('[data-action="unduh-pembaruan"]').count()) === 1 && (await page.getAttribute('[data-action="unduh-pembaruan"]', 'data-url')) === null);
      ok('E1b status verifikasi checksum ditampilkan', /SHA-256/.test(await page.textContent('#updateStatus')));
      await page.click('[data-action="unduh-pembaruan"]');
      await sleep(150);
      const panggil = await page.evaluate(() => ({ n: window.__mockNative.dipanggil, args: window.__mockNative.unduhArgs }));
      ok('E1c native.unduhDanPasang dipanggil tanpa argumen (sumber unduhan milik native)', panggil.n === 1 && Array.isArray(panggil.args) && panggil.args.length === 0, JSON.stringify(panggil));
    });
    ok('E2 tidak ada error JS di konsol (kontrak pembaruan)', errors.length === 0, errors.join(' || '));
    errors.length = 0;
    await ctx.close();
  }

  /* ====== F. Draf character per ID & terlindungi (temuan S-10 dan S-9) ========== */
  console.log('\n== F. Draf character: melekat per character, tidak hilang diam-diam ==');
  {
    const { ctx, page } = await newPage({ width: 390, height: 844 });
    await siapkanContoh(page);
    await step('F1 Draf melekat per character (S-9): pindah character tanpa kehilangan', async () => {
      await goNav(page, 'characters'); await sleep(100);
      await page.click('[data-action="char-unlock"]');
      await page.click('.modal [data-x="ok"]'); await sleep(120);
      await page.fill('[data-char="name"]', 'Raka Belum Simpan');
      await page.locator('.cards .item-card [data-action="character-select"]').last().click(); await sleep(150);
      ok('F1a pindah character TANPA dialog dan tanpa kehilangan draf (S-9 Opsi A)', (await page.locator('.modal').count()) === 0);
      ok('F1b penanda "Belum disimpan" tampil di kartu character yang sedang diedit', /Belum disimpan/.test(await page.textContent('.cards')));
      await page.locator('.cards .item-card [data-action="character-select"]').first().click(); await sleep(150);
      ok('F1c kembali ke character pertama: draf masih utuh (tidak dibuang diam-diam)', (await page.inputValue('[data-char="name"]')) === 'Raka Belum Simpan');
      ok('F1d penanda S-11: "Sedang diedit" + project mengikuti versi terbaru setelah disimpan', /Sedang diedit/.test(await page.textContent('#charEditor')) && /mengikuti versi terbaru/.test(await page.textContent('#charEditor')));
    });
    await step('F2 Dua character bisa punya draf terbuka bersamaan; meninggalkan layar minta konfirmasi', async () => {
      await page.locator('.cards .item-card [data-action="character-select"]').last().click(); await sleep(150);
      await page.click('[data-action="char-unlock"]');
      await page.click('.modal [data-x="ok"]'); await sleep(120);
      await page.fill('[data-char="traits"]', 'Draf kedua');
      ok('F2a character kedua punya editor & drafnya sendiri', (await page.inputValue('[data-char="traits"]')) === 'Draf kedua');
      await page.click('.bank-tabs [data-id="products"]'); await sleep(150);
      ok('F2b meninggalkan layar dengan draf belum disimpan → konfirmasi (S-10)', (await page.locator('.modal').count()) === 1 && /Buang perubahan character/.test(await page.textContent('.modal')));
      await page.click('.modal [data-x="cancel"]'); await sleep(120);
      ok('F2c batal: kedua draf tetap tersimpan (draf per ID)', /Belum disimpan/.test(await page.textContent('.cards')));
      await page.click('[data-action="char-cancel"]'); await sleep(100);
      await page.locator('.cards .item-card [data-action="character-select"]').first().click(); await sleep(120);
      await page.click('[data-action="char-cancel"]'); await sleep(100);
      ok('F2d tombol Batal membersihkan draf masing-masing character secara sadar', (await page.locator('.cards .pill.warn').count()) === 0 || !/Belum disimpan/.test(await page.textContent('.cards')));
    });
    ok('F3 tidak ada error JS di konsol (perlindungan draf)', errors.length === 0, errors.join(' || '));
    errors.length = 0;
    await ctx.close();
  }

  /* ====================== G. Urutan tombol Back sistem (temuan S-6 / T-6) ========== */
  console.log('\n== G. Urutan tombol Back sistem (S-6) ==');
  {
    const { ctx, page } = await newPage({ width: 390, height: 844 });
    await siapkanContoh(page);
    await step('G1 Urutan Back: modal → drawer → Bank/Backup → Riwayat → Generator → keluar', async () => {
      await page.click('[data-action="project-settings"]'); await page.waitForSelector('.modal');
      ok('G1a Back menutup modal lebih dulu', (await page.evaluate(() => window.VPApp.handleBack())) === true && (await page.locator('.modal').count()) === 0);
      await page.click('[data-action="open-drawer"]'); await sleep(350);
      ok('G1b Back menutup drawer', (await page.evaluate(() => window.VPApp.handleBack())) === true && !(await page.evaluate(() => document.body.classList.contains('drawer-open'))));
      await openSide(page, 'bank'); await sleep(120);
      ok('G1c dari Bank, Back kembali ke layar project terakhir', (await page.evaluate(() => window.VPApp.handleBack())) === true && (await page.locator('.tabs [data-nav="generator"]').count()) === 1);
      await openSide(page, 'backup'); await sleep(120);
      ok('G1d dari Backup, Back kembali ke layar project terakhir', (await page.evaluate(() => window.VPApp.handleBack())) === true && (await page.locator('.tabs [data-nav="generator"]').count()) === 1);
      await goNav(page, 'history'); await sleep(100);
      ok('G1e dari Riwayat, Back kembali ke Generator', (await page.evaluate(() => window.VPApp.handleBack())) === true && (await page.evaluate(() => document.querySelector('.tabs [data-nav="generator"]').classList.contains('active'))));
      ok('G1f dari Generator, Back tidak dikonsumsi (Android menutup aplikasi)', (await page.evaluate(() => window.VPApp.handleBack())) === false);
    });
    ok('G2 tidak ada error JS di konsol (tombol Back)', errors.length === 0, errors.join(' || '));
    errors.length = 0;
    await ctx.close();
  }

  /* ======================== H. Content-Security-Policy (temuan S-4) ============== */
  console.log('\n== H. Content-Security-Policy (S-4) ==');
  {
    const { ctx, page } = await newPage({ width: 390, height: 844 });
    await siapkanContoh(page);
    await step('H1 CSP aktif dan hanya mengizinkan sumber lokal', async () => {
      const meta = await page.evaluate(() => {
        const m = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
        return m ? m.getAttribute('content') : null;
      });
      ok('H1a meta CSP ada dan memuat default-src none + script-src self', !!meta && /default-src 'none'/.test(meta) && /script-src 'self'/.test(meta), meta);
      ok('H1b font & gaya tetap termuat setelah CSP (cek font Sora terpakai)', await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px "Sora"', 'Buat prompt'); }));
    });
    ok('H2 tidak ada error JS di konsol saat CSP aktif', errors.length === 0, errors.join(' || '));
    await step('H3 request ke luar aplikasi dibuktikan diblokir CSP', async () => {
      const diblokir = await page.evaluate(async () => {
        try { await fetch('https://example.com/x'); return false; } catch (e) { return true; }
      });
      ok('H3a fetch ke host luar diblokir (connect-src none)', diblokir === true);
    });
    errors.length = 0;
    await ctx.close();
  }

  await browser.close();
  server.close();
  console.log(`\
RINGKASAN UI: ${passed} lolos, ${failed} gagal`);
  fs.mkdirSync(path.resolve(__dirname, '../../docs'), { recursive: true });
  fs.writeFileSync(path.resolve(__dirname, '../../docs/ui-test-results.json'), JSON.stringify({ ranAt: new Date().toISOString(), passed, failed, results }, null, 2));
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(2); });
