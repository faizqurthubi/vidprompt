/* ============================================================================
 * VidPrompt — pengujian logika inti (Node, tanpa dependensi) — skema v2 (bank universal)
 * Jalankan:  node --test tests/core.test.js
 * ========================================================================== */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const VP = require('../app/src/main/assets/www/core.js');
const NL = String.fromCharCode(10);

function freshData() { return VP.normalizeData(null); }
function jsonClone(o) { return JSON.parse(JSON.stringify(o)); }
function tplByKey(lib, key) { return lib.templates.filter(t => t.key === key)[0]; }
/* Bangun data v1 (model lama: character/produk/template tertanam per project) untuk uji migrasi & backup lama. */
function legacyProject(id, name, code, extra) {
  extra = extra || {};
  const c = extra.character || {};
  const fields = {};
  VP.CHAR_FIELDS.forEach(f => { fields[f.key] = c[f.key] || ''; });
  const templates = VP.defaultTemplates().map(t => jsonClone(t));
  return {
    id, name, code, isSample: !!extra.isSample, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
    character: { fields: fields, locked: !!c.locked, log: c.log || [] },
    products: extra.products || [],
    activeProductId: (extra.products && extra.products[0] && extra.products[0].id) || null,
    templates: templates,
    activeTemplateId: templates[0].id,
    drafts: {},
    history: []
  };
}
function legacyProduct(id, name, extra) {
  return Object.assign({ id, name, category: 'Kat', problem: 'Belum diketahui', experience: 'Belum diketahui', weakness: 'Belum diketahui', alternatives: 'Belum diketahui', visual: 'Hitam', consistency: 'Hitam', link: 'https://shopee.co.id/item', referencePhoto: null }, extra || {});
}

/* --------------------------------------------------- A. model v2 & bank universal */
test('A1. Data awal: bank berisi produk/character/template, project hanya merujuk', () => {
  const d = freshData();
  assert.equal(d.formatVersion, 2);
  assert.equal(d.schema, 'vidprompt-data');
  assert.equal(d.library.products.length, 1);
  assert.equal(d.library.characters.length, 1);
  assert.equal(d.library.templates.length, 5);
  const p = d.projects[0];
  assert.equal(p.products, undefined, 'project tidak lagi menyimpan produk');
  assert.equal(p.templates, undefined);
  assert.equal(p.character, undefined);
  assert.equal(p.characterId, d.library.characters[0].id);
  assert.equal(p.activeProductId, d.library.products[0].id);
  assert.equal(p.activeTemplateId, d.library.templates[0].id);
  assert.equal(VP.canGenerate(d, p).ok, true);
});

test('A2. Dua project memakai character & produk yang sama dari bank; perubahan bank terlihat di semua project', () => {
  const d = freshData();
  const a = VP.getActiveProject(d);
  const b = VP.createProject({ name: 'Project B', code: 'PRJ-002' });
  d.projects.push(b);
  b.characterId = a.characterId; b.activeProductId = a.activeProductId; b.activeTemplateId = a.activeTemplateId;
  const c = VP.getCharacter(d, a.characterId);
  VP.saveCharacter(c, Object.assign({}, c.fields, { name: 'Talent Bersama' }));
  assert.equal(VP.getActiveCharacter(d, b).fields.name, 'Talent Bersama');
  const c2 = VP.createCharacter({ fields: { name: 'Talent Lain' } });
  d.library.characters.push(c2);
  assert.equal(b.characterId, a.characterId);
  assert.equal(VP.characterUsage(d, c2.id).length, 0);
  assert.equal(VP.characterUsage(d, c.id).length, 2);
});

