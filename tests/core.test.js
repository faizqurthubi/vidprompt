/* ============================================================================
 * VidPrompt – pengujian logika inti (Node, tanpa dependensi) – skema v3
 * (bank universal + alur langkah per project + multi karakter)
 * Jalankan:  node --test tests/core.test.js
 * ========================================================================== */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const VP = require('../app/src/main/assets/www/core.js');
const NL = String.fromCharCode(10);

function freshData() { return VP.createSampleData(); }
function jsonClone(o) { return JSON.parse(JSON.stringify(o)); }
function tplByKey(lib, key) { return lib.templates.filter(t => t.key === key)[0]; }
function newProject(d, opts) {
  const p = VP.createProject(Object.assign({ steps: VP.defaultFlowSteps(d) }, opts || {}));
  d.projects.push(p);
  return p;
}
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

/* --------------------------------------------------- A. model v3 & bank universal */
test('A1. Data awal: bank berisi produk/character/template, project berisi alur langkah yang merujuk bank', () => {
  const d = freshData();
  assert.equal(d.formatVersion, 2);
  assert.equal(d.schema, 'vidprompt-data');
  assert.equal(d.library.products.length, 1);
  assert.equal(d.library.characters.length, 2, 'dua character contoh (multi karakter)');
  assert.equal(d.library.templates.length, 6);
  const p = d.projects[0];
  assert.equal(p.products, undefined, 'project tidak lagi menyimpan produk');
  assert.equal(p.templates, undefined);
  assert.equal(p.character, undefined);
  assert.deepEqual(p.characterIds, d.library.characters.map(c => c.id));
  assert.equal(p.activeProductId, d.library.products[0].id);
  assert.deepEqual(p.steps.map(s => s.nama), ['Ide cerita produk & karakter', 'Storyboard', 'Prompt video']);
  assert.deepEqual(p.steps.map(s => VP.getStepTemplate(d, s).key), ['F', 'A', 'E']);
  assert.equal(VP.canGenerate(d, p, p.steps[0]).ok, true);
});

test('A2. Dua project memakai character & produk yang sama dari bank; perubahan bank terlihat di semua project', () => {
  const d = freshData();
  const a = VP.getActiveProject(d);
  const b = newProject(d, { name: 'Project B', code: 'PRJ-002' });
  b.characterIds = a.characterIds.slice(); b.activeProductId = a.activeProductId;
  const c = VP.getCharacter(d, a.characterIds[0]);
  VP.saveCharacter(c, Object.assign({}, c.fields, { name: 'Talent Bersama' }));
  assert.equal(VP.getCharacters(d, b)[0].fields.name, 'Talent Bersama');
  const c2 = VP.createCharacter({ fields: { name: 'Talent Lain' } });
  d.library.characters.push(c2);
  assert.deepEqual(b.characterIds, a.characterIds);
  assert.equal(VP.characterUsage(d, c2.id).length, 0);
  assert.equal(VP.characterUsage(d, c.id).length, 2);
});

test('A3. Hapus entitas bank: ditolak bila masih dirujuk project (dengan penjelasan), berhasil bila tidak', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  let r = VP.removeProduct(d, p.activeProductId);
  assert.equal(r.ok, false);
  assert.match(r.reason, /Dipakai oleh project: Contoh Video Produk/);
  const c = VP.getCharacters(d, p)[0];
  r = VP.removeCharacter(d, c.id);
  assert.equal(r.ok, false);
  r = VP.removeTemplate(d, p.steps[1].templateId);
  assert.equal(r.ok, false);
  const free = VP.createProduct({ name: 'Bebas', visual: 'v', consistency: 'c' });
  d.library.products.push(free);
  assert.equal(VP.removeProduct(d, free.id).ok, true);
  assert.equal(d.library.products.length, 1);
  d.library.templates = [d.library.templates[0]];
  p.steps.forEach(s => { s.templateId = null; });
  r = VP.removeTemplate(d, d.library.templates[0].id);
  assert.equal(r.ok, false);
  assert.match(r.reason, /Minimal harus ada satu template/);
});

