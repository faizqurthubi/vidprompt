/* ============================================================================
 * VidPrompt — pengujian UI end-to-end (Playwright + Chromium headless)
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
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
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
  else { failed++; results.push({ name, status: 'FAIL', detail }); console.log('FAIL', name, detail ? '\n     ' + String(detail).slice(0, 500) : ''); }
}
async function step(name, fn) {
  try { await fn(); } catch (e) { ok(name, false, e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e); }
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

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
    await page.waitForSelector('#projectList li');
    return { ctx, page };
  }
  const data = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.__vidprompt.getData())));
  const overflow = (page) => page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, bw: document.body.scrollWidth }));
  async function goNav(page, nav) {
    if (nav === 'backup') {
      const visible = await page.isVisible('.side-link[data-nav="backup"]');
      const inView = visible && (await page.locator('.side-link[data-nav="backup"]').boundingBox()).x >= 0;
      if (!inView) await page.click('[data-action="open-drawer"]');
      await page.click('.side-link[data-nav="backup"]');
    } else {
      await page.click(`.tabs [data-nav="${nav}"]`);
    }
    await sleep(60);
  }

  /* =========================================== A. HP (360×740) ============ */
  console.log('\n== A. Layout & alur di layar HP (360×740) ==');
  {
    const { ctx, page } = await newPage({ width: 360, height: 740 });
    await step('A1 Muat awal: project contoh, banner DATA CONTOH, sidebar tersembunyi', async () => {
      ok('A1a nama project contoh tampil', (await page.textContent('#projectName')) === 'Contoh Video Produk');
      ok('A1b banner DATA CONTOH tampil', await page.isVisible('#sampleBanner'));
      const sidebarBox = await page.locator('#sidebar').boundingBox();
      ok('A1c sidebar di luar layar (drawer) pada HP', sidebarBox && sidebarBox.x + sidebarBox.width <= 1);
      ok('A1d tombol menu tampil', await page.isVisible('[data-action="open-drawer"]'));
    });
    await step('A2 Tidak ada scroll horizontal di semua halaman (HP)', async () => {
      for (const nav of ['generator', 'character', 'products', 'templates', 'history', 'backup']) {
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
    await step('A4 Generator: Buat Prompt dari data contoh (Template A)', async () => {
      await page.click('.tabs [data-nav="generator"]');
      ok('A4a tombol Buat Prompt aktif', await page.isEnabled('#btnGenerate'));
      await page.click('#btnGenerate');
      await page.waitForSelector('#promptPre');
      const pre = await page.textContent('#promptPre');
      ok('A4b hasil dalam fenced block ```text', pre.startsWith('```text\n') && pre.trim().endsWith('```'));
      ok('A4c memuat CHARACTER BIBLE & BAHAN PRODUK', /## CHARACTER BIBLE \(WAJIB, TERKUNCI/.test(pre) && /## BAHAN PRODUK — Celana Jogger Baho/.test(pre));
      const meta = await page.textContent('.meta-row');
      ok('A4d metadata di luar blok: kode project, produk, template', /CONTOH-001/.test(meta) && /Celana Jogger Baho/.test(meta) && /Storyboard Video Produk/.test(meta));
      const d = await data(page);
      ok('A4e riwayat bertambah (1 entri, isDemo=true)', d.projects[0].history.length === 1 && d.projects[0].history[0].isDemo === true);
      const o = await overflow(page);
      ok('A4f tetap tanpa overflow setelah hasil prompt', o.sw <= o.iw, JSON.stringify(o));
    });
    await step('A5 Kedua tombol copy', async () => {
      await page.click('[data-action="copy-full"]');
      await sleep(150);
      const full = await page.evaluate(() => navigator.clipboard.readText());
      ok('A5a Copy Prompt: metadata + fenced block', full.startsWith('Project: Contoh Video Produk (CONTOH-001)') && full.includes('```text\n') && full.includes('Template: Storyboard Video Produk'));
      await page.click('[data-action="copy-content"]');
      await sleep(150);
      const content = await page.evaluate(() => navigator.clipboard.readText());
      ok('A5b Salin Isi Saja: tanpa metadata & fence', !content.startsWith('Project:') && !content.includes('```') && content.includes('## BAHAN PRODUK'));
    });
    await step('A6 Character: terkunci → konfirmasi → batal → buka → ubah → simpan & kunci (log)', async () => {
      await page.click('.tabs [data-nav="character"]');
      ok('A6a label Terkunci & tombol Buka Kunci', (await page.textContent('.card-head .pill')).includes('Terkunci') && await page.isVisible('[data-action="char-unlock"]'));
      ok('A6b field tidak dapat diedit (read-only)', (await page.locator('[data-char]').count()) === 0);
      const logBefore = (await page.locator('.log li').count());
      await page.click('[data-action="char-unlock"]');
      const dlg = await page.textContent('.modal');
      ok('A6c teks konfirmasi persis', dlg.includes('Mengubah character akan mengubah semua prompt baru di project ini. Lanjutkan?'));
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
      ok('A6g perubahan tersimpan & terkunci', d.projects[0].character.fields.name === 'Raka Contoh' && d.projects[0].character.locked === true);
      ok('A6h log bertambah 1 dan menyebut field', (await page.locator('.log li').count()) === logBefore + 1 && /Mengubah: Nama persona atau talent/.test(d.projects[0].character.log[d.projects[0].character.log.length - 1].text));
      ok('A6i log memuat tanggal & waktu', !isNaN(Date.parse(d.projects[0].character.log[0].at)));
      // field kosong ditolak
      await page.click('[data-action="char-unlock"]');
      await page.click('.modal [data-x="ok"]');
      await page.fill('[data-char="traits"]', '');
      await page.click('[data-action="char-save"]');
      await sleep(100);
      ok('A6j field kosong ditolak (tetap mode edit, toast error)', (await page.locator('[data-char]').count()) === 13 && (await page.textContent('.toast:last-child')).includes('belum lengkap'));
      await page.click('[data-action="char-cancel"]');
    });
    await step('A7 Template C (Video Bagian 1) memblokir tanpa storyboard, lalu lolos setelah diisi', async () => {
      await page.click('.tabs [data-nav="generator"]');
      await page.selectOption('[data-gen-template]', { label: 'Prompt Video Bagian 1' });
      await sleep(100);
      ok('A7a Buat Prompt dinonaktifkan tanpa storyboard', !(await page.isEnabled('#btnGenerate')));
      ok('A7b status menunjukkan input kurang: Storyboard', /Input template belum diisi: .*Storyboard/.test(await page.textContent('#genStatus')));
      await page.fill('[data-input="storyboard"]', '0-10 | talent melempar celana, kamera handheld | SFX kain');
      await sleep(100);
      ok('A7c setelah storyboard diisi, tombol aktif', await page.isEnabled('#btnGenerate'));
      await page.click('#btnGenerate');
      await page.waitForSelector('#promptPre');
      const pre = await page.textContent('#promptPre');
      ok('A7d prompt memuat storyboard pengguna & referensi foto "tidak tersedia"', pre.includes('talent melempar celana') && /Foto referensi produk: Tidak tersedia/.test(pre));
    });
    await step('A8 Tambah produk dengan BAHAN kurang → peringatan + tombol Lengkapi BAHAN', async () => {
      await page.click('[data-action="product-new"]');
      await page.fill('[data-pf="name"]', 'Kaos Uji');
      await page.fill('[data-pf="category"]', 'Fashion pria');
      await page.click('[data-action="pf-save"]');
      await sleep(150);
      const d = await data(page);
      ok('A8a produk ditambahkan (2 produk)', d.projects[0].products.length === 2);
      // jadikan aktif lewat dropdown generator
      await page.selectOption('[data-gen-product]', { label: 'Kaos Uji' });
      await sleep(150);
      const d2 = await data(page);
      ok('A8b produk aktif berganti, character tidak berubah', d2.projects[0].activeProductId === d.projects[0].products[1].id && d2.projects[0].character.fields.name === 'Raka Contoh');
      ok('A8c peringatan BAHAN belum lengkap + tombol Lengkapi BAHAN', /BAHAN belum lengkap/.test(await page.textContent('#page')) && await page.isVisible('[data-action="product-edit"]'));
      ok('A8d Buat Prompt dinonaktifkan', !(await page.isEnabled('#btnGenerate')));
      await page.click('[data-action="product-edit"]');
      ok('A8e editor produk terbuka untuk produk aktif', (await page.inputValue('[data-pf="name"]')) === 'Kaos Uji');
      await page.fill('[data-pf="visual"]', 'Hitam; katun; lengan pendek');
      await page.fill('[data-pf="consistency"]', 'Hitam & katun sama di semua shot');
      await page.click('[data-action="pf-marker"][data-key="link"][data-marker="Belum diketahui"]');
      await page.click('[data-action="pf-save"]');
      await sleep(150);
      ok('A8f setelah dilengkapi, Buat Prompt aktif', await page.isEnabled('#btnGenerate'));
    });
    await step('A9 Link tidak valid ditolak saat simpan produk', async () => {
      await page.click('.tabs [data-nav="products"]');
      await page.locator('.item-card', { hasText: 'Kaos Uji' }).locator('[data-action="product-edit"]').click();
      await page.fill('[data-pf="link"]', 'shopee.co.id/kaos-uji');
      await page.click('[data-action="pf-save"]');
      await sleep(150);
      ok('A9 link tanpa http(s) ditolak (modal masih terbuka, toast error)', (await page.locator('.modal').count()) === 1 && /Link tidak valid/.test(await page.textContent('.toast:last-child')));
      await page.click('.modal [data-action="modal-close"]');
    });
    await step('A10 Impor CSV: pratinjau, baris tidak valid dilaporkan, produk lama tetap', async () => {
      await page.click('.tabs [data-nav="products"]');
      await page.click('[data-action="product-csv"]');
      await page.fill('#csvText', 'nama,link,kategori,visual,konsistensi\n"Kaos A, lengan panjang",Belum diketahui,Fashion pria,Hitam,Hitam\nKaos B,link-salah,Fashion pria,Hitam,Hitam\n,Kaos kosong,Fashion,Hitam,Hitam\n');
      await page.click('[data-action="csv-preview"]');
      await sleep(100);
      const prev = await page.textContent('#csvPreview');
      ok('A10a pratinjau: 1 valid, 2 bermasalah', /1 baris valid/.test(prev) && /2 baris bermasalah/.test(prev));
      ok('A10b kesalahan per baris ditampilkan', /Link tidak valid/.test(prev) && /Nama produk kosong/.test(prev));
      await page.click('[data-action="csv-save"]');
      await sleep(150);
      const d = await data(page);
      ok('A10c hanya baris valid tersimpan; produk lama tetap (3 produk)', d.projects[0].products.length === 3 && d.projects[0].products[2].name === 'Kaos A, lengan panjang');
    });
    await step('A11 Template baru tanpa instruksi tetap memuat bagian wajib; hapus template terakhir ditolak', async () => {
      await page.click('.tabs [data-nav="templates"]');
      await page.click('[data-action="template-new"]');
      await page.fill('#tplName', 'Template Uji Kosong');
      await page.click('[data-action="tpl-save"]');
      await sleep(150);
      const card = page.locator('.item-card', { hasText: 'Template Uji Kosong' });
      await card.locator('[data-action="template-activate"]').click();
      await sleep(100);
      await page.click('.tabs [data-nav="generator"]');
      ok('A11a template tanpa instruksi tetap bisa dipakai', await page.isEnabled('#btnGenerate'));
      await page.click('#btnGenerate');
      await page.waitForSelector('#promptPre');
      const pre = await page.textContent('#promptPre');
      ok('A11b prompt tetap memuat CHARACTER BIBLE, BAHAN, dan ATURAN KEJUJURAN', /## CHARACTER BIBLE/.test(pre) && /## BAHAN PRODUK/.test(pre) && /## ATURAN KEJUJURAN \(WAJIB\)/.test(pre));
      await page.click('.tabs [data-nav="templates"]');
      // hapus semua template lain kecuali satu → hapus terakhir ditolak
      const d = await data(page);
      for (let i = 0; i < 5; i++) { await page.locator('.item-card [data-action="template-delete"]').first().click(); await page.click('.modal [data-x="ok"]'); await sleep(80); }
      const before = (await data(page)).projects[0].templates.length;
      await page.locator('.item-card [data-action="template-delete"]').first().click();
      await sleep(150);
      ok('A11c template terakhir tidak bisa dihapus (tanpa dialog hapus, jumlah tetap)', before === 1 && (await page.locator('.modal').count()) === 0 && (await data(page)).projects[0].templates.length === 1 && /Minimal harus ada satu template/.test(await page.textContent('.toast:last-child')));
    });
    await step('A12 Riwayat: snapshot tidak berubah setelah character/produk diubah; bisa dibuka & disalin', async () => {
      await page.click('.tabs [data-nav="history"]');
      const card = page.locator('.cards .item-card', { hasText: 'Celana Jogger Baho' }).filter({ hasText: 'Storyboard Video Produk' }).first();
      const first = await card.textContent();
      ok('A12a riwayat menampilkan produk, template, waktu, badge DATA CONTOH', /Celana Jogger Baho/.test(first) && /Storyboard Video Produk/.test(first) && /DATA CONTOH/.test(first), first);
      const d = await data(page);
      const entry = d.projects[0].history.filter(h => h.productName === 'Celana Jogger Baho' && h.templateName === 'Storyboard Video Produk')[0];
      await card.locator('[data-action="history-open"]').click();
      const pre = await page.textContent('#historyPre');
      ok('A12b snapshot riwayat persis seperti saat dibuat (tidak berubah setelah character/produk diedit)', pre.includes('```text\n' + entry.content + '\n```') && entry.content.includes('Belum diketahui') && !entry.content.includes('Raka Contoh'));
      await page.click('[data-action="history-copy-full"]');
      await sleep(150);
      const clip = await page.evaluate(() => navigator.clipboard.readText());
      ok('A12c riwayat bisa disalin kembali (Copy Prompt)', clip.includes('```text') && clip.includes('Template: Storyboard Video Produk'));
      await page.click('.modal [data-action="modal-close"]');
    });
    await step('A13 Project: buat baru → isi character; duplikat; ganti nama; hapus dengan konfirmasi nama', async () => {
      await page.click('[data-action="open-drawer"]');
      await page.click('[data-action="new-project"]');
      await page.fill('#npName', 'Project Uji Kedua');
      await page.click('[data-action="np-create"]');
      await sleep(150);
      const d = await data(page);
      const act = d.projects.find(p => p.id === d.activeProjectId);
      const sampleP = d.projects.find(p => p.name === 'Contoh Video Produk');
      ok('A13a project baru aktif, 5 template bawaan, character belum dikunci', d.projects.length === 2 && act.name === 'Project Uji Kedua' && act.templates.length === 5 && act.character.locked === false);
      ok('A13b diarahkan ke halaman Character dalam mode isi', (await page.locator('[data-char]').count()) === 13 && /Simpan dan Kunci/.test(await page.textContent('[data-action="char-save"]')));
      ok('A13c data project lama tidak tercampur (produk 0 vs 3)', act.products.length === 0 && sampleP.products.length === 3);
      // duplikat
      await page.click('[data-action="project-settings"]');
      await page.click('[data-action="pj-duplicate"]');
      await sleep(150);
      let d2 = await data(page);
      let act2 = d2.projects.find(p => p.id === d2.activeProjectId);
      ok('A13d duplikat dibuat (3 project) dan aktif', d2.projects.length === 3 && act2.name === 'Project Uji Kedua (salinan)');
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
      ok('A13f konfirmasi hapus menyebut nama project & pengingat backup', dlg.includes('Project Salinan Bernama') && /backup/i.test(dlg));
      await page.click('.modal [data-x="cancel"]');
      await sleep(80);
      ok('A13g batal: project tetap ada', (await data(page)).projects.length === 3);
      await page.click('[data-action="project-settings"]');
      await page.click('[data-action="pj-delete"]');
      await page.click('.modal [data-x="ok"]');
      await sleep(150);
      d2 = await data(page);
      ok('A13h setelah setuju: project terhapus (2 tersisa)', d2.projects.length === 2 && !d2.projects.some(p => p.name === 'Project Salinan Bernama'));
    });
    await step('A14 Backup: export semua (unduhan JSON valid), import salinan, file rusak ditolak', async () => {
      await page.click('[data-action="open-drawer"]');
      await page.click('.side-link[data-nav="backup"]');
      await sleep(100);
      ok('A14a halaman backup menyatakan foto ikut & tidak ada sinkronisasi cloud', /ikut disertakan/i.test(await page.textContent('#page')) && /Tidak ada — belum diimplementasikan/i.test(await page.textContent('#page')));
      ok('A14b status integrasi AI: belum diimplementasikan', /Belum diimplementasikan/i.test(await page.textContent('#page')));
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-action="backup-export"][data-kind="all"]')]);
      const p = await dl.path();
      const backup = JSON.parse(fs.readFileSync(p, 'utf8'));
      ok('A14c file export valid: format, versi, 2 project', backup.format === 'vidprompt-backup' && backup.version === 1 && backup.kind === 'all' && backup.projects.length === 2);
      ok('A14d nama file .json', /\.json$/.test(dl.suggestedFilename()), dl.suggestedFilename());
      // import sebagai salinan
      const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-action="backup-import"][data-kind="all"]')]);
      await fc.setFiles(p);
      await page.waitForSelector('.modal');
      const summary = await page.textContent('.modal');
      ok('A14e ringkasan backup ditampilkan sebelum impor (nama project & jumlah)', summary.includes('Project Uji Kedua') && /produk, \d+ template/.test(summary), summary.slice(0, 300));
      await page.click('[data-action="backup-do-import"]');
      await sleep(200);
      ok('A14f impor salinan: 4 project, tanpa konfirmasi tambahan', (await data(page)).projects.length === 4 && (await page.locator('.modal').count()) === 0);
      // file rusak
      const bad = path.join(__dirname, 'fixtures', 'rusak.json');
      fs.mkdirSync(path.dirname(bad), { recursive: true });
      fs.writeFileSync(bad, '{"format": "bukan", "projects": []}');
      const [fc2] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-action="backup-import"][data-kind="all"]')]);
      await fc2.setFiles(bad);
      await page.waitForSelector('.modal');
      ok('A14g struktur tidak valid ditolak tanpa menghapus data', /Backup ditolak/.test(await page.textContent('.modal')) && (await data(page)).projects.length === 4);
      await page.click('.modal [data-action="modal-close"]');
    });
    await step('A15 Persistensi: data tetap setelah halaman dimuat ulang (tutup/buka)', async () => {
      const before = await data(page);
      await page.reload({ waitUntil: 'load' });
      await page.waitForSelector('#projectList li');
      const after = await data(page);
      const sB = before.projects.find(p => p.name === 'Contoh Video Produk'), sA = after.projects.find(p => p.name === 'Contoh Video Produk');
      ok('A15a jumlah project, riwayat, dan character tetap', after.projects.length === before.projects.length && sA.history.length === sB.history.length && sA.history.length >= 3 && sA.character.fields.name === 'Raka Contoh' && sA.products.length === 3);
    });
    ok('A16 tidak ada error JS di konsol (HP)', errors.length === 0, errors.join(' || '));
    errors.length = 0;
    await ctx.close();
  }

  /* ==================================== B. Desktop/tablet (1280×800) ====== */
  console.log('\n== B. Layout desktop/tablet (1280×800) ==');
  {
    const { ctx, page } = await newPage({ width: 1280, height: 800 });
    await step('B1 Sidebar kiri tampil berisi daftar project; project aktif jelas', async () => {
      const sb = await page.locator('#sidebar').boundingBox();
      ok('B1a sidebar terlihat di kiri', sb && sb.x === 0 && sb.width >= 240);
      ok('B1b satu project aktif ditandai', (await page.locator('.proj-item.active').count()) === 1);
      ok('B1c tombol menu disembunyikan di desktop', !(await page.isVisible('[data-action="open-drawer"]')));
    });
    await step('B2 Tidak ada scroll horizontal di semua halaman (desktop)', async () => {
      for (const nav of ['generator', 'character', 'products', 'templates', 'history', 'backup']) {
        await goNav(page, nav);
        await sleep(60);
        const o = await overflow(page);
        ok(`B2 ${nav}: tanpa overflow`, o.sw <= o.iw && o.bw <= o.iw, JSON.stringify(o));
      }
    });
    await step('B3 Generator dua kolom di desktop & hasil prompt tetap terbaca', async () => {
      await page.click('.tabs [data-nav="generator"]');
      const cols = await page.evaluate(() => getComputedStyle(document.querySelector('.gen-grid')).gridTemplateColumns.split(' ').length);
      ok('B3a grid dua kolom', cols === 2, 'kolom=' + cols);
      await page.click('#btnGenerate');
      await page.waitForSelector('#promptPre');
      const pre = await page.locator('#promptPre').boundingBox();
      ok('B3b blok prompt muat di dalam layar', pre && pre.x + pre.width <= 1280);
    });
    await step('B4 Import project ke target (ganti) meminta konfirmasi tambahan', async () => {
      await goNav(page, 'backup');
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-action="backup-export"][data-kind="project"]')]);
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
      ok('B4b data diganti, jumlah project tetap', (await data(page)).projects.length === 1 && (await page.locator('.modal').count()) === 0);
    });
    ok('B5 tidak ada error JS di konsol (desktop)', errors.length === 0, errors.join(' || '));
    await ctx.close();
  }

  /* ==================================== C. Tablet (820×1180) ============= */
  console.log('\n== C. Layout tablet (820×1180) ==');
  {
    const { ctx, page } = await newPage({ width: 820, height: 1180 });
    await step('C1 Tablet: drawer via tombol menu, tanpa overflow', async () => {
      ok('C1a tombol menu tampil (sidebar jadi drawer)', await page.isVisible('[data-action="open-drawer"]'));
      for (const nav of ['generator', 'character', 'products', 'templates', 'history', 'backup']) {
        await goNav(page, nav);
        await sleep(40);
        const o = await overflow(page);
        ok(`C1 ${nav}: tanpa overflow`, o.sw <= o.iw && o.bw <= o.iw, JSON.stringify(o));
      }
    });
    ok('C2 tidak ada error JS di konsol (tablet)', errors.length === 0, errors.join(' || '));
    await ctx.close();
  }

  await browser.close();
  server.close();
  console.log(`\nRINGKASAN UI: ${passed} lolos, ${failed} gagal`);
  fs.mkdirSync(path.resolve(__dirname, '../../docs'), { recursive: true });
  fs.writeFileSync(path.resolve(__dirname, '../../docs/ui-test-results.json'), JSON.stringify({ ranAt: new Date().toISOString(), passed, failed, results }, null, 2));
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(2); });