test('A3. Hapus entitas bank: ditolak bila masih dirujuk project (dengan penjelasan), berhasil bila tidak', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  let r = VP.removeProduct(d, p.activeProductId);
  assert.equal(r.ok, false);
  assert.match(r.reason, /Dipakai oleh project: Contoh Video Produk/);
  const c = VP.getActiveCharacter(d, p);
  r = VP.removeCharacter(d, c.id);
  assert.equal(r.ok, false);
  r = VP.removeTemplate(d, p.activeTemplateId);
  assert.equal(r.ok, false);
  const free = VP.createProduct({ name: 'Bebas', visual: 'v', consistency: 'c' });
  d.library.products.push(free);
  assert.equal(VP.removeProduct(d, free.id).ok, true);
  assert.equal(d.library.products.length, 1);
  d.library.templates = [d.library.templates[0]];
  d.projects[0].activeTemplateId = null;
  r = VP.removeTemplate(d, d.library.templates[0].id);
  assert.equal(r.ok, false);
  assert.match(r.reason, /Minimal harus ada satu template/);
});

test('A4. restoreBuiltInTemplates hanya menambah yang hilang; addSampleData menambah entitas contoh ke bank + project', () => {
  const d = freshData();
  d.library.templates = d.library.templates.filter(t => t.key !== 'B' && t.key !== 'E');
  assert.equal(VP.restoreBuiltInTemplates(d), 2);
  assert.equal(VP.restoreBuiltInTemplates(d), 0);
  assert.equal(d.library.templates.length, 5);
  const sp = VP.addSampleData(d);
  assert.equal(d.library.products.filter(x => x.isSample).length, 2);
  assert.equal(d.library.characters.length, 2);
  assert.equal(d.projects.length, 2);
  assert.equal(VP.getActiveCharacter(d, sp).fields.name, 'Belum diketahui');
  assert.equal(d.activeProjectId, sp.id);
});

test('A5. duplicateProject: ID baru, merujuk bank yang sama, riwayat tidak disalin', () => {
  const d = freshData();
  const a = VP.getActiveProject(d);
  a.history.unshift(VP.historyEntry(VP.buildPrompt(d, a), a));
  a.drafts = { x: { adegan: 'jalan' } };
  const copy = VP.duplicateProject(d, a);
  assert.notEqual(copy.id, a.id);
  assert.equal(copy.characterId, a.characterId);
  assert.equal(copy.activeProductId, a.activeProductId);
  assert.equal(copy.activeTemplateId, a.activeTemplateId);
  assert.equal(copy.history.length, 0);
  assert.equal(copy.isSample, true);
  assert.deepEqual(copy.drafts, a.drafts, 'draf disalin');
});

test('A6. normalizeData memperbaiki rujukan yang hilang tanpa crash', () => {
  const d = freshData();
  d.projects[0].characterId = 'chr_hilang';
  d.projects[0].activeProductId = 'prd_hilang';
  d.projects[0].activeTemplateId = 'tpl_hilang';
  const n = VP.normalizeData(jsonClone(d));
  assert.equal(n.projects[0].characterId, null);
  assert.equal(n.projects[0].activeProductId, null);
  assert.equal(n.projects[0].activeTemplateId, n.library.templates[0].id);
  const chk = VP.canGenerate(n, n.projects[0]);
  assert.ok(chk.reasons.some(r => r.code === 'NO_PRODUCT'));
  assert.ok(chk.reasons.some(r => r.code === 'CHAR_UNLOCKED'));
  assert.match(chk.reasons[0].text, /Belum ada character/);
});

test('A7. deleteProject: project terakhir dihapus → dibuat project kosong baru; bank tidak berubah', () => {
  const d = freshData();
  VP.deleteProject(d, d.projects[0].id);
  assert.equal(d.projects.length, 1);
  assert.equal(d.library.products.length, 1);
  assert.equal(d.projects[0].characterId, null);
});