test('A4. restoreBuiltInTemplates hanya menambah yang hilang; addSampleData menambah entitas contoh ke bank + project', () => {
  const d = freshData();
  d.library.templates = d.library.templates.filter(t => t.key !== 'B' && t.key !== 'E');
  assert.equal(VP.restoreBuiltInTemplates(d), 2);
  assert.equal(VP.restoreBuiltInTemplates(d), 0);
  assert.equal(d.library.templates.length, 6);
  const sp = VP.addSampleData(d);
  assert.equal(d.library.products.filter(x => x.isSample).length, 2);
  assert.equal(d.library.characters.length, 4);
  assert.equal(d.projects.length, 2);
  assert.equal(VP.getCharacters(d, sp)[0].fields.name, 'Belum diketahui');
  assert.equal(d.activeProjectId, sp.id);
});

test('A5. duplicateProject: ID baru, merujuk bank yang sama, alur langkah ikut disalin, riwayat tidak disalin', () => {
  const d = freshData();
  const a = VP.getActiveProject(d);
  a.history.unshift(VP.historyEntry(VP.buildPrompt(d, a, a.steps[0]), a));
  a.drafts = { x: { adegan: 'jalan' } };
  const copy = VP.duplicateProject(d, a);
  assert.notEqual(copy.id, a.id);
  assert.deepEqual(copy.characterIds, a.characterIds);
  assert.equal(copy.activeProductId, a.activeProductId);
  assert.deepEqual(copy.steps.map(s => s.nama), a.steps.map(s => s.nama));
  assert.deepEqual(copy.steps.map(s => s.templateId), a.steps.map(s => s.templateId));
  assert.equal(copy.history.length, 0);
  assert.equal(copy.isSample, true);
  assert.deepEqual(copy.drafts, a.drafts, 'draf disalin');
});

test('A6. normalizeData memperbaiki rujukan yang hilang tanpa crash', () => {
  const d = freshData();
  d.projects[0].characterIds = ['chr_hilang'];
  d.projects[0].activeProductId = 'prd_hilang';
  d.projects[0].activeTemplateId = 'tpl_hilang';
  const n = VP.normalizeData(jsonClone(d));
  assert.deepEqual(n.projects[0].characterIds, []);
  assert.equal(n.projects[0].activeProductId, null);
  assert.equal(n.projects[0].activeTemplateId, n.library.templates[0].id);
  const chk = VP.canGenerate(n, n.projects[0], n.projects[0].steps[0]);
  assert.ok(chk.reasons.some(r => r.code === 'NO_PRODUCT'));
  assert.ok(chk.reasons.some(r => r.code === 'CHAR_NONE'));
  assert.match(chk.reasons[0].text, /Belum ada character/);
});

test('A7. deleteProject: project terakhir dihapus → dibuat project kosong baru dengan alur bawaan; bank tidak berubah', () => {
  const d = freshData();
  VP.deleteProject(d, d.projects[0].id);
  assert.equal(d.projects.length, 1);
  assert.equal(d.library.products.length, 1);
  assert.deepEqual(d.projects[0].characterIds, []);
  assert.equal(d.projects[0].steps.length, 3);
});

