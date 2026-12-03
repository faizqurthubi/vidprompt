/* ============================================================================
 * VidPrompt — verifikasi kontras token DESIGN.md dengan Playwright (Chromium)
 * DESIGN.md: "Kontras: teks normal min 4.5:1, teks besar dan batas komponen min 3:1.
 *            Verifikasi dengan Playwright, jangan percaya angka di sini."
 *
 * Mode:
 *   node design-contrast.cjs design   -> token diambil dari frontmatter DESIGN.md (hardcode di bawah)
 *   node design-contrast.cjs app      -> token dibaca dari :root styles.css yang dirender Chromium
 *                                        (server statis port 8770) + cek kesetaraan dengan DESIGN.md
 *                                        + sapuan hex langsung di styles.css + ukuran font terkecil.
 * Hasil: audit/raw/design-contrast-<mode>-<tanggal>.json
 * ==========================================================================*/
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const { chromium } = require('playwright');

const MODE = (process.argv[2] || 'design') === 'app' ? 'app' : 'design';
const ROOT = path.resolve(__dirname, '../..');
const WWW_DIR = path.join(ROOT, 'app/src/main/assets/www');
const OUT_DIR = path.join(ROOT, 'audit/raw');
const stamp = new Date().toISOString().slice(0, 10);
const outFile = path.join(OUT_DIR, `design-contrast-${MODE}-${stamp}.json`);
const PORT = 8770;

/* Token DESIGN.md v2 (Drive): palet mengikuti Tuckii, nilai diukur dari CSS aslinya */
const DESIGN = {
  kertas: '#FFFBF1', putih: '#FFFFFF', tinta: '#161714', 'tinta-lembut': '#4A4840', redup: '#5A584F',
  kuning: '#FFD166', stempel: '#C8203F', sukses: '#06D6A0', 'sukses-teks': '#046B4B', peringatan: '#7A5A00', garis: '#D3CEC1',
  gelap: '#161714', 'di-atas-gelap': '#F5F2EA', 'redup-gelap': '#A39E93',
  'kat-1': '#FF5C8A', 'kat-2': '#00C9A7', 'kat-3': '#F5C518', 'kat-4': '#B07FFF', 'kat-5': '#4A90E2', 'pastel-kuning': '#FFF1C2',
};
const VARS = {
  kertas: '--kertas', putih: '--putih', tinta: '--tinta', 'tinta-lembut': '--tinta-lembut', redup: '--redup',
  kuning: '--kuning', stempel: '--stempel', sukses: '--sukses', 'sukses-teks': '--sukses-teks', peringatan: '--peringatan', garis: '--garis',
  gelap: '--gelap', 'di-atas-gelap': '--di-atas-gelap', 'redup-gelap': '--redup-gelap',
  'kat-1': '--kat-1', 'kat-2': '--kat-2', 'kat-3': '--kat-3', 'kat-4': '--kat-4', 'kat-5': '--kat-5', 'pastel-kuning': '--pastel-kuning',
};