/* ------------------------------------------------------- B. migrasi v1 -> v2 */
test('B1. Migrasi v1: produk/character/template tiap project dipindah ke bank; project merujuk', () => {
  const legacy = { formatVersion: 1, activeProjectId: 'prj_a', projects: [
    legacyProject('prj_a', 'Project A', 'PRJ-001', { products: [legacyProduct('prd_a1', 'Kaos A')] }),
    legacyProject('prj_b', 'Project B', 'PRJ-002', { products: [legacyProduct('prd_b1', 'Kaos B')], character: { name: 'Talent B' } })
  ] };
  const { data, report } = VP.migrateData(legacy);
  assert.equal(data.formatVersion, 2);
  assert.equal(data.library.products.length, 2);
  assert.equal(data.library.characters.length, 1, 'character kosong tidak dipindah');
  assert.equal(data.library.templates.length, 5, 'template bawaan identik digabung');
  assert.equal(report.products, 2);
  assert.equal(report.mergedTemplates, 5);
  assert.equal(report.characters, 1);
  assert.equal(VP.getProject(data, 'prj_a').activeProductId, 'prd_a1');
  assert.equal(VP.getProject(data, 'prj_b').activeProductId, 'prd_b1');
  assert.equal(VP.getProject(data, 'prj_a').characterId, null);
  assert.equal(VP.getProject(data, 'prj_b').characterId, data.library.characters[0].id);
  assert.equal(VP.getActiveCharacter(data, VP.getProject(data, 'prj_b')).fields.name, 'Talent B');
  assert.equal(data.activeProjectId, 'prj_a');
});

test('B2. Migrasi: produk identik digabung; yang hampir sama disimpan keduanya + ditandai', () => {
  const legacy = { formatVersion: 1, projects: [
    legacyProject('p1', 'P1', 'PRJ-001', { products: [legacyProduct('x1', 'Kaos Polos', { visual: 'Hitam' })] }),
    legacyProject('p2', 'P2', 'PRJ-002', { products: [legacyProduct('x2', 'Kaos Polos', { visual: 'Hitam' })] })
  ] };
  const { data, report } = VP.migrateData(legacy);
  assert.equal(data.library.products.length, 1);
  assert.equal(report.mergedProducts, 1);
  assert.equal(data.library.products[0].possibleDuplicate, false);
  assert.equal(VP.getProject(data, 'p1').activeProductId, VP.getProject(data, 'p2').activeProductId);
  const legacy2 = { formatVersion: 1, projects: [
    legacyProject('p1', 'P1', 'PRJ-001', { products: [legacyProduct('x1', 'Kaos Polos', { visual: 'Hitam' })] }),
    legacyProject('p2', 'P2', 'PRJ-002', { products: [legacyProduct('x2', 'Kaos Polos', { visual: 'Putih' })] })
  ] };
  const r2 = VP.migrateData(legacy2);
  assert.equal(r2.data.library.products.length, 2);
  assert.ok(r2.data.library.products.every(p => p.possibleDuplicate));
  assert.equal(r2.report.flaggedProducts, 2);
});

test('B3. Migrasi: character identik digabung; nama sama isi beda disimpan keduanya + ditandai', () => {
  const legacy = { formatVersion: 1, projects: [
    legacyProject('p1', 'P1', 'PRJ-001', { character: { name: 'Raka' }, products: [legacyProduct('x1', 'A')] }),
    legacyProject('p2', 'P2', 'PRJ-002', { character: { name: 'Raka' }, products: [legacyProduct('x2', 'B')] })
  ] };
  const { data } = VP.migrateData(legacy);
  assert.equal(data.library.characters.length, 1);
  assert.equal(data.projects[1].characterId, data.projects[0].characterId);
  const legacy2 = { formatVersion: 1, projects: [
    legacyProject('p1', 'P1', 'PRJ-001', { character: { name: 'Raka' }, products: [legacyProduct('x1', 'A')] }),
    legacyProject('p2', 'P2', 'PRJ-002', { character: { name: 'Raka', traits: 'beda' }, products: [legacyProduct('x2', 'B')] })
  ] };
  const r2 = VP.migrateData(legacy2);
  assert.equal(r2.data.library.characters.length, 2);
  assert.ok(r2.data.library.characters.every(c => c.possibleDuplicate));
});