/* ------------------------------------------------------- B. migrasi v1 -> v3 */
test('B1. Migrasi v1: produk/character/template tiap project dipindah ke bank; project merujuk + punya alur langkah', () => {
  const legacy = { formatVersion: 1, activeProjectId: 'prj_a', projects: [
    legacyProject('prj_a', 'Project A', 'PRJ-001', { products: [legacyProduct('prd_a1', 'Kaos A')] }),
    legacyProject('prj_b', 'Project B', 'PRJ-002', { products: [legacyProduct('prd_b1', 'Kaos B')], character: { name: 'Talent B' } })
  ] };
  const { data, report } = VP.migrateData(legacy);
  assert.equal(data.formatVersion, 2);
  assert.equal(data.library.products.length, 2);
  assert.equal(data.library.characters.length, 1, 'character kosong tidak dipindah');
  assert.equal(data.library.templates.length, 6, 'template bawaan identik digabung');
  assert.equal(report.products, 2);
  assert.equal(report.mergedTemplates, 6);
  assert.equal(report.characters, 1);
  assert.equal(VP.getProject(data, 'prj_a').activeProductId, 'prd_a1');
  assert.equal(VP.getProject(data, 'prj_b').activeProductId, 'prd_b1');
  assert.deepEqual(VP.getProject(data, 'prj_a').characterIds, []);
  assert.equal(VP.getProject(data, 'prj_b').characterIds[0], data.library.characters[0].id);
  assert.equal(VP.getCharacters(data, VP.getProject(data, 'prj_b'))[0].fields.name, 'Talent B');
  assert.equal(VP.getProject(data, 'prj_a').steps.length, 3, 'project lama mendapat alur bawaan');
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
  assert.deepEqual(data.projects[1].characterIds, data.projects[0].characterIds);
  const legacy2 = { formatVersion: 1, projects: [
    legacyProject('p1', 'P1', 'PRJ-001', { character: { name: 'Raka' }, products: [legacyProduct('x1', 'A')] }),
    legacyProject('p2', 'P2', 'PRJ-002', { character: { name: 'Raka', traits: 'beda' }, products: [legacyProduct('x2', 'B')] })
  ] };
  const r2 = VP.migrateData(legacy2);
  assert.equal(r2.data.library.characters.length, 2);
  assert.ok(r2.data.library.characters.every(c => c.possibleDuplicate));
});

test('B4. Migrasi: draf & riwayat dipertahankan (draf masuk ke input langkah); template ubahan pengguna dipertahankan', () => {
  const legacy = { formatVersion: 1, projects: [legacyProject('p1', 'P1', 'PRJ-001', { products: [legacyProduct('x1', 'A')] })] };
  legacy.projects[0].templates[0].instructions = 'Diubah pengguna';
  legacy.projects[0].drafts = { [legacy.projects[0].templates[0].id]: { adegan: 'draf lama' } };
  legacy.projects[0].activeTemplateId = legacy.projects[0].templates[0].id;
  legacy.projects[0].history = [{ id: 'h1', at: '2026-01-01T00:00:00.000Z', projectName: 'P1', projectCode: 'PRJ-001', content: 'x', isDemo: false }];
  const { data } = VP.migrateData(legacy);
  assert.equal(data.projects[0].history.length, 1, 'riwayat dipertahankan');
  const stepWithDraft = data.projects[0].steps.filter(s => VP.stepInputs(s).adegan === 'draf lama')[0];
  assert.ok(stepWithDraft, 'draf lama dipindahkan ke input langkah yang templatenya sama');
  assert.equal(data.library.templates.length, 6);
  assert.equal(data.library.templates.filter(t => t.possibleDuplicate).length, 0);
  assert.equal(data.library.templates[0].instructions, 'Diubah pengguna');
});

test('B5. Migrasi mempertahankan ID produk & character; project lama tetap merujuk', () => {
  const legacy = { formatVersion: 1, projects: [legacyProject('p1', 'P1', 'PRJ-001', { products: [legacyProduct('prd_keep', 'Tas')], character: { name: 'Raka', traits: 'x' } })] };
  const { data } = VP.migrateData(legacy);
  assert.equal(VP.getProject(data, 'p1').activeProductId, 'prd_keep');
  assert.equal(VP.getCharacters(data, data.projects[0])[0].fields.name, 'Raka');
});

test('B6. Migrasi project v2 (tanpa steps, characterId tunggal): karakter & draf pindah ke model baru', () => {
  const d = freshData();
  const raw = jsonClone(d);
  raw.projects.forEach(p => {
    p.characterIds = undefined;
    p.characterId = d.library.characters[0].id;
    p.steps = undefined;
    p.drafts = { [d.library.templates[0].id]: { arah: 'draf v2' } };
    p.activeTemplateId = d.library.templates[0].id;
  });
  const n = VP.normalizeData(raw);
  const p = n.projects[0];
  assert.deepEqual(p.characterIds, [n.library.characters[0].id]);
  assert.equal(p.steps.length, 3);
  assert.ok(p.steps.some(s => VP.stepInputs(s).arah === 'draf v2'), 'draf v2 masuk input langkah');
});

