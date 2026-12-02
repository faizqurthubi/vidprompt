/* ============================================================================
 * VidPrompt — pengujian logika inti (Node, tanpa dependensi)
 * Jalankan:  node --test tests/
 * ==========================================================================*/
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const VP = require('../app/src/main/assets/www/core.js');

function freshData() { return VP.normalizeData(null); }
function sample() { return VP.getActiveProject(freshData()); }
function tplByKey(p, key) { return p.templates.filter(t => t.key === key)[0]; }
function jsonClone(o) { return JSON.parse(JSON.stringify(o)); }

/* ------------------------------------------------------------ 1. isolasi project */
test('1. Data dua project tidak tercampur', () => {
  const data = freshData();
  const a = VP.getActiveProject(data);
  const b = VP.createProject({ name: 'Project B', code: 'PRJ-002' });
  data.projects.push(b);
  // ubah character & produk A
  const res = VP.saveCharacter(a, Object.assign({}, a.character.fields, { name: 'Talent A' }));
  assert.equal(res.ok, true);
  a.products[0].name = 'Produk A diubah';
  assert.equal(b.character.fields.name, '');
  assert.equal(b.character.locked, false);
  assert.equal(b.products.length, 0);
  assert.equal(a.products[0].name, 'Produk A diubah');
  // riwayat milik A tidak muncul di B
  const r = VP.buildPrompt(a);
  a.history.unshift(VP.historyEntry(r, a));
  assert.equal(b.history.length, 0);
  assert.equal(a.history.length, 1);
  assert.notEqual(a.id, b.id);
});

test('1b. Duplikat project: ID baru, data mandiri, riwayat tidak disalin', () => {
  const data = freshData();
  const a = VP.getActiveProject(data);
  const r = VP.buildPrompt(a);
  a.history.unshift(VP.historyEntry(r, a));
  const copy = VP.duplicateProject(a, data);
  assert.notEqual(copy.id, a.id);
  assert.equal(copy.history.length, 0, 'riwayat tidak disalin secara default');
  assert.equal(copy.products.length, 1);
  assert.equal(copy.templates.length, 5);
  assert.notEqual(copy.products[0].id, a.products[0].id, 'ID produk baru');
  assert.notEqual(copy.templates[0].id, a.templates[0].id, 'ID template baru');
  assert.equal(copy.activeProductId, copy.products[0].id);
  assert.ok(copy.templates.some(t => t.id === copy.activeTemplateId));
  // perubahan pada duplikat tidak mengubah asal
  copy.character.fields.name = 'Berubah di salinan';
  copy.products[0].name = 'Produk salinan';
  assert.equal(a.character.fields.name, 'Belum diketahui');
  assert.equal(a.products[0].name, 'Celana Jogger Baho');
  assert.equal(copy.isSample, true);
});

/* --------------------------------------------------- 2. tambah/duplikat/rename/hapus */
test('2. Tambah, duplikat, ganti nama, dan hapus project', () => {
  const data = freshData();
  const p = VP.createProject({ name: 'Baru', code: VP.suggestCode(data) });
  data.projects.push(p);
  assert.equal(data.projects.length, 2);
  assert.equal(p.code, 'PRJ-001');
  // rename
  p.name = 'Nama Baru'; p.code = 'KODE-X';
  assert.equal(VP.getProject(data, p.id).name, 'Nama Baru');
  // hapus project aktif → pindah ke project pertama yang tersisa
  data.activeProjectId = p.id;
  VP.deleteProject(data, p.id);
  assert.equal(data.projects.length, 1);
  assert.equal(data.activeProjectId, data.projects[0].id);
  // hapus project terakhir → dibuat project kosong baru (aplikasi tidak pernah tanpa project)
  VP.deleteProject(data, data.projects[0].id);
  assert.equal(data.projects.length, 1);
  assert.equal(data.projects[0].products.length, 0);
});

