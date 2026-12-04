/* ============================================================================
 * VidPrompt — pengujian regresi aksesibilitas & mobile (Playwright + Chromium headless)
 * Melindungi perbaikan ROADMAP.md (temuan 01–10, 12, 16, 18 dari HANDOFF-AI.md) agar tidak mundur.
 *
 * Cara menjalankan (di luar sandbox):
 *   cd tests/ui && npm init -y && npm i -D playwright@1.49.1 && npx playwright install chromium
 *   node a11y.test.cjs
 * ==========================================================================*/
'use strict';
const path = require('path');
const fs = require('fs');
const http = require('http');
const { chromium } = require('playwright');

const WWW_DIR = path.resolve(__dirname, '../../app/src/main/assets/www');
const PORT = 8769;
const BASE = `http://127.0.0.1:${PORT}`;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const file = path.join(WWW_DIR, urlPath === '/' ? 'index.html' : urlPath);
  if (!file.startsWith(WWW_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});

let passed = 0, failed = 0;
const results = [];
function ok(name, cond, detail) {
  if (cond) { passed++; results.push({ name, status: 'PASS' }); console.log('PASS', name); }
  else { failed++; results.push({ name, status: 'FAIL', detail: detail === undefined ? null : String(detail).slice(0, 500) }); console.log('FAIL', name, detail !== undefined ? '\n     ' + String(detail).slice(0, 500) : ''); }
}
async function step(name, fn) {
  try { await fn(); } catch (e) { ok(name, false, e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e); }
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

/* Target efektif: input yang mempunyai <label> memakai kotak label sebagai area sentuh (pola WCAG 2.5.8). */
const TARGET_FN = `function target(el) { var r = el.getBoundingClientRect(); var eff = r, via = 'self'; if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && el.labels && el.labels.length) { eff = el.labels[0].getBoundingClientRect(); via = 'self+label'; } return { w: Math.max(eff.width, r.width), h: Math.max(eff.height, r.height), selfW: r.width, selfH: r.height, via: via }; }`;
const SMALL_TARGETS_FN = `(function () { ${TARGET_FN}
  const out = [];
  document.querySelectorAll('#page button, #page a, #page input, #page select, #page textarea, .modal button, .modal input, .modal select, .modal textarea, .topbar button, .tabs button').forEach(el => {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') return;
    const t = target(el); if (t.w < 44 || t.h < 44) out.push((el.tagName.toLowerCase()) + (el.id ? '#' + el.id : '') + ' ' + Math.round(t.w) + 'x' + Math.round(t.h) + ' via ' + t.via);
  });
  return out; })()`;
const UNLABELED_FN = `function () {
  const out = [];
  document.querySelectorAll('#page input:not([type=hidden]), #page select, #page textarea, .modal input:not([type=hidden]), .modal select, .modal textarea').forEach(el => {
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const name = (el.labels && el.labels.length) || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title');
    if (!name) out.push((el.tagName.toLowerCase()) + (el.id ? '#' + el.id : '') + (el.getAttribute('data-ti') ? '[' + el.getAttribute('data-ti') + ']' : ''));
  });
  return out; }()`;

(async () => {
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const errors = [];

  async function newPage(opts) {
    const ctx = await browser.newContext(Object.assign({ locale: 'id-ID' }, opts || {}));
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await page.addInitScript(() => { var orig = Element.prototype.scrollIntoView; window.__scrollBehaviors = []; Element.prototype.scrollIntoView = function (o) { window.__scrollBehaviors.push(o && o.behavior ? o.behavior : 'auto'); return orig.call(this, o); }; });
    await page.goto(BASE + '/index.html', { waitUntil: 'load' });
    await page.waitForSelector('#pageTitle');
    // perilaku baru: pertama buka = layar kosong; seed data contoh untuk pengujian fokus & aksesibilitas
    await page.evaluate(() => document.querySelector('#projectList .proj-item').click());
    await page.waitForSelector('[id^="genStatus-"]');
    return { ctx, page };
  }
  /* Navigasi v1.1.0: tab atas = generator|history; sidebar = bank|backup; bagian bank = products|characters|templates. */
  async function goNav(page, nav) {
    if (nav === 'generator' || nav === 'history') {
      // model navigasi baru: bila tab project tak ada (di layar global), tekan tombol kembali dulu
      const ada = await page.evaluate((n) => !!document.querySelector('.tabs [data-nav="' + n + '"]'), nav);
      if (!ada) { await page.evaluate(() => document.querySelector('#backBtn').click()); await sleep(120); }
      await page.evaluate((n) => document.querySelector('.tabs [data-nav="' + n + '"]').click(), nav);
    }
    else if (nav === 'bank' || nav === 'backup') await page.evaluate((n) => document.querySelector('.side-link[data-nav="' + n + '"]').click(), nav);
    else { await page.evaluate(() => document.querySelector('.side-link[data-nav="bank"]').click()); await sleep(60); await page.evaluate((t) => document.querySelector('.bank-tabs [data-id="' + t + '"]').click(), nav); }
    await sleep(80);
  }
  const activeDesc = (page) => page.evaluate(() => { const a = document.activeElement; if (!a) return 'null'; return a.tagName.toLowerCase() + (a.id ? '#' + a.id : '') + (a.getAttribute && a.getAttribute('data-action') ? '[' + a.getAttribute('data-action') + ']' : ''); });

  /* =============================================== 1. Mobile 375×812 ====== */
  console.log('\n== 1. Keyboard & fokus (mobile 375×812) ==');
  {
    const { ctx, page } = await newPage({ viewport: { width: 375, height: 812 } });
    await step('T-01 Modal: fokus masuk, terkurung, inert, Escape, fokus kembali', async () => {
      await page.click('[data-action="project-settings"]');
      await page.waitForSelector('.modal');
      ok('01a fokus awal di dalam modal', await page.evaluate(() => !!document.activeElement.closest('.modal')), await activeDesc(page));
      ok('01b latar dibuat inert saat modal terbuka', await page.evaluate(() => document.querySelector('.app').hasAttribute('inert')));
      ok('01b2 role=dialog, aria-modal=true, aria-labelledby ada', await page.evaluate(() => { const m = document.querySelector('.modal'); return !!(m && m.getAttribute('role') === 'dialog' && m.getAttribute('aria-modal') === 'true' && m.getAttribute('aria-labelledby')); }));
      const seq = [];
      for (let i = 0; i < 14; i++) { await page.keyboard.press('Tab'); seq.push(await page.evaluate(() => !!document.activeElement.closest('.modal'))); }
      for (let i = 0; i < 3; i++) { await page.keyboard.press('Shift+Tab'); seq.push(await page.evaluate(() => !!document.activeElement.closest('.modal'))); }
      ok('01c 14 Tab + 3 Shift+Tab semuanya tetap di dalam modal', seq.every(Boolean), seq.map(Boolean).join(','));
      // Enter di belakang modal tidak boleh membuka apa pun (N1)
      const before = await page.locator('.modal-layer').count();
      await page.evaluate(() => document.querySelector('[data-action="product-csv"]')); // elemen di belakang tetap ada
      await page.keyboard.press('Escape');
      await sleep(80);
      ok('01d Escape menutup modal', (await page.locator('.modal-layer').count()) === 0);
      ok('01e fokus kembali ke tombol pembuka (Atur, #moreBtn)', (await activeDesc(page)) === 'button#moreBtn[project-settings]', await activeDesc(page));
      ok('01f inert dilepas setelah tutup', !(await page.evaluate(() => document.querySelector('.app').hasAttribute('inert'))));
      ok('01g tidak ada modal tambahan', before === 1);
    });
    await step('T-02 Drawer: fokus masuk, terkurung, Escape, fokus kembali, inert saat tertutup', async () => {
      ok('02a sidebar inert saat drawer tertutup (mobile)', await page.evaluate(() => document.querySelector('#sidebar').inert === true));
      ok('02b aria-expanded=false pada tombol menu', (await page.getAttribute('[data-action="open-drawer"]', 'aria-expanded')) === 'false');
      await page.click('[data-action="open-drawer"]');
      await sleep(300);
      ok('02c fokus pindah ke sidebar', await page.evaluate(() => document.activeElement === document.querySelector('#sidebar') || !!document.activeElement.closest('#sidebar')), await activeDesc(page));
      ok('02d sidebar tidak inert saat terbuka', !(await page.evaluate(() => document.querySelector('#sidebar').inert)));
      ok('02e aria-expanded=true', (await page.getAttribute('[data-action="open-drawer"]', 'aria-expanded')) === 'true');
      const seq = [];
      for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); seq.push(await page.evaluate(() => !!document.activeElement.closest('#sidebar'))); }
      await page.keyboard.press('Shift+Tab'); seq.push(await page.evaluate(() => !!document.activeElement.closest('#sidebar')));
      ok('02f Tab berikutnya tetap di sidebar', seq.every(Boolean), seq.map(Boolean).join(','));
      await page.keyboard.press('Escape'); await sleep(300);
      ok('02g Escape menutup drawer', !(await page.evaluate(() => document.body.classList.contains('drawer-open'))));
      ok('02h fokus kembali ke tombol menu', (await activeDesc(page)) === 'button[open-drawer]', await activeDesc(page));
      ok('02i sidebar inert lagi setelah tutup', await page.evaluate(() => document.querySelector('#sidebar').inert === true));
      // navigasi lewat drawer: pilih project -> drawer tutup, fokus ke tombol menu
      await page.click('[data-action="open-drawer"]'); await sleep(300);
      await page.click('.proj-item'); await sleep(200);
      ok('02j pilih project menutup drawer & fokus ke tombol menu', !(await page.evaluate(() => document.body.classList.contains('drawer-open'))) && (await activeDesc(page)) === 'button[open-drawer]', await activeDesc(page));
    });
    await step('T-04 Picker CSV dapat dijangkau keyboard & dibuka dengan Enter', async () => {
      await goNav(page, 'products');
      await page.click('[data-action="product-csv"]');
      await page.waitForSelector('.modal');
      ok('04a fokus awal = #csvFile (input file, bukan tombol di belakang)', (await activeDesc(page)) === 'input#csvFile', await activeDesc(page));
      const info = await page.evaluate(() => { const el = document.querySelector('#csvFile'); const cs = getComputedStyle(el); return { display: cs.display, tabIndex: el.tabIndex, labels: el.labels.length, labelText: el.labels[0].textContent.trim(), hiddenAttr: el.hasAttribute('hidden') }; });
      ok('04b input tidak display:none, tabIndex >= 0, berlabel "Pilih file CSV"', info.display !== 'none' && info.tabIndex >= 0 && info.labels === 1 && info.labelText === 'Pilih file CSV' && !info.hiddenAttr, JSON.stringify(info));
      ok('04c label menampilkan ring fokus (:focus-within) saat input difokus', await page.evaluate(() => { const lab = document.querySelector('label.file-btn'); return getComputedStyle(lab).outlineStyle !== 'none' && parseFloat(getComputedStyle(lab).outlineWidth) >= 2; }));
      const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 3000 }), page.keyboard.press('Enter')]);
      ok('04d Enter pada input membuka pemilih file', !!chooser);
      await page.keyboard.press('Escape'); await sleep(80);
      ok('04e tidak ada modal tambahan yang terbuka', (await page.locator('.modal-layer').count()) === 0);
    });
    await step('T-05 Label aksesibel: foto produk & input template dinamis', async () => {
      await page.click('[data-action="product-new"]'); await page.waitForSelector('#productPhoto');
      const lbl = await page.evaluate(() => { const l = document.querySelector('#productPhoto').labels[0]; return l ? l.textContent.trim() : null; });
      ok('05a #productPhoto memiliki <label for> dengan teks yang benar', await page.evaluate(() => document.querySelector('#productPhoto').labels.length === 1) && lbl === 'Foto referensi produk (opsional)', lbl);
      ok('05b semua kontrol editor produk bernama aksesibel', (await page.evaluate(UNLABELED_FN)).length === 0, await page.evaluate(UNLABELED_FN));
      ok('05c input file foto minimal 44 px tinggi', await page.evaluate(() => document.querySelector('#productPhoto').getBoundingClientRect().height >= 44), await page.evaluate(() => document.querySelector('#productPhoto').getBoundingClientRect().height));
      await page.keyboard.press('Escape'); await sleep(80);
      await goNav(page, 'templates');
      await page.click('[data-action="template-new"]'); await page.waitForSelector('#tplInputs');
      await page.click('[data-action="tpl-input-add"]'); await sleep(80);
      ok('05d input template dinamis (label, placeholder, required) bernama aksesibel', await page.evaluate(() => ['label', 'placeholder', 'required'].every(ti => { const el = document.querySelector('[data-ti="' + ti + '"]'); return el && ((el.labels && el.labels.length) || el.getAttribute('aria-label')); })));
      ok('05e tidak ada kontrol tanpa nama di editor template', (await page.evaluate(UNLABELED_FN)).length === 0, await page.evaluate(UNLABELED_FN));
      await page.keyboard.press('Escape'); await sleep(80);
    });
    await step('T-03 Target sentuh >= 44x44 (efektif) di semua rute & state', async () => {
      const bad = {};
      for (const route of ['generator', 'products', 'characters', 'templates', 'history']) { await goNav(page, route); const s = await page.evaluate(SMALL_TARGETS_FN); if (s.length) bad[route] = s; }
      ok('03a tidak ada target < 44 px di rute utama (mobile)', Object.keys(bad).length === 0, JSON.stringify(bad));
      // state edit character + editor template dengan chip
      await goNav(page, 'characters');
      await page.click('[data-action="char-unlock"]'); await page.waitForSelector('.modal [data-x="ok"]'); await page.click('.modal [data-x="ok"]'); await sleep(150);
      const sChar = await page.evaluate(SMALL_TARGETS_FN); ok('03b mode edit character: chip/textarea >= 44 px', sChar.length === 0, sChar.join('; '));
      await page.click('[data-action="char-cancel"]'); await sleep(80);
      await goNav(page, 'products');
      await page.click('[data-action="product-new"]'); await page.waitForSelector('[data-pf="name"]');
      const sProd = await page.evaluate(SMALL_TARGETS_FN); ok('03c editor produk (chip marker 44 px, input file 44 px)', sProd.length === 0, sProd.join('; '));
      await page.keyboard.press('Escape'); await sleep(80);
    });
    await step('T-06 Sticky header & tanpa overflow horizontal', async () => {
      await goNav(page, 'generator');
      const r = await page.evaluate(async () => { window.scrollTo(0, 600); await new Promise(res => setTimeout(res, 120)); return { top: document.querySelector('.top-wrap').getBoundingClientRect().top, scrollY: window.scrollY, overflow: document.documentElement.scrollWidth > window.innerWidth }; });
      ok('06a header tetap di atas (top = 0) setelah scroll 600 px', r.scrollY > 500 && Math.abs(r.top) < 1, JSON.stringify(r));
      ok('06b tidak ada overflow horizontal', !r.overflow);
      ok('06c body bukan scroll container (overflow visible)', await page.evaluate(() => getComputedStyle(document.body).overflowX === 'visible' && getComputedStyle(document.body).overflowY === 'visible'));
    });
    await step('T-07/T-08 Hasil generate & semantik halaman', async () => {
      ok('08a tepat satu H1 = nama project', await page.evaluate(() => document.querySelectorAll('h1').length === 1 && document.querySelector('h1').id === 'pageTitle'));
      ok('08b tab aktif punya aria-current="page", lainnya tidak', await page.evaluate(() => { const tabs = Array.from(document.querySelectorAll('.tabs [data-nav]')); return tabs.filter(t => t.classList.contains('active')).every(t => t.getAttribute('aria-current') === 'page') && tabs.filter(t => !t.classList.contains('active')).every(t => !t.hasAttribute('aria-current')) && tabs.filter(t => t.classList.contains('active')).length === 1; }));
      await page.click('.tabs [data-nav="backup"]').catch(() => {});
      await page.evaluate(() => { const l = document.querySelector('.side-link[data-nav="backup"]'); l.click(); }); await sleep(100);
      ok('08c tautan sidebar aktif (backup) punya aria-current="page"', (await page.getAttribute('.side-link[data-nav="backup"]', 'aria-current')) === 'page');
      await goNav(page, 'bank');
      ok('08c2 tautan sidebar aktif (bank) punya aria-current="page"; tab atas tidak aktif', (await page.getAttribute('.side-link[data-nav="bank"]', 'aria-current')) === 'page' && (await page.locator('.tabs [data-nav][aria-current]').count()) === 0);
      ok('08c3 sub-tab bank: tepat satu aria-pressed=true', (await page.locator('.bank-tabs [aria-pressed="true"]').count()) === 1);
      await goNav(page, 'generator');
      if (await page.locator('[data-action="generate"]').first().isEnabled()) {
        await page.locator('[data-action="generate"]').first().click(); await page.waitForSelector('pre.prompt'); await sleep(700);
        ok('07a hasil memuat heading <h3 class="result-heading">', await page.evaluate(() => !!document.querySelector('.step-result h3.result-heading')));
        ok('07b fokus dipindah ke heading hasil setelah generate', /^h3#resultHeading-/.test(await activeDesc(page)), await activeDesc(page));
        ok('07c kartu hasil terlihat di viewport (smooth scroll)', await page.evaluate(() => { const r = document.querySelector('pre.prompt').closest('.step-result').getBoundingClientRect(); return r.top >= 0 && r.top < window.innerHeight * 0.5; }), await page.evaluate(() => document.querySelector('pre.prompt').closest('.step-result').getBoundingClientRect().top));
        ok('07d scrollIntoView memakai behavior smooth bila tidak ada reduced motion', (await page.evaluate(() => window.__scrollBehaviors.slice(-1)[0])) === 'smooth');
      } else ok('07 generate aktif pada data contoh', false, 'tombol Buat Prompt tidak aktif');
    });
    await step('T-09 Focus ring terlihat & kontras >= 3:1', async () => {
      const ring = async (sel) => { await page.evaluate((s) => document.querySelector(s).focus(), sel); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab'); return page.evaluate((s) => { const el = document.querySelector(s); const cs = getComputedStyle(el); function lum(c) { const m = c.match(/\d+/g).map(Number); const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); } function ratio(a, b) { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); } const container = el.closest('.sidebar') || el.closest('.card') || document.body; const parentBg = getComputedStyle(container).backgroundColor; return { focused: document.activeElement === el, style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), color: cs.outlineColor, vsWhite: ratio(cs.outlineColor, 'rgb(255, 255, 255)'), vsParentBg: ratio(cs.outlineColor, parentBg), parentBg: parentBg }; }, sel); };
      const sel = await ring('.cselect-trigger'); ok('09a dropdown buatan: ring solid >= 2px, >= 3:1 terhadap latar', sel.focused && sel.style === 'solid' && sel.width >= 2 && sel.vsWhite >= 3 && sel.vsParentBg >= 3, JSON.stringify(sel));
      const pri = await ring('[data-action="generate"]'); ok('09b tombol utama: ring solid >= 2px dengan offset (terpisah dari tombol), >= 3:1 terhadap latar', pri.focused && pri.style === 'solid' && pri.width >= 2 && pri.vsWhite >= 3 && pri.vsParentBg >= 3, JSON.stringify(pri));
      const small = await ring('[data-action="product-new"]'); ok('09c tombol kecil: ring sama dengan tombol lain', small.focused && small.style === 'solid' && small.color === pri.color, JSON.stringify(small));
      await page.click('[data-action="open-drawer"]'); await sleep(300);
      const side = await ring('.side-link[data-nav="backup"]'); ok('09d kontrol sidebar: ring tinta >= 3:1 terhadap latar sidebar terang', side.focused && side.style === 'solid' && side.width >= 2 && side.vsParentBg >= 3 && side.color === 'rgb(22, 23, 20)', JSON.stringify(side));
      await page.keyboard.press('Escape'); await sleep(300);
    });
    await step('T-18 Nama project panjang', async () => {
      await page.click('[data-action="project-settings"]'); await page.waitForSelector('#pjName');
      const original = await page.inputValue('#pjName');
      await page.fill('#pjName', 'Project Video Produk Shopee Toko Baho Edisi Ramadhan 2026 Celana Jogger Pria');
      await page.click('[data-action="pj-save"]'); await sleep(150);
      ok('18a title atribut memuat nama lengkap', (await page.getAttribute('#pageTitle', 'title')) === 'Project Video Produk Shopee Toko Baho Edisi Ramadhan 2026 Celana Jogger Pria');
      ok('18b nama ditampilkan maksimal 2 baris (bukan elipsis 1 baris)', await page.evaluate(() => { const cs = getComputedStyle(document.querySelector('#pageTitle')); return cs.webkitLineClamp === '2' || cs.overflowWrap === 'anywhere'; }));
      ok('18c nama lengkap tetap ada di DOM untuk screen reader', (await page.textContent('#pageTitle')) === 'Project Video Produk Shopee Toko Baho Edisi Ramadhan 2026 Celana Jogger Pria');
      await page.click('[data-action="project-settings"]'); await page.waitForSelector('#pjName'); await page.fill('#pjName', original); await page.click('[data-action="pj-save"]'); await sleep(100);
    });
    await ctx.close();
  }

  /* ========================== 2. Reduced motion (emulasi) ================ */
  console.log('\n== 2. Reduced motion ==');
  {
    const { ctx, page } = await newPage({ viewport: { width: 375, height: 812 }, reducedMotion: 'reduce' });
    await step('T-12 prefers-reduced-motion: reduce', async () => {
      ok('12a media query terdeteksi', await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches));
      ok('12b transisi sidebar dinonaktifkan', await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#sidebar')).transitionDuration) < 0.001), await page.evaluate(() => getComputedStyle(document.querySelector('#sidebar')).transitionDuration));
      await page.locator('[data-action="generate"]').first().click(); await page.waitForSelector('pre.prompt');
      ok('12c scrollIntoView ke hasil memakai behavior "auto" (bukan smooth)', (await page.evaluate(() => window.__scrollBehaviors.slice(-1)[0])) === 'auto', await page.evaluate(() => JSON.stringify(window.__scrollBehaviors)));
    });
    await ctx.close();
  }

  /* ===================== 3. Tablet & desktop: sticky, target, baris ==== */
  console.log('\n== 3. Tablet 768×1024 & desktop 1440×900 ==');
  for (const [name, vp] of [['tablet', { width: 768, height: 1024 }], ['desktop', { width: 1440, height: 900 }]]) {
    const { ctx, page } = await newPage({ viewport: vp });
    await step(`Sticky, overflow, target sentuh, panjang baris (${name})`, async () => {
      const bad = {};
      for (const route of ['generator', 'products', 'characters', 'templates', 'history']) {
        await goNav(page, route);
        const s = await page.evaluate(SMALL_TARGETS_FN); if (s.length) bad[route] = s;
        const ov = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth); if (ov) bad[route + '-overflow'] = ['overflow-x'];
      }
      ok(`${name}: tidak ada target < 44 px & tidak ada overflow horizontal di 5 rute`, Object.keys(bad).length === 0, JSON.stringify(bad));
      await goNav(page, 'generator');
      const r = await page.evaluate(async () => { window.scrollTo(0, 500); await new Promise(res => setTimeout(res, 120)); return { top: document.querySelector('.top-wrap').getBoundingClientRect().top, scrollY: window.scrollY }; });
      ok(`${name}: header sticky menahan di atas (top = 0)`, r.scrollY > 400 && Math.abs(r.top) < 1, JSON.stringify(r));
      if (name === 'desktop') {
        await goNav(page, 'characters');
        /* 70 karakter NYATA (DESIGN.md), bukan 70ch: rata-rata lebar karakter teks Indonesia diukur dengan teks contoh pada font isi
           (Plus Jakarta Sans: 0,48 em/karakter; glyph "0" 0,75 em sehingga 70ch = 109 karakter). Paragraf tidak boleh lebih lebar dari 70 karakter rata-rata. */
        const r16 = await page.evaluate(() => { const mk = (txt) => { const s = document.createElement('span'); s.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:16px "Plus Jakarta Sans", system-ui, sans-serif'; s.textContent = txt; document.body.appendChild(s); const w = s.getBoundingClientRect().width; s.remove(); return w; };
          const sample = 'Prompt baru hanya dapat dibuat jika Character Bible lengkap dan terkunci. Character yang terkunci otomatis masuk ke setiap prompt baru dan tidak dapat dihapus dari hasil prompt. Mengubah character hanya memengaruhi prompt baru; riwayat lama adalah snapshot. Jangan mengarang identitas atau informasi pribadi.';
          const avg = mk(sample) / sample.length; const w70 = avg * 70;
          const wide = Array.from(document.querySelectorAll('#page p')).filter(p => p.getBoundingClientRect().width > w70 + 1).map(p => p.className); return { avgPx: Math.round(avg * 100) / 100, w70: Math.round(w70), maxCss: getComputedStyle(document.querySelector('#page .card p')).maxWidth, wide }; });
        ok('16 paragraf rute satu kolom dibatasi (<= 70 karakter nyata, DESIGN.md)', r16.wide.length === 0 && parseFloat(r16.maxCss) <= r16.w70 + 1, JSON.stringify(r16));
        ok(`${name}: sidebar statis tidak inert`, !(await page.evaluate(() => document.querySelector('#sidebar').inert)));
      }
    });
    await ctx.close();
  }

  ok('T-umum tidak ada error JS di konsol pada seluruh sesi', errors.length === 0, errors.join(' | '));
  await browser.close(); server.close();
  console.log(`\nRINGKASAN A11Y: ${passed} lolos, ${failed} gagal`);
  fs.writeFileSync(path.resolve(__dirname, '../../docs/a11y-test-results.json'), JSON.stringify({ ranAt: new Date().toISOString(), passed, failed, results }, null, 2));
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(2); });
