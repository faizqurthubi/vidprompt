/* ============================================================================
 * VidPrompt — audit baseline (kondisi SEBELUM perbaikan)
 * Memverifikasi temuan HANDOFF-AI.md dengan data terkomputasi (bukan asumsi).
 * Tidak mengubah source aplikasi. Hasil: audit/raw/baseline-<tanggal>.json
 *
 * Jalankan: NODE_PATH=<path node_modules playwright> node audit/scripts/baseline.cjs
 * ==========================================================================*/
'use strict';
const path = require('path');
const fs = require('fs');
const http = require('http');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '../..');
const WWW_DIR = path.join(ROOT, 'app/src/main/assets/www');
const OUT_DIR = path.join(ROOT, 'audit/raw');
const PORT = 8766;
const BASE = `http://127.0.0.1:${PORT}`;
const VIEWPORTS = { mobile: { width: 375, height: 812 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1440, height: 900 } };
const ROUTES = ['generator', 'character', 'products', 'templates', 'history', 'backup'];

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent((req.url || '/').split('?')[0]);
  const f = path.join(WWW_DIR, p === '/' ? 'index.html' : p);
  if (!f.startsWith(WWW_DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});

const result = { meta: { ranAt: new Date().toISOString(), viewports: VIEWPORTS, routes: ROUTES, note: 'Kondisi sebelum perbaikan; verifikasi temuan HANDOFF-AI.md' }, findings: {} };
const F = result.findings;
function put(no, data) { F[no] = Object.assign({ id: no }, data); console.log('step', no); }

async function go(page, route) {
  if (route === 'backup') {
    const link = page.locator('.side-link[data-nav="backup"]');
    const box = await link.boundingBox();
    if (!box || box.x < 0) await page.click('[data-action="open-drawer"]');
    await link.click();
  } else await page.click(`.tabs [data-nav="${route}"]`);
  await page.waitForTimeout(80);
}