test('B4. Migrasi: draf & riwayat dipertahankan; template ubahan pengguna dipertahankan', () => {
  const legacy = { formatVersion: 1, projects: [legacyProject('p1', 'P1', 'PRJ-001', { products: [legacyProduct('x1', 'A')] })] };
  legacy.projects[0].templates[0].instructions = 'Diubah pengguna';
  legacy.projects[0].drafts = { [legacy.projects[0].templates[0].id]: { adegan: 'draf lama' } };
  legacy.projects[0].activeTemplateId = legacy.projects[0].templates[0].id;
  legacy.projects[0].history = [{ id: 'h1', at: '2026-01-01T00:00:00.000Z', projectName: 'P1', projectCode: 'PRJ-001', content: 'x', isDemo: false }];
  const { data } = VP.migrateData(legacy);
  assert.equal(data.projects[0].history.length, 1, 'riwayat dipertahankan');
  assert.equal(VP.getInputs(data.projects[0], VP.getTemplate(data, data.projects[0].activeTemplateId)).adegan, 'draf lama');
  assert.equal(data.library.templates.length, 5);
  assert.equal(data.library.templates.filter(t => t.possibleDuplicate).length, 0);
  assert.equal(data.library.templates[0].instructions, 'Diubah pengguna');
});

test('B5. Migrasi mempertahankan ID produk & character; project lama tetap merujuk', () => {
  const legacy = { formatVersion: 1, projects: [legacyProject('p1', 'P1', 'PRJ-001', { products: [legacyProduct('prd_keep', 'Tas')], character: { name: 'Raka', traits: 'x' } })] };
  const { data } = VP.migrateData(legacy);
  assert.equal(VP.getProject(data, 'p1').activeProductId, 'prd_keep');
  assert.equal(VP.getActiveCharacter(data, data.projects[0]).fields.name, 'Raka');
});

/* ------------------------------------------------------------- C. prompt & validasi */
test('C1. Prompt memakai character & produk dari bank, dengan nama project yang benar', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  const c = VP.getActiveCharacter(d, p);
  VP.saveCharacter(c, Object.assign({}, c.fields, { name: 'Sinta Contoh' }));
  const r = VP.buildPrompt(d, p);
  assert.ok(r.content.includes('## CHARACTER BIBLE (WAJIB, TERKUNCI'));
  assert.match(r.content, /Sinta Contoh/);
  assert.match(r.content, /## BAHAN PRODUK: Celana Jogger Baho/);
  assert.match(r.content, /Foto referensi produk: Tidak tersedia/);
  assert.match(r.content, /Jangan menambahkan fakta/);
  assert.equal(r.meta.projectCode, 'CONTOH-001');
  assert.equal(r.isDemo, true);
  assert.equal(r.characterId, c.id);
});

test('C2. Tanpa character terpilih → prompt ditolak dengan alasan yang jelas', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  p.characterId = null;
  const chk = VP.canGenerate(d, p);
  assert.equal(chk.ok, false);
  assert.ok(chk.reasons.some(r => r.code === 'CHAR_UNLOCKED'));
  assert.match(chk.reasons[0].text, /Belum ada character/);
});