/* --------------------------------------------------------- 3. character lock & log */
test('3. Character terkunci, validasi, penyimpanan, dan log', () => {
  const p = sample();
  assert.equal(p.character.locked, true, 'sample terkunci');
  let st = VP.characterStatus(p);
  assert.equal(st.complete, true);
  assert.equal(st.canPrompt, true);
  const logCount = p.character.log.length;

  // simpan tanpa perubahan → tidak ada catatan baru
  let res = VP.saveCharacter(p, jsonClone(p.character.fields));
  assert.equal(res.ok, true);
  assert.equal(res.logAdded, false);
  assert.equal(p.character.log.length, logCount);

  // ubah satu field → satu catatan, menyebut field yang berubah
  const fields = jsonClone(p.character.fields);
  fields.name = 'Raka (contoh)';
  res = VP.saveCharacter(p, fields);
  assert.equal(res.ok, true);
  assert.equal(res.logAdded, true);
  assert.deepEqual(res.changed.map(f => f.key), ['name']);
  assert.equal(p.character.log.length, logCount + 1);
  assert.match(p.character.log[p.character.log.length - 1].text, /Nama persona atau talent/);
  assert.ok(!isNaN(Date.parse(p.character.log[0].at)), 'log memuat tanggal & waktu');

  // field kosong → ditolak, tidak terkunci ulang dengan data hilang
  const bad = jsonClone(p.character.fields); bad.traits = '';
  res = VP.saveCharacter(p, bad);
  assert.equal(res.ok, false);
  assert.deepEqual(res.missing, ['Ciri khas']);
  assert.equal(p.character.fields.traits !== '', true);

  // unlock (simulasi) → prompt tidak bisa dibuat
  p.character.locked = false;
  const check = VP.canGenerate(p);
  assert.equal(check.ok, false);
  assert.ok(check.reasons.some(r => r.code === 'CHAR_UNLOCKED'));
});