/* Pasangan yang diuji: [fg, bg, peran] */
const TEXT_PAIRS = [
  ['tinta', 'putih', 'teks isi pada kartu'],
  ['tinta', 'kertas', 'teks isi pada kertas'],
  ['tinta-lembut', 'kertas', 'subjudul pada kertas'],
  ['redup', 'putih', 'teks pendukung pada kartu'],
  ['redup', 'kertas', 'teks pendukung pada kertas'],
  ['tinta', 'kuning', 'teks pada tombol primary (kuning)'],
  ['putih', 'tinta', 'teks pada tombol solid kuat'],
  ['putih', 'stempel', 'teks pada tombol destructive'],
  ['stempel', 'putih', 'teks bahaya pada kartu'],
  ['stempel', 'kertas', 'teks bahaya pada kertas'],
  ['peringatan', 'putih', 'teks peringatan pada kartu'],
  ['peringatan', 'kertas', 'teks peringatan pada kertas'],
  ['sukses-teks', 'putih', 'teks sukses pada kartu'],
  ['sukses-teks', 'kertas', 'teks sukses pada kertas'],
  ['tinta', 'kat-1', 'teks lencana nomor 1 (merah muda)'],
  ['tinta', 'kat-2', 'teks lencana nomor 2 (cyan)'],
  ['tinta', 'kat-3', 'teks lencana nomor 3 (kuning terang)'],
  ['tinta', 'kat-4', 'teks lencana nomor 4 (ungu)'],
  ['tinta', 'kat-5', 'teks lencana nomor 5 (biru)'],
  ['tinta', 'pastel-kuning', 'teks pada gelembung pastel'],
  ['di-atas-gelap', 'gelap', 'teks pada blok gelap (sidebar)'],
  ['di-atas-gelap@0.70', 'gelap', 'teks pendukung pada blok gelap (diturunkan 30%)'],
  ['redup-gelap', 'gelap', 'teks meta pada blok gelap'],
  ['putih', 'gelap', 'item aktif sidebar (kartu putih di atas gelap)'],
];
const BOUNDARY_PAIRS = [
  ['redup', 'putih', 'batas input (1px redup)'],
  ['redup', 'kertas', 'batas input pada kertas'],
  ['tinta', 'putih', 'batas tegas 2px tombol/kontrol pada kartu'],
  ['tinta', 'kertas', 'batas tegas 2px pada kertas'],
  ['di-atas-gelap', 'gelap', 'ring fokus di dalam blok gelap'],
  ['sukses-teks', 'putih', 'batas status sukses'],
  ['peringatan', 'putih', 'batas status peringatan'],
  ['stempel', 'putih', 'batas status bahaya'],
  ['putih', 'gelap', 'item aktif sidebar vs gelap'],
  ['garis', 'putih', 'garis tenang 1px (pembatas dekoratif, tidak wajib)'],
  ['garis', 'kertas', 'garis tenang 1px pada kertas (dekoratif, tidak wajib)'],
];

const FN = `(function (A) {
  var design = A.design, vars = A.vars, textPairs = A.textPairs, boundaryPairs = A.boundaryPairs, mode = A.mode;
  function parse(c) {
    var m = c && c.match(/rgba?\\(([^)]+)\\)/);
    if (m) { var p = m[1].split(',').map(function (x) { return parseFloat(x); }); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
    var h = (c || '').trim().replace('#', '');
    if (h.length === 3) h = h.split('').map(function (x) { return x + x; }).join('');
    if (h.length !== 6) return null;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
  }
  function lin(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function lum(c) { return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b); }
  function ratio(a, b) { var l1 = lum(a), l2 = lum(b); var hi = Math.max(l1, l2), lo = Math.min(l1, l2); return (hi + 0.05) / (lo + 0.05); }
  function blend(fg, bg, a) { return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a) }; }
  function resolve(tok, T) { var m = tok.match(/^(\\S+)@([0-9.]+)$/); if (m) return blend(parse(T[m[1]]), parse(T[tok === m[1] ? 'kertas' : (m[1] === 'di-atas-gelap' ? 'gelap' : 'putih')]), parseFloat(m[2])); return parse(T[tok]); }
  var T = {};
  if (mode === 'app') {
    var cs = getComputedStyle(document.documentElement);
    Object.keys(vars).forEach(function (k) { T[k] = cs.getPropertyValue(vars[k]).trim(); });
  } else { T = JSON.parse(JSON.stringify(design)); }
  var fidelity = Object.keys(design).map(function (k) {
    var a = parse(T[k]), b = parse(design[k]);
    return { token: k, cssVar: vars[k], app: T[k], design: design[k], equal: !!(a && b && a.r === b.r && a.g === b.g && a.b === b.b) };
  });
  function run(pairs, min) {
    return pairs.map(function (p) {
      var fgName = p[0], bgName = p[1];
      var bg = resolve(bgName, T);
      var fg = resolve(fgName, T);
      var m = fgName.match(/^(\\S+)@([0-9.]+)$/);
      if (m) fg = blend(parse(T[m[1]]), bg, parseFloat(m[2])); // alpha selalu dicampur di atas latar pasangan
      var r = ratio(fg, bg);
      return { fg: fgName, bg: bgName, fgValue: T[m ? m[1] : fgName], bgValue: T[bgName], ratio: Math.round(r * 100) / 100, min: min, pass: r >= min, role: p[2] };
    });
  }
  return { mode: mode, tokens: T, fidelity: fidelity, text: run(textPairs, 4.5), boundary: run(boundaryPairs, 3) };
})`;