/* ------------------------------------------------------------- C. prompt & validasi */
test('C1. Prompt memakai character & produk dari bank, dengan nama project/langkah yang benar', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  const c = VP.getCharacters(d, p)[0];
  VP.saveCharacter(c, Object.assign({}, c.fields, { name: 'Sinta Contoh' }));
  const st = p.steps[0];
  const r = VP.buildPrompt(d, p, st);
  assert.ok(r.content.includes('## CHARACTER BIBLE (WAJIB, TERKUNCI'));
  assert.match(r.content, /Sinta Contoh/);
  assert.match(r.content, /### CHARACTER 2 –/, 'character kedua tampil sebagai blok terpisah');
  assert.match(r.content, /## BAHAN PRODUK: Celana Jogger Baho/);
  assert.match(r.content, /## TUGAS: Ide cerita produk & karakter/);
  assert.match(r.content, /Foto referensi produk: Tidak tersedia/);
  assert.match(r.content, /Jangan menambahkan fakta/);
  assert.match(r.content, /## HASIL LANGKAH SEBELUMNYA/);
  assert.equal(r.meta.projectCode, 'CONTOH-001');
  assert.equal(r.meta.stepName, 'Ide cerita produk & karakter');
  assert.equal(r.isDemo, true);
  assert.equal(r.characterId, c.id);
});

test('C1b. Hasil AI langkah sebelumnya ikut jadi bahan langkah berikutnya', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  p.steps[0].hasil = 'Judul: Celana untuk segala aktivitas.';
  const r = VP.buildPrompt(d, p, p.steps[1]);
  assert.ok(r.content.includes('### Langkah 1 – Ide cerita produk & karakter'));
  assert.ok(r.content.includes('Celana untuk segala aktivitas'));
  const r0 = VP.buildPrompt(d, p, p.steps[0]);
  assert.ok(!r0.content.includes('Celana untuk segala aktivitas'), 'langkah pertama tidak membawa hasil dirinya sendiri');
});

test('C2. Tanpa character terpilih → prompt ditolak dengan alasan yang jelas', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  p.characterIds = [];
  const chk = VP.canGenerate(d, p, p.steps[0]);
  assert.equal(chk.ok, false);
  assert.ok(chk.reasons.some(r => r.code === 'CHAR_NONE'));
  assert.match(chk.reasons[0].text, /Belum ada character/);
});

test('C2b. Character terpilih harus terkunci dan lengkap (per karakter)', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  const c2 = VP.createCharacter({ fields: { name: 'Setengah' }, locked: false });
  d.library.characters.push(c2);
  p.characterIds = [d.library.characters[0].id, c2.id];
  const chk = VP.canGenerate(d, p, p.steps[0]);
  assert.equal(chk.ok, false);
  assert.ok(chk.reasons.some(r => r.code === 'CHAR_UNLOCKED' && /Setengah/.test(r.text)));
});

test('C3. BAHAN kurang memblokir; penanda "Belum diketahui" diterima', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  const st = p.steps[1];
  assert.equal(VP.getStepTemplate(d, st).key, 'A');
  const prod = VP.getActiveProduct(d, p);
  prod.problem = '';
  let check = VP.canGenerate(d, p, st);
  assert.equal(check.ok, false);
  assert.ok(check.reasons.some(r => r.code === 'BAHAN_INCOMPLETE'));
  assert.deepEqual(check.missingFields.map(m => m.key), ['problem']);
  prod.problem = 'Belum diketahui';
  assert.equal(VP.canGenerate(d, p, st).ok, true);
  assert.match(VP.buildPrompt(d, p, st).content, /Masalah atau kebutuhan yang relevan dengan produk: Belum diketahui → JANGAN ditebak/);
  prod.visual = 'Belum diketahui';
  check = VP.canGenerate(d, p, st);
  assert.equal(check.ok, false);
  assert.ok(check.missingFields.some(m => m.key === 'visual'));
  prod.visual = 'Hitam pekat'; prod.link = 'shopee.co.id/x';
  assert.equal(VP.productMissingFields(prod, VP.getStepTemplate(d, st)).some(m => m.key === 'link'), false);
  prod.link = 'https://shopee.co.id/x';
  assert.equal(VP.isValidLink(prod.link), true);
  assert.equal(VP.isValidLink('ftp://x.co'), false);
});

