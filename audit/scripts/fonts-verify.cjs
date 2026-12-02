/* ============================================================================
 * VidPrompt — verifikasi font bundel (Plus Jakarta Sans, JetBrains Mono) dengan Playwright
 * Jawaban pemilik untuk pertanyaan font: "Lakukan verifikasi Playwright".
 * Yang diuji (Chromium headless, aset dilayani dari www/ seperti di WebView):
 *   1. file woff2 termuat (document.fonts status "loaded") untuk bobot 400/500/700 (PJS) dan 400/500 (JBM)
 *   2. sumbu variabel benar: lebar teks berbeda antara 400 dan 700 (bukan sintesis)
 *   3. lebar glyph berbeda dari fallback sistem (berarti glyph memang berasal dari font bundel)
 *   4. tidak ada scroll horizontal di 375/768/1440 saat font diterapkan ke UI & blok prompt
 *   5. tinggi baris tombol tab/topbar tidak melebihi 2 baris di 375 px
 * Hasil: audit/raw/fonts-verify-<tanggal>.json
 * ==========================================================================*/
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '../..');
const WWW_DIR = path.join(ROOT, 'app/src/main/assets/www');
const OUT_DIR = path.join(ROOT, 'audit/raw');
const stamp = new Date().toISOString().slice(0, 10);
const outFile = path.join(OUT_DIR, `fonts-verify-${stamp}.json`);
const PORT = 8771;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const file = path.join(WWW_DIR, urlPath === '/' ? 'index.html' : urlPath);
  if (!file.startsWith(WWW_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});

/* @font-face cadangan: hanya dipakai bila styles.css belum mendeklarasikan font bundel (uji pra-implementasi). */
const FALLBACK_FACE = `
@font-face { font-family: 'Plus Jakarta Sans'; font-style: normal; font-weight: 200 800; font-display: swap;
  src: url(fonts/PlusJakartaSans-var-latin.woff2) format('woff2');
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 400 800; font-display: swap;
  src: url(fonts/JetBrainsMono-var-latin.woff2) format('woff2');
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }`;
const APPLY = `body, button, input, select, textarea { font-family: 'Plus Jakarta Sans', system-ui, sans-serif !important; }
.prompt, code, .chip.mono { font-family: 'JetBrains Mono', ui-monospace, monospace !important; }`;

const SAMPLE = 'Buat prompt video produk: Character Bible, BAHAN produk, template – “Tidak berlaku” 128 px';