test('C3. BAHAN kurang memblokir; penanda "Belum diketahui" diterima', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  p.activeTemplateId = tplByKey(d.library, 'A').id;
  const prod = VP.getActiveProduct(d, p);
  prod.problem = '';
  let check = VP.canGenerate(d, p);
  assert.equal(check.ok, false);
  assert.ok(check.reasons.some(r => r.code === 'BAHAN_INCOMPLETE'));
  assert.deepEqual(check.missingFields.map(m => m.key), ['problem']);
  prod.problem = 'Belum diketahui';
  assert.equal(VP.canGenerate(d, p).ok, true);
  assert.match(VP.buildPrompt(d, p).content, /Masalah atau kebutuhan yang relevan dengan produk: Belum diketahui → JANGAN ditebak/);
  prod.visual = 'Belum diketahui';
  check = VP.canGenerate(d, p);
  assert.equal(check.ok, false);
  assert.ok(check.missingFields.some(m => m.key === 'visual'));
  prod.visual = 'Hitam pekat'; prod.link = 'shopee.co.id/x';
  assert.equal(VP.productMissingFields(prod, VP.getActiveTemplate(d, p)).some(m => m.key === 'link'), false);
  prod.link = 'https://shopee.co.id/x';
  assert.equal(VP.isValidLink(prod.link), true);
  assert.equal(VP.isValidLink('ftp://x.co'), false);
});

test('C3b. Field opsional yang dibutuhkan template memblokir jika kosong', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  const t = VP.createTemplate({ name: 'Uji', instructions: 'x', requiredSoft: ['experience', 'weakness', 'alternatives', 'link'] });
  d.library.templates.push(t); p.activeTemplateId = t.id;
  const prod = VP.getActiveProduct(d, p);
  assert.equal(VP.productMissingFields(prod, t).length, 0);
  prod.experience = '';
  assert.deepEqual(VP.productMissingFields(prod, t).map(m => m.key), ['experience']);
});

test('C4. Template tidak dapat menghilangkan bagian wajib', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  const t = VP.createTemplate({ name: 'Kosong', instructions: '', extraInputs: [] });
  d.library.templates.push(t); p.activeTemplateId = t.id;
  const r = VP.buildPrompt(d, p);
  for (const s of ['## CHARACTER BIBLE', '## BAHAN PRODUK', '## ATURAN KEJUJURAN (WAJIB)', '## INPUT TAMBAHAN DARI PENGGUNA']) assert.ok(r.content.includes(s), 'memuat ' + s);
  assert.equal(VP.canGenerate(d, p).ok, true);
});

test('C5. Template storyboard & video meminta input tambahan yang diperlukan', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  for (const key of ['B', 'C', 'D']) {
    const t = tplByKey(d.library, key);
    p.activeTemplateId = t.id; p.drafts[t.id] = {};
    assert.equal(VP.canGenerate(d, p).ok, false, key);
    assert.ok(VP.canGenerate(d, p).reasons.some(r => r.code === 'INPUT_MISSING'), key);
    assert.ok(VP.buildPrompt(d, p).content.includes('## INPUT TAMBAHAN DARI PENGGUNA'), key);
  }
  const tE = tplByKey(d.library, 'E');
  p.activeTemplateId = tE.id; p.drafts[tE.id] = { detail: 'Catatan uji' };
  assert.match(VP.buildPrompt(d, p).content, /Catatan uji/);
});

test('C5b. Riwayat adalah snapshot; ganti character tidak mengubah riwayat lama', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  const r = VP.buildPrompt(d, p);
  p.history.unshift(VP.historyEntry(r, p));
  const c2 = VP.createCharacter({ fields: { name: 'Lain' }, locked: true });
  d.library.characters.push(c2);
  p.characterId = c2.id;
  assert.notEqual(VP.buildPrompt(d, p).content, p.history[0].content);
});