test('C3b. Field opsional yang dibutuhkan template memblokir jika kosong', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  const t = VP.createTemplate({ name: 'Uji', instructions: 'x', requiredSoft: ['experience', 'weakness', 'alternatives', 'link'] });
  d.library.templates.push(t); p.steps[0].templateId = t.id;
  const prod = VP.getActiveProduct(d, p);
  assert.equal(VP.productMissingFields(prod, t).length, 0);
  prod.experience = '';
  assert.deepEqual(VP.productMissingFields(prod, t).map(m => m.key), ['experience']);
});

test('C4. Template tidak dapat menghilangkan bagian wajib', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  const t = VP.createTemplate({ name: 'Kosong', instructions: '', extraInputs: [] });
  d.library.templates.push(t); p.steps[0].templateId = t.id;
  const r = VP.buildPrompt(d, p, p.steps[0]);
  for (const s of ['## CHARACTER BIBLE', '## BAHAN PRODUK', '## ATURAN KEJUJURAN (WAJIB)', '## INPUT TAMBAHAN DARI PENGGUNA', '## HASIL LANGKAH SEBELUMNYA']) assert.ok(r.content.includes(s), 'memuat ' + s);
  assert.equal(VP.canGenerate(d, p, p.steps[0]).ok, true);
});

test('C5. Template video meminta input tambahan yang diperlukan per langkah', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  const st = p.steps[2];
  for (const key of ['C', 'D', 'E']) {
    const t = tplByKey(d.library, key);
    st.templateId = t.id; st.inputs = {};
    assert.equal(VP.canGenerate(d, p, st).ok, false, key);
    assert.ok(VP.canGenerate(d, p, st).reasons.some(r => r.code === 'INPUT_MISSING'), key);
    assert.ok(VP.buildPrompt(d, p, st).content.includes('## INPUT TAMBAHAN DARI PENGGUNA'), key);
  }
  const tE = tplByKey(d.library, 'E');
  st.templateId = tE.id;
  st.inputs = { durasi: '15 detik', gayavideo: 'vertikal 9:16', detail: 'Catatan uji' };
  assert.match(VP.buildPrompt(d, p, st).content, /Catatan uji/);
  const tB = tplByKey(d.library, 'B');
  st.templateId = tB.id; st.inputs = {};
  assert.equal(VP.canGenerate(d, p, st).ok, true, 'template B cukup dengan bahan langkah sebelumnya');
});

test('C5b. Riwayat adalah snapshot; ganti character tidak mengubah riwayat lama', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  const r = VP.buildPrompt(d, p, p.steps[0]);
  p.history.unshift(VP.historyEntry(r, p));
  const c2 = VP.createCharacter({ fields: { name: 'Lain' }, locked: true });
  d.library.characters.push(c2);
  p.characterIds = [c2.id];
  assert.notEqual(VP.buildPrompt(d, p, p.steps[0]).content, p.history[0].content);
  assert.equal(p.history[0].stepName, 'Ide cerita produk & karakter');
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
  d.library.templates.push(t); p.steps[0].templateId = t.id;
  p.steps[0].inputs = { adegan: 'jalan' };
  assert.ok(VP.buildPrompt(d, p, p.steps[0]).content.includes('Halo Contoh Video Produk/CONTOH-001 untuk Celana Jogger Baho oleh Belum diketahui: jalan {{input.kosong}} {{tidak.dikenal}}'));
  assert.equal(VP.slug('Story Board! (v2)'), 'story_board_v2');
});