(async () => {
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const css = fs.readFileSync(path.join(WWW_DIR, 'styles.css'), 'utf8');
  const appjs = fs.readFileSync(path.join(WWW_DIR, 'app.js'), 'utf8');
  const html = fs.readFileSync(path.join(WWW_DIR, 'index.html'), 'utf8');

  /* ---------------------------------------------------- statis (13,14,12) */
  put('13_DESIGN_MD', { exists: fs.existsSync(path.join(ROOT, 'DESIGN.md')), checked: 'DESIGN.md di akar repo' });
  put('14_DARK_THEME', {
    colorSchemeMeta: (html.match(/name="color-scheme"\s+content="([^"]+)"/) || [])[1] || null,
    prefersDarkRules: (css.match(/prefers-color-scheme/g) || []).length,
    reducedMotionRules: (css.match(/prefers-reduced-motion/g) || []).length
  });
  put('12_REDUCED_MOTION_STATIC', {
    smoothScrollCalls: (appjs.match(/behavior:\s*'smooth'/g) || []).length,
    cssTransitionDeclarations: (css.match(/transition:/g) || []).length,
    cssAnimationDeclarations: (css.match(/animation:/g) || []).length,
    reducedMotionGuardsInJs: (appjs.match(/prefers-reduced-motion|matchMedia/g) || []).length
  });
  put('10_CONTROL_STATES_STATIC', {
    activeRules: (css.match(/:active/g) || []).length,
    hoverRules: (css.match(/:hover/g) || []).length,
    focusRules: (css.match(/:focus/g) || []).length,
    focusVisibleRules: (css.match(/:focus-visible/g) || []).length,
    disabledRules: (css.match(/:disabled/g) || []).length,
    chipStateRules: (css.match(/\.chip:(hover|focus|active|disabled)/g) || []).length,
    linkStateRules: (css.match(/\.link:(hover|focus|active)/g) || []).length
  });

  /* ------------------------------------------------- per viewport dinamis */
  for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
    const ctx = await browser.newContext({ viewport: vp, locale: 'id-ID', reducedMotion: 'no-preference' });
    const page = await ctx.newPage();
    await page.goto(BASE + '/index.html', { waitUntil: 'load' });
    await page.waitForSelector('#projectList li');

    /* 03 target sentuh kecil di semua rute */
    const small = [];
    for (const route of ROUTES) {
      await go(page, route);
      const items = await page.evaluate(() => {
        const out = [];
        const els = Array.from(document.querySelectorAll('button, a, input, select, textarea, [role="button"], .chip, .check input'));
        els.forEach(el => {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          const cs = getComputedStyle(el);
          if (cs.visibility === 'hidden') return;
          if (r.height < 44 || r.width < 44) {
            out.push({ route: null, tag: el.tagName.toLowerCase(), cls: el.className && el.className.baseVal === undefined ? String(el.className).slice(0, 60) : '', id: el.id || '', action: el.getAttribute('data-action') || '', nav: el.getAttribute('data-nav') || '', type: el.getAttribute('type') || '', text: (el.textContent || el.value || '').trim().slice(0, 30), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 });
          }
        });
        return out;
      });
      items.forEach(i => { i.route = route; small.push(i); });
    }
    const byShape = {};
    small.forEach(i => { const k = `${i.tag}${i.cls ? '.' + i.cls.split(' ')[0] : ''}${i.type ? '[' + i.type + ']' : ''} ${Math.round(i.w)}x${Math.round(i.h)}`; byShape[k] = (byShape[k] || 0) + 1; });
    put(`03_TAP_TARGETS_${vpName}`, { threshold: '44x44', count: small.length, byShape, sample: small.slice(0, 40) });

    /* 08 semantik: H1, ARIA tab */
    await go(page, 'generator');
    put(`08_SEMANTICS_${vpName}`, await page.evaluate(() => ({
      h1Count: document.querySelectorAll('h1').length,
      tabButtons: Array.from(document.querySelectorAll('.tabs button')).map(b => ({ text: b.textContent.trim(), active: b.classList.contains('active'), ariaSelected: b.getAttribute('aria-selected'), ariaCurrent: b.getAttribute('aria-current'), role: b.getAttribute('role') })),
      navLabel: document.querySelector('.tabs') && document.querySelector('.tabs').getAttribute('aria-label'),
      mainLandmark: !!document.querySelector('main'),
      sidebarLabel: document.querySelector('#sidebar') && document.querySelector('#sidebar').getAttribute('aria-label')
    })));

    /* 11 em dash pada teks yang dirender, semua rute */
    let emDash = 0; const emDashRoutes = {};
    for (const route of ROUTES) { await go(page, route); const n = await page.evaluate(() => (document.body.innerText.match(/—/g) || []).length); emDash += n; emDashRoutes[route] = n; }
    put(`11_EM_DASH_${vpName}`, { total: emDash, perRoute: emDashRoutes });

    /* 06 sticky header */
    await go(page, 'generator');
    const sticky = await page.evaluate(async () => {
      const before = document.querySelector('.top-wrap').getBoundingClientRect().top;
      window.scrollTo(0, 600);
      await new Promise(r => setTimeout(r, 120));
      const after = document.querySelector('.top-wrap').getBoundingClientRect().top;
      const htmlCs = getComputedStyle(document.documentElement), bodyCs = getComputedStyle(document.body);
      return { before, after, scrollY: window.scrollY, htmlOverflow: htmlCs.overflowX + ' ' + htmlCs.overflowY, bodyOverflow: bodyCs.overflowX + ' ' + bodyCs.overflowY, bodyScrollHeight: document.body.scrollHeight, htmlScrollHeight: document.documentElement.scrollHeight, topWrapPosition: getComputedStyle(document.querySelector('.top-wrap')).position };
    });
    put(`06_STICKY_${vpName}`, sticky);

    /* 17 tinggi header mobile */
    put(`17_HEADER_HEIGHT_${vpName}`, await page.evaluate(() => { const r = document.querySelector('.top-wrap').getBoundingClientRect(); return { px: Math.round(r.height * 10) / 10, viewport: window.innerHeight, percent: Math.round(r.height / window.innerHeight * 1000) / 10 }; }));

    /* 18 nama project panjang: elipsis tanpa akses nama lengkap */
    put(`18_PROJECT_NAME_${vpName}`, await page.evaluate(() => { const el = document.querySelector('#projectName'); const cs = getComputedStyle(el); return { text: el.textContent, textOverflow: cs.textOverflow, whiteSpace: cs.whiteSpace, overflow: cs.overflow, titleAttr: el.getAttribute('title'), scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, truncated: el.scrollWidth > el.clientWidth }; }));

    /* 16 panjang baris paragraf (desktop) */
    if (vpName === 'desktop') {
      put('16_LINE_LENGTH_desktop', await page.evaluate(() => Array.from(document.querySelectorAll('#page p, .card p')).slice(0, 6).map(p => { const r = p.getBoundingClientRect(); const cs = getComputedStyle(p); return { widthPx: Math.round(r.width), fontSize: cs.fontSize, estCharsPerLine: Math.round(r.width / (parseFloat(cs.fontSize) * 0.5)), text: p.textContent.trim().slice(0, 40) }; })));
    }

    /* 16b panjang baris paragraf di rute satu kolom */
    if (vpName === 'desktop') {
      const ll = {};
      for (const route of ['character', 'products', 'backup']) { await go(page, route); ll[route] = await page.evaluate(() => Array.from(document.querySelectorAll('#page p')).slice(0, 3).map(p => { const r = p.getBoundingClientRect(); const cs = getComputedStyle(p); return { widthPx: Math.round(r.width), fontSize: cs.fontSize, estCharsPerLine: Math.round(r.width / (parseFloat(cs.fontSize) * 0.5)), text: p.textContent.trim().slice(0, 40) }; })); }
      put('16b_LINE_LENGTH_ONECOLUMN_desktop', ll);
    }

    /* 09 focus ring: computed style + rasio kontras */
    await go(page, 'generator');
    put(`09_FOCUS_RING_${vpName}`, await page.evaluate(() => {
      function lum(c) { const m = c.match(/\d+/g).map(Number); const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); }
      function ratio(a, b) { const l1 = lum(a), l2 = lum(b); return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100; }
      const input = document.querySelector('[data-gen-product]');
      input.focus();
      const ics = getComputedStyle(input);
      const btn = document.querySelector('#btnGenerate');
      btn.focus();
      const bcs = getComputedStyle(btn);
      const toRgb = cs => cs.indexOf('rgb') === 0 ? cs : cs;
      return {
        select: { outlineStyle: ics.outlineStyle, outlineWidth: ics.outlineWidth, outlineColor: ics.outlineColor, borderColor: ics.borderColor, ratioOutlineVsWhite: ratio(toRgb(ics.outlineColor), 'rgb(255, 255, 255)'), ratioOutlineVsBodyBg: ratio(toRgb(ics.outlineColor), 'rgb(243, 244, 248)') },
        button: { outlineStyle: bcs.outlineStyle, outlineWidth: bcs.outlineWidth, outlineColor: bcs.outlineColor, ratioOutlineVsWhite: bcs.outlineColor.startsWith('rgb') ? ratio(toRgb(bcs.outlineColor), 'rgb(255, 255, 255)') : null },
        activeElementAfterFocus: document.activeElement.id || document.activeElement.tagName
      };
    }));

    /* 12 reduced motion (emulsi) */
    if (vpName === 'mobile') {
      const rmCtx = await browser.newContext({ viewport: vp, reducedMotion: 'reduce' });
      const rm = await rmCtx.newPage();
      await rm.goto(BASE + '/index.html', { waitUntil: 'load' });
      await rm.waitForSelector('#projectList li');
      put('12_REDUCED_MOTION_EMULATED', await rm.evaluate(() => ({ matches: window.matchMedia('(prefers-reduced-motion: reduce)').matches, sidebarTransition: getComputedStyle(document.querySelector('#sidebar')).transitionDuration, toastTransitionRule: 'lihat CSS .toast (transition: opacity .3s)', scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior })));
      await rmCtx.close();
    }

    /* 01 focus trap modal */
    await go(page, 'generator');
    await page.click('[data-action="project-settings"]');
    await page.waitForSelector('.modal');
    const focus01 = await page.evaluate(() => ({ activeAfterOpen: (document.activeElement.id || document.activeElement.tagName + '.' + document.activeElement.className).toString().slice(0, 60), activeInsideModal: !!document.activeElement.closest('.modal'), modalHasRole: document.querySelector('.modal').getAttribute('role'), modalHasAriaModal: document.querySelector('.modal').getAttribute('aria-modal'), modalHasAriaLabelledby: document.querySelector('.modal').getAttribute('aria-labelledby') }));
    let escaped = 0; const seq = [];
    for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); const inside = await page.evaluate(() => !!document.activeElement.closest('.modal')); seq.push(inside ? 'in' : 'OUT'); if (!inside) escaped++; }
    put(`01_MODAL_FOCUS_TRAP_${vpName}`, Object.assign(focus01, { tabsOutsideModal: escaped, sequence: seq.join(',') }));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);
    put(`01b_MODAL_ESCAPE_${vpName}`, { closedByEscape: (await page.locator('.modal').count()) === 0 });
    await page.evaluate(() => { const m = document.querySelector('.modal-layer'); if (m) m.remove(); document.body.classList.remove('modal-open'); });

    /* 02 drawer (hanya viewport dengan tombol menu) */
    if (await page.isVisible('[data-action="open-drawer"]')) {
      await page.click('[data-action="open-drawer"]');
      await page.waitForTimeout(350);
      const f02 = await page.evaluate(() => ({ activeAfterOpen: (document.activeElement.id || document.activeElement.tagName + '.' + String(document.activeElement.className).slice(0, 40)), activeInsideSidebar: !!document.activeElement.closest('#sidebar'), sidebarTag: document.querySelector('#sidebar').tagName, sidebarRole: document.querySelector('#sidebar').getAttribute('role'), sidebarAriaHidden: document.querySelector('#sidebar').getAttribute('aria-hidden'), sidebarInert: document.querySelector('#sidebar').inert, sidebarTabIndex: document.querySelector('#sidebar').getAttribute('tabindex') }));
      let out = 0; const seq2 = [];
      for (let i = 0; i < 10; i++) { await page.keyboard.press('Tab'); const inSide = await page.evaluate(() => !!document.activeElement.closest('#sidebar')); seq2.push(inSide ? 'in' : 'OUT'); if (!inSide) out++; }
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      put(`02_DRAWER_${vpName}`, Object.assign(f02, { tabsLeavingSidebar: out, sequence: seq2.join(','), closedByEscape: !(await page.evaluate(() => document.body.classList.contains('drawer-open'))) }));
      await page.evaluate(() => document.body.classList.remove('drawer-open'));
    }

    /* 04/05 picker CSV & label aksesibel */
    await go(page, 'products');
    await page.click('[data-action="product-csv"]');
    await page.waitForSelector('.modal');
    let chooserOpened = 0; page.once('filechooser', () => chooserOpened++);
    const csvInfo = await page.evaluate(() => { const el = document.querySelector('#csvFile'); const cs = getComputedStyle(el); const label = el.closest('label'); return { hiddenAttr: el.hasAttribute('hidden'), display: cs.display, visible: !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length), focusable: el.tabIndex >= 0 && !el.disabled && cs.display !== 'none', labels: el.labels ? el.labels.length : null, labelText: label ? label.textContent.trim() : null, labelHasFor: label ? label.getAttribute('for') : null }; });
    // Label <label> tidak bisa difokus. Fokus tetap di tombol "Impor CSV" di belakang modal (bukti 01).
    const activeNow = await page.evaluate(() => { const a = document.activeElement; return a ? (a.tagName + (a.getAttribute('data-action') ? '[' + a.getAttribute('data-action') + ']' : '')) : null; });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    put(`04_CSV_PICKER_${vpName}`, Object.assign(csvInfo, { activeElementWhenModalOpen: activeNow, fileChooserOpenedByLabelEnter: chooserOpened > 0, extraModalOpenedByEnter: (await page.locator('.modal').count()) - 1 }));
    // buang modal tambahan yang mungkin terbuka oleh Enter di belakang modal
    while (await page.locator('.modal').count() > 1) { await page.keyboard.press('Escape'); await page.waitForTimeout(80); }
    const smallModal = await page.evaluate(() => {
      const out = []; const modal = document.querySelector('.modal');
      modal.querySelectorAll('button, a, input, select, textarea, .chip').forEach(el => { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return; if (r.height < 44 || r.width < 44) out.push({ state: 'modal-csv', tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 40), type: el.getAttribute('type') || '', text: (el.textContent || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }); });
      return out;
    });
    await page.click('.modal-foot [data-action="modal-close"]');
    await page.waitForTimeout(80);

    // editor produk: label foto + target sentuh chip
    await page.click('[data-action="product-new"]');
    await page.waitForSelector('[data-pf="name"]');
    const photoInfo = await page.evaluate(() => { const el = document.querySelector('#productPhoto'); const wrap = el.closest('.field'); return { id: el.id, type: el.type, labels: el.labels ? el.labels.length : null, labelText: el.labels && el.labels[0] ? el.labels[0].textContent.trim().slice(0, 60) : null, ariaLabel: el.getAttribute('aria-label'), ariaLabelledby: el.getAttribute('aria-labelledby'), wrapperSpanText: wrap ? wrap.querySelector('span').textContent.trim().slice(0, 60) : null, pfFieldsWithLabel: Array.from(document.querySelectorAll('[data-pf]')).map(t => ({ pf: t.getAttribute('data-pf'), labels: t.labels ? t.labels.length : 0 })) }; });
    const smallProduct = await page.evaluate(() => { const out = []; document.querySelectorAll('.modal button, .modal input, .modal textarea').forEach(el => { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return; if (r.height < 44 || r.width < 44) out.push({ state: 'modal-produk', tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 30), type: el.getAttribute('type') || '', action: el.getAttribute('data-action') || '', text: (el.textContent || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }); }); return out; });
    put(`05_PHOTO_LABEL_${vpName}`, photoInfo);
    await page.click('.modal-foot [data-action="modal-close"]');
    await page.waitForTimeout(80);

    // editor template dengan satu baris input dinamis: label + target sentuh checkbox
    await go(page, 'templates');
    await page.click('[data-action="template-new"]');
    await page.waitForSelector('#tplInputs');
    await page.click('[data-action="tpl-input-add"]');
    await page.waitForTimeout(100);
    put(`05b_TEMPLATE_INPUT_LABELS_${vpName}`, await page.evaluate(() => Array.from(document.querySelectorAll('#tplInputs input')).map(el => ({ ti: el.getAttribute('data-ti'), type: el.type, hasLabel: !!(el.labels && el.labels.length), ariaLabel: el.getAttribute('aria-label'), placeholder: el.getAttribute('placeholder') }))));
    const smallTemplate = await page.evaluate(() => { const out = []; document.querySelectorAll('.modal button, .modal input, .modal textarea, .modal .chip').forEach(el => { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return; if (r.height < 44 || r.width < 44) out.push({ state: 'modal-template', tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 30), type: el.getAttribute('type') || '', action: el.getAttribute('data-action') || '', text: (el.textContent || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }); }); return out; });
    await page.click('.modal-foot [data-action="modal-close"]');
    await page.waitForTimeout(80);

    // character dibuka (mode edit): chip penanda
    await go(page, 'character');
    await page.click('[data-action="char-unlock"]');
    await page.waitForSelector('.modal [data-x="ok"]');
    await page.click('.modal [data-x="ok"]');
    await page.waitForTimeout(100);
    const smallChar = await page.evaluate(() => { const out = []; document.querySelectorAll('#page button, #page textarea, #page input, #page .chip').forEach(el => { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return; if (r.height < 44 || r.width < 44) out.push({ state: 'character-edit', tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 30), action: el.getAttribute('data-action') || '', text: (el.textContent || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }); }); return out; });
    await page.click('[data-action="char-cancel"]');
    await page.waitForTimeout(80);
    const states = smallModal.concat(smallProduct, smallTemplate, smallChar);
    const byState = {}; states.forEach(i => { byState[i.state] = (byState[i.state] || 0) + 1; });
    put(`03b_TAP_TARGETS_STATES_${vpName}`, { count: states.length, byState, byShape: states.reduce((acc, i) => { const k = `${i.tag}${i.type ? '[' + i.type + ']' : ''} ${i.w}x${i.h}`; acc[k] = (acc[k] || 0) + 1; return acc; }, {}), sample: states.slice(0, 60) });

    /* 18b nama project panjang: elipsis & akses nama lengkap */
    await go(page, 'generator');
    await page.click('[data-action="project-settings"]');
    await page.waitForSelector('#pjName');
    const originalName = await page.inputValue('#pjName');
    await page.fill('#pjName', 'Project Video Produk Shopee Toko Baho Edisi Ramadhan 2026 Celana Jogger Pria');
    await page.click('[data-action="pj-save"]');
    await page.waitForTimeout(120);
    put(`18b_LONG_PROJECT_NAME_${vpName}`, await page.evaluate(() => { const el = document.querySelector('#projectName'); const side = document.querySelector('.proj-item.active .proj-name'); return { text: el.textContent, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, truncated: el.scrollWidth > el.clientWidth, titleAttr: el.getAttribute('title'), ariaLabel: el.getAttribute('aria-label'), sidebarTruncated: side ? side.scrollWidth > side.clientWidth : null, sidebarWraps: side ? getComputedStyle(side).overflowWrap : null }; }));
    await page.click('[data-action="project-settings"]');
    await page.waitForSelector('#pjName');
    await page.fill('#pjName', originalName);
    await page.click('[data-action="pj-save"]');
    await page.waitForTimeout(100);

    /* 07 heading hasil setelah generate */
    await go(page, 'generator');
    if (await page.isEnabled('#btnGenerate')) {
      await page.click('#btnGenerate');
      await page.waitForSelector('#promptPre');
      put(`07_RESULT_HEADING_${vpName}`, await page.evaluate(() => ({ headingsInsideResult: Array.from(document.querySelectorAll('#resultCard h1,#resultCard h2,#resultCard h3,#resultCard h4')).map(h => h.tagName + ':' + h.textContent.trim()), preHeightPx: Math.round(document.querySelector('#promptPre').getBoundingClientRect().height), resultTopAfterScroll: Math.round(document.querySelector('#resultCard').getBoundingClientRect().top), resultHasTabindex: document.querySelector('#resultCard').getAttribute('tabindex'), resultHasAriaLive: document.querySelector('#page').getAttribute('aria-live'), focusedAfterGenerate: document.activeElement.tagName + (document.activeElement.id ? '#' + document.activeElement.id : '') })));
    } else put(`07_RESULT_HEADING_${vpName}`, { skipped: 'Buat Prompt tidak aktif pada state ini' });

    await ctx.close();
  }

  /* ---------------------------------------------------- kontras tambahan */
  put('CONTRAST_EXTRA', await (async () => {
    function lum(c) { const m = c.match(/\d+/g).map(Number); const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); }
    function ratio(a, b) { const l1 = lum(a), l2 = lum(b); return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100; }
    return { 'proj-meta #9ca3af on active #1e3a8a': ratio('rgb(156, 163, 175)', 'rgb(30, 58, 138)'), 'proj-meta #9ca3af on sidebar #0f172a': ratio('rgb(156, 163, 175)', 'rgb(15, 23, 42)'), 'focus ring #bfdbfe on #ffffff': ratio('rgb(191, 219, 254)', 'rgb(255, 255, 255)'), 'focus ring #bfdbfe on #f3f4f8': ratio('rgb(191, 219, 254)', 'rgb(243, 244, 248)'), 'muted #4b5563 on #ffffff': ratio('rgb(75, 85, 99)', 'rgb(255, 255, 255)'), 'tabs inactive #4b5563 on #ffffff': ratio('rgb(75, 85, 99)', 'rgb(255, 255, 255)') };
  })());

  await browser.close();
  server.close();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 10);
  const file = path.join(OUT_DIR, `baseline-${stamp}.json`);
  fs.writeFileSync(file, JSON.stringify(result, null, 2));
  console.log('Tersimpan:', path.relative(ROOT, file));
  console.log(JSON.stringify(Object.fromEntries(Object.entries(F).map(([k, v]) => [k, Array.isArray(v) ? `array(${v.length})` : typeof v === 'object' && v ? Object.keys(v).length + ' keys' : v])), null, 1));
})().catch(e => { console.error('FATAL', e); process.exit(2); });