test('C5c. Variabel template & sanitasi tetap bekerja', () => {
  assert.equal(VP.sanitizeText('a' + String.fromCharCode(0) + 'b' + String.fromCharCode(7) + 'c' + NL + 'd'), 'abc' + NL + 'd');
  assert.equal(VP.isMarker('  belum DIKETAHUI '), true);
  assert.equal(VP.isMarker('Tidak berlaku'), true);
  assert.equal(VP.isMarker('tidak tahu'), false);
  assert.equal(VP.normalizeProduct({ id: 'p1', name: 'X', referencePhoto: { name: 'x', dataUrl: 'data:text/html;base64,PHNjcmlwdD4=' } }).referencePhoto, null);
  const d = freshData();
  const p = VP.getActiveProject(d);
  const t = VP.createTemplate({ name: 'V', instructions: 'Halo {{project.nama}}/{{project.kode}} untuk {{produk.nama}} oleh {{character.name}}: {{input.adegan}} {{input.kosong}} {{tidak.dikenal}}' });
  d.library.templates.push(t); p.activeTemplateId = t.id; p.drafts[t.id] = { adegan: 'jalan' };
  assert.ok(VP.buildPrompt(d, p).content.includes('Halo Contoh Video Produk/CONTOH-001 untuk Celana Jogger Baho oleh Belum diketahui: jalan {{input.kosong}} {{tidak.dikenal}}'));
  assert.equal(VP.slug('Story Board! (v2)'), 'story_board_v2');
});

test('C5d. Template aktif hilang dari bank → NO_TEMPLATE; buildPrompt mengembalikan null', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  const tid = p.activeTemplateId;
  d.library.templates = d.library.templates.filter(t => t.id !== tid);
  const chk = VP.canGenerate(d, p);
  assert.ok(chk.reasons.map(r => r.code).includes('NO_TEMPLATE'));
  assert.equal(VP.buildPrompt(d, p), null);
});

test('C5e. Project baru tanpa pilihan bank: semua status "belum dipilih"; pilih dari bank → bisa prompt', () => {
  const d = freshData();
  const p = VP.createProject({ name: 'Kosong' });
  d.projects.push(p);
  const chk = VP.canGenerate(d, p);
  for (const code of ['CHAR_UNLOCKED', 'NO_PRODUCT']) assert.ok(chk.reasons.map(r => r.code).includes(code), code);
  p.characterId = d.library.characters[0].id;
  p.activeProductId = d.library.products[0].id;
  p.activeTemplateId = tplByKey(d.library, 'A').id;
  assert.equal(VP.canGenerate(d, p).ok, true);
});

/* --------------------------------------------------------------- D. backup v2 */
test('D1. Backup "project" hanya membawa entitas yang dirujuk; backup "all" membawa seluruh bank', () => {
  const d = freshData();
  d.library.products.push(VP.createProduct({ name: 'Lain', visual: 'v', consistency: 'c' }));
  const bk = VP.createBackup(d, 'project', d.projects[0].id);
  assert.equal(bk.version, 2);
  assert.equal(VP.validateBackup(bk).ok, true);
  assert.equal(bk.library.products.length, 1);
  assert.equal(bk.library.characters.length, 1);
  assert.equal(bk.library.templates.length, 5, 'template aktif + template yang punya draf (5 bawaan)');
  const bkAll = VP.createBackup(d, 'all');
  assert.equal(bkAll.library.products.length, 2);
  assert.equal(VP.backupSummary(bkAll).library.products, 2);
  assert.equal(VP.backupSummary(bkAll).projects[0].products, undefined);
});

test('D1b. Backup "all" untuk data hasil migrasi v1 tetap valid dan bisa dipulihkan', () => {
  const legacy = { formatVersion: 1, projects: [legacyProject('p1', 'P1', 'PRJ-001', { products: [legacyProduct('x1', 'A')] }), legacyProject('p2', 'P2', 'PRJ-002', { products: [legacyProduct('x2', 'B')] })] };
  const d = VP.normalizeData(legacy);
  assert.equal(d.formatVersion, 2);
  const bk = VP.createBackup(d, 'all');
  assert.equal(VP.validateBackup(bk).ok, true);
  const res = VP.applyBackup(freshData(), jsonClone(bk), { mode: 'replace' });
  assert.equal(res.replaced, 2);
  const chk = VP.canGenerate(res.data, VP.getActiveProject(res.data));
  assert.equal(chk.ok, false);
  assert.ok(chk.reasons.some(r => r.code === 'CHAR_UNLOCKED'));
});