test('C5f. Input opsional kosong tidak membocorkan variabel {{input.*}} (audit UX 2026-12-05)', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  // Semua input langkah pertama (template F: arah & catatan, keduanya opsional) dikosongkan total.
  p.steps[0].inputs = {};
  const r = VP.buildPrompt(d, p, p.steps[0]);
  assert.ok(r, 'prompt tetap dibuat');
  assert.ok(!r.content.includes('{{'), 'tidak ada variabel mentah tersisa: ' + r.content.split(NL).filter(l => l.includes('{{')).join(' | '));
  const tugas = r.content.split('## HASIL LANGKAH SEBELUMNYA')[0];
  assert.ok(!tugas.includes('Arah cerita:'), 'baris label input kosong dibuang dari instruksi template');
  assert.ok(!tugas.includes('Catatan tambahan:'), 'baris label input kosong dibuang dari instruksi template');
  // Input terdaftar yang diisi tetap tersubstitusi normal.
  p.steps[0].inputs = { arah: 'Keseharian di dapur' };
  const r2 = VP.buildPrompt(d, p, p.steps[0]);
  assert.ok(r2.content.includes('Arah cerita: Keseharian di dapur'), 'input terisi tetap masuk');
  assert.ok(!r2.content.includes('{{'), 'input lain yang kosong juga tidak bocor');
  // Template E: campuran wajib terisi + opsional kosong -> opsional hilang, wajib tetap ada.
  const st = p.steps[2];
  const tE = tplByKey(d.library, 'E');
  st.templateId = tE.id;
  st.inputs = { durasi: '15 detik', gayaVideo: 'vertikal 9:16' };
  const r3 = VP.buildPrompt(d, p, st);
  assert.ok(!r3.content.includes('{{'), 'template E: tidak ada variabel mentah');
  assert.ok(r3.content.includes('Durasi: 15 detik'), 'input wajib tetap masuk');
});

test('C5d. Template langkah hilang dari bank → NO_TEMPLATE; buildPrompt mengembalikan null', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  const st = p.steps[0];
  const tid = st.templateId;
  d.library.templates = d.library.templates.filter(t => t.id !== tid);
  const chk = VP.canGenerate(d, p, st);
  assert.ok(chk.reasons.map(r => r.code).includes('NO_TEMPLATE'));
  assert.equal(VP.buildPrompt(d, p, st), null);
});

test('C5e. Project baru tanpa pilihan bank: semua status "belum dipilih"; pilih dari bank → bisa prompt', () => {
  const d = freshData();
  const p = newProject(d, { name: 'Kosong' });
  const chk = VP.canGenerate(d, p, p.steps[1]);
  for (const code of ['CHAR_NONE', 'NO_PRODUCT']) assert.ok(chk.reasons.map(r => r.code).includes(code), code);
  p.characterIds = [d.library.characters[0].id];
  p.activeProductId = d.library.products[0].id;
  assert.equal(VP.canGenerate(d, p, p.steps[1]).ok, true);
});

/* --------------------------------------------------------------- D. backup v2 */
test('D1. Backup "project" hanya membawa entitas yang dirujuk (termasuk template semua langkah); backup "all" membawa seluruh bank', () => {
  const d = freshData();
  d.library.products.push(VP.createProduct({ name: 'Lain', visual: 'v', consistency: 'c' }));
  const bk = VP.createBackup(d, 'project', d.projects[0].id);
  assert.equal(bk.version, 2);
  assert.equal(VP.validateBackup(bk).ok, true);
  assert.equal(bk.library.products.length, 1);
  assert.equal(bk.library.characters.length, 2);
  assert.equal(bk.library.templates.length, 3, 'template tiga langkah alur (F, A, E)');
  assert.equal(bk.projects[0].steps.length, 3);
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
  const active = VP.getActiveProject(res.data);
  const chk = VP.canGenerate(res.data, active, active.steps[0]);
  assert.equal(chk.ok, false);
  assert.ok(chk.reasons.some(r => r.code === 'CHAR_NONE'));
});