function lintHex() {
  const raw = fs.readFileSync(path.join(WWW_DIR, 'styles.css'), 'utf8');
  const css = raw.replace(/\/\*[\s\S]*?\*\//g, ''); // buang komentar dulu, baru cari blok :root
  const rootEnd = css.indexOf('}', css.indexOf(':root {'));
  const body = css.slice(rootEnd + 1);
  const hex = body.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  const rgb = body.match(/rgba?\([^)]*\)/g) || [];
  return { hexOutsideRoot: hex, rgbOutsideRoot: rgb };
}

async function scanFontSizes(page) {
  return page.evaluate(() => {
    const out = {};
    document.querySelectorAll('body *').forEach(el => {
      if (!el.childNodes.length) return;
      const hasText = Array.prototype.some.call(el.childNodes, n => n.nodeType === 3 && n.textContent.trim());
      if (!hasText) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const r = el.getBoundingClientRect(); if (!r.width && !r.height) return;
      const size = parseFloat(cs.fontSize);
      if (size < 14) {
        const key = size + 'px ' + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : el.tagName.toLowerCase());
        out[key] = (out[key] || 0) + 1;
      }
    });
    return out;
  });
}

(async () => {
  let server = null;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  let extra = {};
  if (MODE === 'app') {
    const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };
    server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const file = path.join(WWW_DIR, urlPath === '/' ? 'index.html' : urlPath);
      if (!file.startsWith(WWW_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    });
    await new Promise(r => server.listen(PORT, '127.0.0.1', r));
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    extra.hexLint = lintHex();
    extra.fontSizesBelow14 = await scanFontSizes(page);
  }
  const evaluateFn = new Function('A', 'return (' + FN + ')(A);');
  const result = await page.evaluate(evaluateFn, { design: DESIGN, vars: VARS, textPairs: TEXT_PAIRS, boundaryPairs: BOUNDARY_PAIRS, mode: MODE });
  await browser.close();
  if (server) server.close();
  result.capturedAt = new Date().toISOString();
  Object.assign(result, extra);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(result, null, 2));

  const fmt = (p) => `${p.pass ? 'OK  ' : 'GAGAL'} ${String(p.ratio).padStart(6)}:1 (min ${p.min})  ${p.fg} on ${p.bg}  ${p.role}`;
  console.log(`== kontras token (${MODE}) ==`);
  console.log('-- teks (min 4.5:1) --'); result.text.forEach(p => console.log(fmt(p)));
  console.log('-- batas komponen (min 3:1) --'); result.boundary.forEach(p => console.log(fmt(p)));
  const mandatory = [...result.text, ...result.boundary].filter(p => !/tidak wajib|diharapkan TIDAK/i.test(p.role));
  const failed = mandatory.filter(p => !p.pass);
  if (MODE === 'app') {
    const uneq = result.fidelity.filter(f => !f.equal);
    console.log('-- kesetaraan token app vs DESIGN.md --'); result.fidelity.forEach(f => console.log((f.equal ? 'OK  ' : 'BEDA') + ' ' + f.token.padEnd(13) + ' ' + f.cssVar.padEnd(15) + ' app=' + f.app + ' design=' + f.design));
    failed.push(...uneq.map(f => ({ role: 'token beda: ' + f.token })));
    console.log('-- hex/rgb di luar :root (styles.css) --', extra.hexLint.hexOutsideRoot.length, extra.hexLint.rgbOutsideRoot.length, JSON.stringify(extra.hexLint).slice(0, 300));
    if (extra.hexLint.hexOutsideRoot.length) failed.push({ role: 'hex langsung di luar :root' });
    console.log('-- ukuran font < 14px pada layar awal --', JSON.stringify(extra.fontSizesBelow14));
  }
  console.log(`ringkas: ${mandatory.length - failed.length}/${mandatory.length} pasangan wajib lulus${failed.length ? '; GAGAL: ' + failed.map(f => f.role).join(' | ') : ''}`);
  console.log('tersimpan:', outFile);
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error('GAGAL:', e.stack || e.message); process.exit(2); });