test('D1c. Impor backup v1 tetap didukung (dimigrasikan saat impor)', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  const c = VP.getActiveCharacter(d, p);
  VP.saveCharacter(c, Object.assign({}, c.fields, { name: 'Talent Lama' }));
  const legacyProjectObj = Object.assign({}, p, { products: [VP.getActiveProduct(d, p)], templates: d.library.templates, character: c });
  const bk = { format: 'vidprompt-backup', version: 1, kind: 'project', projects: [legacyProjectObj], activeProjectId: p.id };
  assert.equal(VP.validateBackup(bk).ok, true);
  const res = VP.applyBackup(freshData(), bk, { mode: 'copy' });
  assert.equal(res.added, 1);
  const imported = res.data.projects[res.data.projects.length - 1];
  assert.equal(VP.getActiveCharacter(res.data, imported).fields.name, 'Talent Lama');
  assert.equal(res.data.library.characters.length, 2);
});

test('D2. applyBackup copy/replace: project & bank ditambah/diganti; ID bentrok tidak menimpa', () => {
  const data = freshData();
  const a = VP.getActiveProject(data);
  const bk1 = VP.createBackup(data, 'project', a.id);
  let res = VP.applyBackup(freshData(), jsonClone(bk1), { mode: 'copy' });
  assert.equal(res.added, 1);
  assert.equal(res.data.projects.length, 2);
  // replace project tujuan
  const target = res.data.projects[0];
  res = VP.applyBackup(res.data, jsonClone(bk1), { mode: 'replace', targetProjectId: target.id });
  assert.equal(res.replaced, 1);
  assert.equal(res.data.projects.length, 2);
  assert.equal(res.data.projects[0].id, target.id, 'ID project tujuan dipertahankan');
  assert.equal(res.data.projects[0].name, 'Contoh Video Produk');
  // semua project
  const bkAll = VP.createBackup(data, 'all');
  assert.equal(bkAll.projects.length, 1);
  assert.equal(VP.validateBackup(bkAll).ok, true);
  res = VP.applyBackup(freshData(), jsonClone(bkAll), { mode: 'copy' });
  assert.equal(res.added, 1);
  assert.equal(res.data.projects.length, 2);
  res = VP.applyBackup(freshData(), jsonClone(bkAll), { mode: 'replace' });
  assert.equal(res.replaced, 1);
  assert.equal(res.data.projects.length, 1);
  assert.equal(res.data.activeProjectId, data.activeProjectId);
  // file rusak / struktur tidak valid → ditolak
  assert.equal(VP.validateBackup(null).ok, false);
  assert.equal(VP.validateBackup({ foo: 1 }).ok, false);
  assert.equal(VP.validateBackup({ format: 'vidprompt-backup', version: 99, kind: 'all', projects: [] }).ok, false);
  assert.equal(VP.validateBackup({ format: 'vidprompt-backup', version: 1, kind: 'all', projects: [{ id: 'x' }] }).ok, false);
  assert.equal(VP.validateBackup({ format: 'vidprompt-backup', version: 1, kind: 'project', projects: [bk1.projects[0], bk1.projects[0]] }).ok, false);
  assert.equal(VP.validateBackup({ format: 'vidprompt-backup', version: 2, kind: 'project', projects: [bk1.projects[0]] }).ok, false, 'v2 tanpa library → project tidak punya character/products/templates');
  const sum = VP.backupSummary(bkAll);
  assert.equal(sum.projects.length, 1);
  assert.equal(sum.library.products, 1);
});