test('D1c. Impor backup v1 tetap didukung (dimigrasikan saat impor)', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  const c = VP.getCharacters(d, p)[0];
  VP.saveCharacter(c, Object.assign({}, c.fields, { name: 'Talent Lama' }));
  const legacyProjectObj = Object.assign({}, jsonClone(p), { products: [VP.getActiveProduct(d, p)], templates: d.library.templates, character: c });
  const bk = { format: 'vidprompt-backup', version: 1, kind: 'project', projects: [legacyProjectObj], activeProjectId: p.id };
  assert.equal(VP.validateBackup(bk).ok, true);
  const res = VP.applyBackup(freshData(), bk, { mode: 'copy' });
  assert.equal(res.added, 1);
  const imported = res.data.projects[res.data.projects.length - 1];
  assert.equal(VP.getCharacters(res.data, imported)[0].fields.name, 'Talent Lama');
  assert.equal(res.data.library.characters.length, 3);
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
test('E1. Project contoh: alur tiga langkah, dua karakter, detail sesuai, tidak ada link/klaim karangan', () => {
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
  const chars = VP.getCharacters(d, p);
  assert.equal(chars.length, 2);
  assert.match(chars[0].fields.appearance, /rambut hitam pendek/i);
  assert.match(chars[0].fields.appearance, /kaos hitam polos/i);
  assert.match(chars[0].fields.appearance, /sneakers putih/i);
  assert.match(chars[1].fields.name, /Talent pendamping/);
  assert.equal(d.library.templates.length, 6);
  assert.deepEqual(d.library.templates.map(t => t.name), ['Ide Cerita Produk & Character', 'Storyboard Video Produk', 'Gambar Storyboard atau Infografis', 'Prompt Video Bagian 1', 'Prompt Video Bagian 2', 'Prompt Video Produk Tunggal']);
  assert.deepEqual(p.steps.map(s => s.nama), ['Ide cerita produk & karakter', 'Storyboard', 'Prompt video']);
  const s2 = p.steps[1], s3 = p.steps[2];
  const adegan = VP.stepInputs(s3).adegan;
  assert.match(adegan, /lempar celana/i);
  assert.match(adegan, /ujung kaki/i);
  assert.match(adegan, /memakai celana/i);
  assert.match(adegan, /final shot/i);
  const gaya = VP.stepInputs(s2).tujuan;
  for (const s of ['9:16', 'handheld', 'shallow depth of field', 'ASMR', 'tanpa musik', 'tanpa voiceover', 'tanpa teks']) assert.ok(gaya.includes(s), s);
  const env = VP.stepInputs(s2).catatan;
  for (const s of ['beige', 'sprei abu muda', 'meja samping kayu', 'cahaya natural']) assert.ok(env.includes(s), s);
  for (const st of p.steps) assert.equal(VP.canGenerate(d, p, st).ok, true, 'langkah ' + st.nama + ' siap generate');
});

test('E2. Data bertahan setelah diserialisasi & dimuat ulang (simulasi tutup/buka aplikasi); core bebas jaringan', () => {
  const d = freshData();
  const p = VP.getActiveProject(d);
  const r = VP.buildPrompt(d, p, p.steps[0]); p.history.unshift(VP.historyEntry(r, p));
  const prod = VP.createProduct({ name: 'X <script>alert(1)</script>', category: 'Kat', visual: 'v', consistency: 'c', link: 'https://shopee.co.id/x', referencePhoto: { name: 'a.png', dataUrl: 'data:image/png;base64,AAAA' } });
  d.library.products.push(prod); p.activeProductId = prod.id;
  const reloaded = VP.normalizeData(JSON.parse(JSON.stringify(d)));
  const q = VP.getActiveProject(reloaded);
  assert.equal(q.id, p.id);
  assert.equal(reloaded.library.products.length, 2);
  assert.equal(q.history.length, 1);
  assert.equal(q.history[0].content, r.content);
  assert.equal(q.steps.length, 3);
  assert.equal(VP.getCharacters(reloaded, q)[0].locked, true);
  assert.equal(reloaded.library.products[1].referencePhoto.dataUrl, 'data:image/png;base64,AAAA');
  assert.equal(VP.buildPrompt(reloaded, q, q.steps[0]).meta.productName, 'X <script>alert(1)</script>', 'data pengguna disimpan apa adanya (di-escape saat dirender UI)');
  const src = require('fs').readFileSync(require.resolve('../app/src/main/assets/www/core.js'), 'utf8');
  for (const bad of ['fetch(', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'import(']) assert.ok(!src.includes(bad), 'core.js bebas ' + bad);
});
