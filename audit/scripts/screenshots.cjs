/* Screenshot bukti audit-001: argumen "before" (default) atau "after". Tidak mengubah source aplikasi. */
'use strict';
const path = require('path'); const fs = require('fs'); const http = require('http');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..');
const WWW_DIR = path.join(ROOT, 'app/src/main/assets/www');
const OUT = path.join(ROOT, 'audit/screenshots', process.argv[2] || 'before');
const PORT = 8768;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const server = http.createServer((req, res) => { const p = decodeURIComponent((req.url || '/').split('?')[0]); const f = path.join(WWW_DIR, p === '/' ? 'index.html' : p); if (!f.startsWith(WWW_DIR) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: false }); console.log('shot', name); };
  // mobile: generator (header), setelah scroll (sticky), drawer terbuka
  let ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 }); let page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/`); await page.waitForSelector('#page');
  await shot(page, 'mobile-generator-top');
  await page.evaluate(() => window.scrollTo(0, 600)); await page.waitForTimeout(150); await shot(page, 'mobile-generator-scrolled-600');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.click('[data-action="open-drawer"]'); await page.waitForTimeout(400); await shot(page, 'mobile-drawer-open');
  await page.click('.scrim[data-action="close-drawer"]').catch(() => page.keyboard.press('Escape')); await page.waitForTimeout(300);
  // modal CSV (fokus tetap di belakang)
  await page.evaluate(() => document.querySelector('.tabs [data-nav="products"]').click()); await page.waitForTimeout(150);
  await page.click('[data-action="product-csv"]'); await page.waitForSelector('.modal'); await shot(page, 'mobile-modal-csv');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  // fokus terlihat pada select (ring biru muda) di desktop
  await ctx.close();
  ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/`); await page.waitForSelector('#page');
  await shot(page, 'desktop-generator');
  await page.evaluate(() => document.querySelector('[data-gen-product]').focus()); await page.waitForTimeout(100); await shot(page, 'desktop-focus-select');
  await page.evaluate(() => document.querySelector('.tabs [data-nav="products"]').click()); await page.waitForTimeout(150); await shot(page, 'desktop-products');
  await browser.close(); server.close();
})();
