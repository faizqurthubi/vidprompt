/* ============================================================================
 * VidPrompt — ekstraksi token asli dari ElevateOS (skrip opsional DESIGN.md)
 * Dipakai untuk membandingkan usulan token DESIGN.md dengan CSS asli halaman
 * publik elevateos.com. Butuh internet. Hasil: audit/raw/elevateos-extract-<tanggal>.json
 *
 * Cara jalankan: NODE_PATH=/home/user/uitools/node_modules node audit/scripts/elevateos-extract.cjs
 * ==========================================================================*/
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const URL = 'https://www.elevateos.com/';
const OUT_DIR = path.resolve(__dirname, '../raw');
const stamp = new Date().toISOString().slice(0, 10);
const outFile = path.join(OUT_DIR, `elevateos-extract-${stamp}.json`);

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 60000 });
  const out = await page.evaluate(() => {
    const pick = (sel) => [...document.querySelectorAll(sel)].slice(0, 12).map(e => {
      const s = getComputedStyle(e);
      return { text: e.textContent.trim().slice(0, 30), color: s.color, bg: s.backgroundColor,
        font: s.fontFamily, size: s.fontSize, weight: s.fontWeight, radius: s.borderRadius,
        height: Math.round(e.getBoundingClientRect().height) };
    });
    const root = getComputedStyle(document.documentElement);
    const vars = [...document.styleSheets].flatMap(ss => { try { return [...ss.cssRules]; } catch { return []; } })
      .filter(r => r.selectorText === ':root').flatMap(r => [...r.style].filter(n => n.startsWith('--')).map(n => [n, root.getPropertyValue(n).trim()]));
    const body = getComputedStyle(document.body);
    const fonts = [...document.fonts].map(f => ({ family: f.family, weight: f.weight, status: f.status }));
    return {
      title: document.title,
      bodyStyle: { bg: body.backgroundColor, color: body.color, font: body.fontFamily, size: body.fontSize },
      buttons: pick('a[href*="demo"], button'),
      headings: pick('h1, h2, h3'),
      body: pick('p'),
      vars,
      fonts,
    };
  });
  out.url = URL;
  out.capturedAt = new Date().toISOString();
  out.viewport = { width: 1440, height: 900 };
  await browser.close();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(out, null, 2));
  console.log('tersimpan:', outFile);
  console.log(JSON.stringify({ title: out.title, bodyStyle: out.bodyStyle, vars: out.vars, fonts: out.fonts }, null, 2));
  console.log('--- headings ---'); out.headings.forEach(h => console.log(JSON.stringify(h)));
  console.log('--- buttons ---'); out.buttons.forEach(h => console.log(JSON.stringify(h)));
  console.log('--- body ---'); out.body.forEach(h => console.log(JSON.stringify(h)));
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