/* ------------------------------------------------------------ E. data contoh & ketahanan */
test('E1. Project contoh: detail sesuai, field tak dikenal ditandai, tidak ada link/klaim karangan', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  assert.equal(p.name, 'Contoh Video Produk');
  assert.equal(p.isSample, true);
  assert.equal(d.library.products.length, 1);
  const prod = VP.getActiveProduct(d, p);
  assert.equal(prod.name, 'Celana Jogger Baho');
  assert.equal(prod.category, 'Fashion pria');
  for (const s of ['hitam pekat', 'pinggang karet', 'tali serut hitam', 'metal silver', 'kantong samping', 'jahitan samping rapi', 'ribbed', 'matte']) assert.ok(prod.visual.toLowerCase().includes(s), 'visual memuat: ' + s);
  assert.equal(VP.isMarker(prod.link), true, 'link tidak dikarang');
  for (const k of ['problem', 'experience', 'weakness', 'alternatives']) assert.equal(VP.isMarker(prod[k]), true, k + ' ditandai belum diketahui');
  assert.equal(prod.referencePhoto, null);
  const c = VP.getActiveCharacter(d, p).fields;
  assert.match(c.appearance, /rambut hitam pendek/i);
  assert.match(c.appearance, /kaos hitam polos/i);
  assert.match(c.appearance, /sneakers putih/i);
  assert.equal(d.library.templates.length, 5);
  assert.deepEqual(d.library.templates.map(t => t.name), ['Storyboard Video Produk', 'Gambar Storyboard atau Infografis', 'Prompt Video Bagian 1', 'Prompt Video Bagian 2', 'Prompt Video Produk Tunggal']);
  const dC = p.drafts[tplByKey(d.library, 'C').id].adegan, dD = p.drafts[tplByKey(d.library, 'D').id].adegan;
  assert.match(dC, /lempar celana/i);
  assert.match(dC, /ujung kaki/i);
  assert.match(dD, /memakai celana/i);
  assert.match(dD, /final shot/i);
  const gaya = p.drafts[tplByKey(d.library, 'A').id].tujuan;
  for (const s of ['9:16', 'handheld', 'shallow depth of field', 'ASMR', 'tanpa musik', 'tanpa voiceover', 'tanpa teks']) assert.ok(gaya.includes(s), s);
  const env = p.drafts[tplByKey(d.library, 'A').id].catatan;
  for (const s of ['beige', 'sprei abu muda', 'meja samping kayu', 'cahaya natural']) assert.ok(env.includes(s), s);
  p.activeTemplateId = tplByKey(d.library, 'A').id;
  assert.equal(VP.canGenerate(d, p).ok, true);
});

test('E2. Data bertahan setelah diserialisasi & dimuat ulang (simulasi tutup/buka aplikasi); core bebas jaringan', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  const r = VP.buildPrompt(d, p); p.history.unshift(VP.historyEntry(r, p));
  const prod = VP.createProduct({ name: 'X <script>alert(1)</script>', category: 'Kat', visual: 'v', consistency: 'c', link: 'https://shopee.co.id/x', referencePhoto: { name: 'a.png', dataUrl: 'data:image/png;base64,AAAA' } });
  d.library.products.push(prod); p.activeProductId = prod.id;
  const reloaded = VP.normalizeData(JSON.parse(JSON.stringify(d)));
  const q = VP.getActiveProject(reloaded);
  assert.equal(q.id, p.id);
  assert.equal(reloaded.library.products.length, 2);
  assert.equal(q.history.length, 1);
  assert.equal(q.history[0].content, r.content);
  assert.equal(VP.getActiveCharacter(reloaded, q).locked, true);
  assert.equal(reloaded.library.products[1].referencePhoto.dataUrl, 'data:image/png;base64,AAAA');
  assert.equal(VP.buildPrompt(reloaded, q).meta.productName, 'X <script>alert(1)</script>', 'data pengguna disimpan apa adanya (di-escape saat dirender UI)');
  const src = require('fs').readFileSync(require.resolve('../app/src/main/assets/www/core.js'), 'utf8');
  for (const bad of ['fetch(', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'import(']) assert.ok(!src.includes(bad), 'core.js bebas ' + bad);
});