(async () => {
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch();
  const result = { capturedAt: new Date().toISOString(), files: {}, checks: {}, viewports: {} };
  for (const f of fs.readdirSync(path.join(WWW_DIR, 'fonts'))) if (/\.woff2$/.test(f)) result.files[f] = fs.statSync(path.join(WWW_DIR, 'fonts', f)).size;

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
  const declaredInApp = await page.evaluate(() => Array.from(document.fonts).some(f => /Plus Jakarta Sans|JetBrains Mono/.test(f.family)));
  result.checks.declaredInStylesCss = declaredInApp;
  if (!declaredInApp) await page.addStyleTag({ content: FALLBACK_FACE });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: APPLY });
  /* paksa termuat (font dimuat malas bila belum dipakai elemen mana pun), lalu tunggu */
  result.checks.loadErrors = await page.evaluate(async (sample) => {
    const specs = ['400 16px "Plus Jakarta Sans"', '500 16px "Plus Jakarta Sans"', '700 16px "Plus Jakarta Sans"', '400 16px "JetBrains Mono"', '500 16px "JetBrains Mono"'];
    const out = [];
    for (const s of specs) { try { const faces = await document.fonts.load(s, sample); out.push({ spec: s, loaded: faces.length }); } catch (e) { out.push({ spec: s, error: String(e) }); } }
    await document.fonts.ready;
    return out;
  }, SAMPLE);

  result.checks.fontFaces = await page.evaluate(() => Array.from(document.fonts).map(f => ({ family: f.family, weight: f.weight, status: f.status })));
  result.checks.check = await page.evaluate(() => ({
    pjs400: document.fonts.check('16px "Plus Jakarta Sans"', 'Aa'), pjs500: document.fonts.check('500 16px "Plus Jakarta Sans"', 'Aa'), pjs700: document.fonts.check('700 16px "Plus Jakarta Sans"', 'Aa'),
    jbm400: document.fonts.check('16px "JetBrains Mono"', 'Aa'), jbm500: document.fonts.check('500 16px "JetBrains Mono"', 'Aa'),
  }));
  /* lebar glyph: font bundel vs fallback sistem, dan 400 vs 700 (sumbu variabel) */
  result.checks.metrics = await page.evaluate((sample) => {
    const mk = (font) => { const s = document.createElement('span'); s.textContent = sample; s.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font-size:16px;' + font; document.body.appendChild(s); const w = s.getBoundingClientRect().width; s.remove(); return Math.round(w * 10) / 10; };
    return {
      pjs400: mk('font-family:"Plus Jakarta Sans",system-ui,sans-serif;font-weight:400'),
      pjs500: mk('font-family:"Plus Jakarta Sans",system-ui,sans-serif;font-weight:500'),
      pjs700: mk('font-family:"Plus Jakarta Sans",system-ui,sans-serif;font-weight:700'),
      sys400: mk('font-family:system-ui,sans-serif;font-weight:400'),
      sys700: mk('font-family:system-ui,sans-serif;font-weight:700'),
      jbm400: mk('font-family:"JetBrains Mono",ui-monospace,monospace;font-weight:400'),
      jbm500: mk('font-family:"JetBrains Mono",ui-monospace,monospace;font-weight:500'),
      mono400: mk('font-family:ui-monospace,monospace;font-weight:400'),
    };
  }, SAMPLE);
  const m = result.checks.metrics;
  /* monospace: lebar sama di semua bobot, jadi sumbu variabel diuji dari "tinta" (jumlah piksel gelap) di canvas */
  result.checks.ink = await page.evaluate((sample) => {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 60; const x = c.getContext('2d');
    const ink = (font) => { x.clearRect(0, 0, c.width, c.height); x.font = font; x.fillStyle = '#000'; x.fillText(sample, 2, 40); const d = x.getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i]; return s; };
    return { jbm400: ink('400 24px "JetBrains Mono", monospace'), jbm500: ink('500 24px "JetBrains Mono", monospace'), jbm700: ink('700 24px "JetBrains Mono", monospace'), mono400: ink('400 24px monospace') };
  }, SAMPLE);
  result.checks.variableAxisWorks = { pjs: m.pjs400 !== m.pjs700, jbm: result.checks.ink.jbm400 !== result.checks.ink.jbm500 && result.checks.ink.jbm400 !== result.checks.ink.jbm700 };
  result.checks.glyphsFromBundle = { pjs: m.pjs400 !== m.sys400, jbm: m.jbm400 !== m.mono400 };

  for (const vp of [375, 768, 1440]) {
    await page.setViewportSize({ width: vp, height: 900 });
    await page.waitForTimeout(100);
    result.viewports[vp] = await page.evaluate(() => {
      const de = document.documentElement;
      const lines = (sel) => Array.prototype.map.call(document.querySelectorAll(sel), el => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight || 20)));
      const over = Array.prototype.filter.call(document.querySelectorAll('body *'), el => el.getBoundingClientRect().right > window.innerWidth + 1 && !el.closest('.sidebar')).slice(0, 5).map(el => el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).split(' ')[0] : ''));
      return { scrollWidth: de.scrollWidth, innerWidth: window.innerWidth, overflowX: de.scrollWidth > window.innerWidth, overflowing: over,
        topbarH: Math.round(document.querySelector('.topbar').getBoundingClientRect().height), projectNameLines: lines('#projectName').concat(lines('#projectCode')),
        tabsH: Math.round(document.querySelector('.tabs').getBoundingClientRect().height), bodyFont: getComputedStyle(document.body).fontFamily.slice(0, 40),
        sidebarFont: getComputedStyle(document.querySelector('.proj-item')).fontFamily.slice(0, 40) };
    });
  }
  await browser.close();
  server.close();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(result, null, 2));
  console.log('file:', JSON.stringify(result.files));
  console.log('declaredInStylesCss:', result.checks.declaredInStylesCss, '| fontFaces:', JSON.stringify(result.checks.fontFaces));
  console.log('check:', JSON.stringify(result.checks.check));
  console.log('metrics:', JSON.stringify(result.checks.metrics));
  console.log("variableAxisWorks:", JSON.stringify(result.checks.variableAxisWorks), "| glyphsFromBundle:", JSON.stringify(result.checks.glyphsFromBundle), "| ink:", JSON.stringify(result.checks.ink), "| loadErrors:", JSON.stringify(result.checks.loadErrors));
  for (const vp of Object.keys(result.viewports)) console.log('viewport', vp, ':', JSON.stringify(result.viewports[vp]));
  console.log('tersimpan:', outFile);
})().catch(e => { console.error('GAGAL:', e.stack || e.message); process.exit(2); });