/* ------------------------------------------- 4. ganti produk tidak mengubah character */
test('4. Pergantian produk tidak mengubah character', () => {
  const p = sample();
  const p2 = VP.createProduct({ name: 'Kaos Polos', category: 'Fashion pria', visual: 'Hitam; katun', consistency: 'Hitam, katun', problem: 'Belum diketahui' });
  p.products.push(p2);
  const charBefore = JSON.stringify(p.character);
  const r1 = VP.buildPrompt(p);
  p.activeProductId = p2.id;
  const r2 = VP.buildPrompt(p);
  assert.equal(JSON.stringify(p.character), charBefore);
  assert.match(r1.content, /Celana Jogger Baho/);
  assert.match(r2.content, /Kaos Polos/);
  assert.doesNotMatch(r2.content, /## BAHAN PRODUK — Celana Jogger Baho/);
  assert.equal(r2.meta.productName, 'Kaos Polos');
});

/* ------------------------------------------- 5. BAHAN kurang memblokir pembuatan prompt */
test('5. BAHAN yang diperlukan tetapi kosong memblokir prompt', () => {
  const p = sample();
  p.activeTemplateId = tplByKey(p, 'A').id; // A membutuhkan "masalah" (soft field)
  const prod = p.products[0];
  prod.problem = '';
  let check = VP.canGenerate(p);
  assert.equal(check.ok, false);
  assert.ok(check.reasons.some(r => r.code === 'BAHAN_INCOMPLETE'));
  assert.deepEqual(check.missingFields.map(m => m.key), ['problem']);
  // penanda eksplisit diterima, prompt menyebut larangan menebak
  prod.problem = 'Belum diketahui';
  check = VP.canGenerate(p);
  assert.equal(check.ok, true);
  const r = VP.buildPrompt(p);
  assert.match(r.content, /Masalah atau kebutuhan yang relevan dengan produk: Belum diketahui → JANGAN ditebak/);
  // field wajib (bukan soft) tidak boleh diisi penanda
  prod.visual = 'Belum diketahui';
  check = VP.canGenerate(p);
  assert.equal(check.ok, false);
  assert.ok(check.missingFields.some(m => m.key === 'visual'));
  // link tidak valid memblokir
  prod.visual = 'Hitam pekat'; prod.link = 'shopee.co.id/x';
  check = VP.canGenerate(p);
  assert.equal(VP.productMissingFields(prod, VP.getActiveTemplate(p)).some(m => m.key === 'link'), false, 'link opsional untuk template A → tidak dibutuhkan');
  prod.link = 'https://shopee.co.id/x';
  assert.equal(VP.isValidLink(prod.link), true);
  assert.equal(VP.isValidLink('ftp://x.co'), false);
  assert.equal(VP.isValidLink('http://a'), false);
});

test('5b. Field opsional yang dibutuhkan template (pengalaman/kekurangan/alternatif/link) memblokir jika kosong', () => {
  const p = sample();
  const t = VP.createTemplate({ name: 'Uji', instructions: 'x', requiredSoft: ['experience', 'weakness', 'alternatives', 'link'] });
  p.templates.push(t); p.activeTemplateId = t.id;
  const prod = p.products[0];
  let missing = VP.productMissingFields(prod, t);
  assert.equal(missing.length, 0, 'sample sudah mengisi semua dengan penanda');
  prod.experience = '';
  missing = VP.productMissingFields(prod, t);
  assert.deepEqual(missing.map(m => m.key), ['experience']);
  prod.experience = 'Tidak berlaku';
  assert.equal(VP.productMissingFields(prod, t).length, 0);
});

/* --------------------------- 6. prompt selalu memuat character terkunci & produk yang benar */
test('6. Prompt selalu memuat character terkunci dan produk yang benar', () => {
  const p = sample();
  p.character.fields.name = 'Sinta Contoh';
  p.products[0].name = 'Celana Jogger Baho';
  const r = VP.buildPrompt(p);
  assert.match(r.content, /## CHARACTER BIBLE \(WAJIB, TERKUNCI/);
  assert.match(r.content, /Sinta Contoh/);
  assert.match(r.content, /## BAHAN PRODUK — Celana Jogger Baho/);
  assert.match(r.content, /ujung kaki karet ribbed elastis/);
  assert.match(r.content, /Foto referensi produk: Tidak tersedia/);
  assert.match(r.content, /Jangan menambahkan fakta/);
  assert.equal(r.meta.projectCode, 'CONTOH-001');
  assert.equal(r.isDemo, true);
});

/* ------------------------------------ 7. template tidak dapat menghilangkan bagian wajib */
test('7. Template tidak dapat menghilangkan bagian wajib', () => {
  const p = sample();
  const t = VP.createTemplate({ name: 'Kosong', instructions: '', extraInputs: [] });
  p.templates.push(t); p.activeTemplateId = t.id;
  const r = VP.buildPrompt(p);
  for (const s of ['## CHARACTER BIBLE', '## BAHAN PRODUK', '## ATURAN KEJUJURAN (WAJIB)', '## INPUT TAMBAHAN DARI PENGGUNA']) {
    assert.ok(r.content.includes(s), 'memuat ' + s);
  }
  assert.equal(VP.canGenerate(p).ok, true);
});

/* --------------------------- 8. template storyboard/video meminta input tambahan yang diperlukan */
test('8. Template storyboard & video meminta input tambahan yang diperlukan', () => {
  const p = sample();
  for (const key of ['B', 'C', 'D']) {
    const t = tplByKey(p, key);
    p.activeTemplateId = t.id;
    p.drafts[t.id] = {};
    const check = VP.canGenerate(p);
    assert.equal(check.ok, false, key + ' tanpa storyboard harus diblokir');
    assert.ok(check.reasons.some(r => r.code === 'INPUT_MISSING'));
    assert.ok(check.missingInputs.some(l => /Storyboard/.test(l)));
    p.drafts[t.id] = { storyboard: '0-10 | lempar celana | swoosh' , adegan: 'x' };
    assert.equal(VP.canGenerate(p).ok, true, key + ' dengan storyboard lolos');
  }
  // E: durasi/gaya/adegan wajib
  const e = tplByKey(p, 'E');
  p.activeTemplateId = e.id; p.drafts[e.id] = { durasi: '15 detik' };
  const chk = VP.canGenerate(p);
  assert.equal(chk.ok, false);
  assert.deepEqual(chk.missingInputs.sort(), ['Adegan', 'Gaya']);
  // Jangan mengarang adegan: tanpa input storyboard, prompt template B tidak memuat adegan contoh apa pun
  const fresh = sample();
  fresh.activeTemplateId = tplByKey(fresh, 'B').id;
  const r = VP.buildPrompt(fresh);
  assert.doesNotMatch(r.content, /lempar celana/i);
  assert.doesNotMatch(r.content, /final shot/i);
});

/* ------------------------------------------- 9. kedua tombol copy menghasilkan teks sesuai fungsi */
test('9. Copy Prompt vs Salin Isi Saja', () => {
  const p = sample();
  const r = VP.buildPrompt(p);
  const full = VP.copyFull(r);
  const content = VP.copyContent(r);
  assert.ok(full.startsWith('Project: Contoh Video Produk (CONTOH-001)\nProduk: Celana Jogger Baho\nTemplate: A. Storyboard Video Produk'.replace('A. Storyboard Video Produk', r.meta.templateName)));
  assert.ok(full.includes('```text\n' + content + '\n```'), 'fenced block lengkap');
  assert.equal(content, r.content);
  assert.ok(!content.startsWith('Project:'), 'isi saja tanpa metadata');
  assert.ok(!content.includes('```'), 'isi saja tanpa tanda fence');
});

/* ---------------------------------------- 10. riwayat menyimpan snapshot & bisa dibuka kembali */
test('10. Riwayat menyimpan snapshot dan tidak berubah saat data diedit', () => {
  const p = sample();
  const r = VP.buildPrompt(p);
  const entry = VP.historyEntry(r, p);
  p.history.unshift(entry);
  assert.ok(!isNaN(Date.parse(entry.at)));
  assert.equal(entry.productName, 'Celana Jogger Baho');
  assert.equal(entry.isDemo, true);
  // edit character, produk, template setelahnya
  p.character.fields.name = 'Nama Baru';
  p.products[0].name = 'Produk Baru';
  VP.getActiveTemplate(p).name = 'Template Baru';
  const again = VP.resultFromHistory(p.history[0]);
  assert.equal(again.content, r.content, 'snapshot tidak berubah');
  assert.equal(again.meta.productName, 'Celana Jogger Baho');
  assert.equal(VP.copyContent(again), r.content, 'isi riwayat bisa disalin kembali');
});

/* --------------------------------------------------- 11. CSV valid/tidak valid & backup */
test('11a. CSV: kutip, koma, pemisah, baris tidak valid', () => {
  const csv = VP.csvExample();
  let res = VP.csvToProducts(csv);
  assert.equal(res.ok, true);
  assert.equal(res.validCount, 2);
  assert.equal(res.invalidCount, 0);
  assert.equal(res.rows[0].product.name, 'Celana Jogger Baho, contoh', 'koma di dalam kutip');
  assert.equal(res.rows[0].product.visual, 'Hitam pekat; pinggang karet; kantong samping');
  assert.equal(res.rows[1].product.link, 'https://shopee.co.id/contoh');

  const bad = 'nama;link;kategori\nKaos;link-salah;Fashion\n;https://shopee.co.id/x;Fashion\nCelana;https://shopee.co.id/y;Fashion\n';
  res = VP.csvToProducts(bad);
  assert.equal(res.delimiter, ';');
  assert.equal(res.validCount, 1);
  assert.equal(res.invalidCount, 2);
  assert.deepEqual(res.rows[0].errors, ['Link tidak valid (harus diawali http:// atau https://).']);
  assert.deepEqual(res.rows[1].errors, ['Nama produk kosong.']);

  const noName = VP.csvToProducts('judul,kategori\nX,Y\n');
  assert.equal(noName.ok, false);
  assert.match(noName.errors[0].message, /“nama” tidak ditemuk/);

  const embedded = 'nama,kategori\n"Baris\nberhubungan",Kat\n';
  res = VP.csvToProducts(embedded);
  assert.equal(res.rows[0].product.name, 'Baris\nberhubungan');
  assert.equal(res.rows[0].product.category, 'Kat');

  assert.equal(VP.csvToProducts('').ok, false);
});

test('11b. Backup: export/validasi/impor satu project (salinan & ganti) dan semua project', () => {
  const data = freshData();
  const a = VP.getActiveProject(data);
  const r = VP.buildPrompt(a); a.history.unshift(VP.historyEntry(r, a));
  const b = VP.createProject({ name: 'B', code: 'PRJ-002' }); data.projects.push(b);
  const bProd = VP.createProduct({ name: 'Produk B', category: 'Kat', visual: 'v', consistency: 'c' }); b.products.push(bProd);

  // satu project
  const bk1 = VP.createBackup(data, 'project', a.id);
  assert.equal(bk1.format, 'vidprompt-backup');
  assert.equal(bk1.version, 1);
  assert.equal(bk1.kind, 'project');
  assert.equal(bk1.projects.length, 1);
  assert.equal(VP.validateBackup(bk1).ok, true);
  // salinan baru
  let res = VP.applyBackup(freshData(), JSON.parse(JSON.stringify(bk1)), { mode: 'copy' });
  assert.equal(res.added, 1);
  assert.equal(res.data.projects.length, 2);
  assert.equal(res.data.projects[1].history.length, 1, 'riwayat ikut dalam backup project');
  assert.notEqual(res.data.projects[1].id, a.id);
  // ganti data yang dituju
  const target = res.data.projects[0];
  res = VP.applyBackup(res.data, JSON.parse(JSON.stringify(bk1)), { mode: 'replace', targetProjectId: target.id });
  assert.equal(res.replaced, 1);
  assert.equal(res.data.projects.length, 2);
  assert.equal(res.data.projects[0].id, target.id, 'ID project tujuan dipertahankan');
  assert.equal(res.data.projects[0].name, 'Contoh Video Produk');

  // semua project
  const bkAll = VP.createBackup(data, 'all');
  assert.equal(bkAll.projects.length, 2);
  assert.equal(VP.validateBackup(bkAll).ok, true);
  res = VP.applyBackup(freshData(), JSON.parse(JSON.stringify(bkAll)), { mode: 'copy' });
  assert.equal(res.added, 2);
  assert.equal(res.data.projects.length, 3);
  res = VP.applyBackup(freshData(), JSON.parse(JSON.stringify(bkAll)), { mode: 'replace' });
  assert.equal(res.replaced, 2);
  assert.equal(res.data.projects.length, 2);
  assert.equal(res.data.activeProjectId, data.activeProjectId);

  // file rusak / struktur tidak valid → ditolak
  assert.equal(VP.validateBackup(null).ok, false);
  assert.equal(VP.validateBackup({ foo: 1 }).ok, false);
  assert.equal(VP.validateBackup({ format: 'vidprompt-backup', version: 99, kind: 'all', projects: [] }).ok, false);
  assert.equal(VP.validateBackup({ format: 'vidprompt-backup', version: 1, kind: 'all', projects: [{ id: 'x' }] }).ok, false);
  assert.equal(VP.validateBackup({ format: 'vidprompt-backup', version: 1, kind: 'project', projects: [bk1.projects[0], bk1.projects[0]] }).ok, false);
  const sum = VP.backupSummary(bkAll);
  assert.equal(sum.projects.length, 2);
  assert.equal(sum.projects[0].products, 1);
});

/* ------------------------------------------ 12. fungsi utama tanpa internet & ketahanan data */
test('12. Data bertahan setelah diserialisasi & dimuat ulang (simulasi tutup/buka aplikasi)', () => {
  const data = freshData();
  const p = VP.getActiveProject(data);
  const r = VP.buildPrompt(p); p.history.unshift(VP.historyEntry(r, p));
  const prod = VP.createProduct({ name: 'X <script>alert(1)</script>', category: 'Kat', visual: 'v', consistency: 'c', link: 'https://shopee.co.id/x', referencePhoto: { name: 'a.png', dataUrl: 'data:image/png;base64,AAAA' } });
  p.products.push(prod); p.activeProductId = prod.id;
  const json = JSON.stringify(data);
  const reloaded = VP.normalizeData(JSON.parse(json));
  const q = VP.getActiveProject(reloaded);
  assert.equal(q.id, p.id);
  assert.equal(q.products.length, 2);
  assert.equal(q.history.length, 1);
  assert.equal(q.history[0].content, r.content);
  assert.equal(q.character.locked, true);
  assert.equal(q.products[1].referencePhoto.dataUrl, 'data:image/png;base64,AAAA');
  assert.equal(VP.buildPrompt(q).meta.productName, 'X <script>alert(1)</script>', 'data pengguna disimpan apa adanya (di-escape saat dirender UI)');
  // core tidak menyentuh jaringan sama sekali (tidak ada fetch/XHR/http dalam source)
  const src = require('fs').readFileSync(require.resolve('../app/src/main/assets/www/core.js'), 'utf8');
  for (const bad of ['fetch(', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'import(']) assert.ok(!src.includes(bad), 'core.js bebas ' + bad);
});

/* ---------------------------------------------------------- 13. data contoh & kejujuran */
test('13. Project contoh Celana Jogger: detail sesuai, field tak dikenal ditandai, tidak ada link/klaim karangan', () => {
  const p = sample();
  assert.equal(p.name, 'Contoh Video Produk');
  assert.equal(p.isSample, true);
  assert.equal(p.products.length, 1);
  const prod = p.products[0];
  assert.equal(prod.name, 'Celana Jogger Baho');
  assert.equal(prod.category, 'Fashion pria');
  for (const s of ['hitam pekat', 'pinggang karet', 'tali serut hitam', 'metal silver', 'kantong samping', 'jahitan samping rapi', 'ribbed', 'matte']) {
    assert.ok(prod.visual.toLowerCase().includes(s), 'visual memuat: ' + s);
  }
  assert.equal(VP.isMarker(prod.link), true, 'link tidak dikarang');
  for (const k of ['problem', 'experience', 'weakness', 'alternatives']) assert.equal(VP.isMarker(prod[k]), true, k + ' ditandai belum diketahui');
  assert.equal(prod.referencePhoto, null);
  const c = p.character.fields;
  assert.match(c.appearance, /rambut hitam pendek/i);
  assert.match(c.appearance, /kaos hitam polos/i);
  assert.match(c.appearance, /sneakers putih/i);
  assert.equal(p.templates.length, 5);
  assert.deepEqual(p.templates.map(t => t.name), ['Storyboard Video Produk', 'Gambar Storyboard atau Infografis', 'Prompt Video Bagian 1', 'Prompt Video Bagian 2', 'Prompt Video Produk Tunggal']);
  const dC = p.drafts[tplByKey(p, 'C').id].adegan, dD = p.drafts[tplByKey(p, 'D').id].adegan;
  assert.match(dC, /lempar celana/i); assert.match(dC, /ujung kaki/i);
  assert.match(dD, /memakai celana/i); assert.match(dD, /final shot/i);
  const gaya = p.drafts[tplByKey(p, 'A').id].tujuan;
  for (const s of ['9:16', 'handheld', 'shallow depth of field', 'ASMR', 'tanpa musik', 'tanpa voiceover', 'tanpa teks']) assert.ok(gaya.includes(s), s);
  const env = p.drafts[tplByKey(p, 'A').id].catatan;
  for (const s of ['beige', 'sprei abu muda', 'meja samping kayu', 'cahaya natural']) assert.ok(env.includes(s), s);
  // prompt A dari data contoh langsung bisa dibuat
  p.activeTemplateId = tplByKey(p, 'A').id;
  assert.equal(VP.canGenerate(p).ok, true);
});

/* ------------------------------------------------------------- 14. sanitasi & variabel */
test('14. Sanitasi data impor, variabel template, dan penanda', () => {
  assert.equal(VP.sanitizeText('a\u0000b\u0007c\nd'), 'abc\nd');
  assert.equal(VP.isMarker('  belum DIKETAHUI '), true);
  assert.equal(VP.isMarker('Tidak berlaku'), true);
  assert.equal(VP.isMarker('tidak tahu'), false);
  // foto dengan dataUrl bukan gambar ditolak
  const prod = VP.normalizeProduct({ id: 'p1', name: 'X', referencePhoto: { name: 'x', dataUrl: 'data:text/html;base64,PHNjcmlwdD4=' } });
  assert.equal(prod.referencePhoto, null);
  // struktur salah dinormalisasi tanpa melempar error
  const pj = VP.normalizeProject({ id: 'p', name: 123, character: null, products: 'bukan array', templates: null, history: null, drafts: { t: 'bukan objek' } });
  assert.equal(pj.name, 'Project tanpa nama');
  assert.equal(pj.products.length, 0);
  assert.equal(pj.templates.length, 5, 'template bawaan dipulihkan');
  assert.equal(pj.history.length, 0);
  // variabel template
  const p = sample();
  const t = VP.createTemplate({ name: 'V', instructions: 'Halo {{project.nama}}/{{project.kode}} untuk {{produk.nama}} oleh {{character.name}}: {{input.adegan}} {{input.kosong}} {{tidak.dikenal}}', extraInputs: [{ id: 'adegan', label: 'Adegan', required: true }] });
  p.templates.push(t); p.activeTemplateId = t.id; p.drafts[t.id] = { adegan: 'jalan' };
  const r = VP.buildPrompt(p);
  assert.match(r.content, /Halo Contoh Video Produk\/CONTOH-001 untuk Celana Jogger Baho oleh Belum diketahui: jalan \{\{input.kosong\}\} \{\{tidak.dikenal\}\}/);
  assert.equal(VP.slug('Story Board! (v2)'), 'story_board_v2');
});
