/* ============================================================================
 * VidPrompt — core.js
 * Logika murni (tanpa DOM): model data, validasi, penyusun prompt, CSV, backup.
 * Bisa dipakai di browser (window.VP) dan di Node (untuk pengujian).
 * ==========================================================================*/
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.VP = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var FORMAT_VERSION = 1;
  var BACKUP_FORMAT = 'vidprompt-backup';
  var MARKERS = ['belum diketahui', 'tidak berlaku'];
  var MAX_TEXT = 20000;
  var MAX_PHOTO_BYTES = 3 * 1024 * 1024;

  /* ---------------------------------------------------------------- util */
  function uid(prefix) {
    var chars = 'abcdefghijklmnopqrstuvwxyz0123456789', rnd = '';
    for (var i = 0; i < 10; i++) rnd += chars.charAt(Math.floor(Math.random() * chars.length));
    return prefix + '_' + Date.now().toString(36) + '_' + rnd;
  }
  function nowIso() { return new Date().toISOString(); }
  function str(v) { return (v === null || v === undefined) ? '' : String(v); }
  function trim(v) { return str(v).trim(); }
  function norm(s) { return trim(s).toLowerCase().replace(/\s+/g, ' '); }
  function isMarker(v) { return MARKERS.indexOf(norm(v)) !== -1; }
  function isBlank(v) { return trim(v) === ''; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function isValidLink(v) { return /^https?:\/\/[^\s\/.]+\.[^\s]{2,}(\/\S*)?$/i.test(trim(v)); }
  function sanitizeText(v) {
    return str(v)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .slice(0, MAX_TEXT);
  }
  function slug(s) {
    return norm(s).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32) || 'input';
  }

  /* ------------------------------------------------------- definisi field */
  var CHAR_FIELDS = [
    { key: 'name', label: 'Nama persona atau talent', hint: 'Nama yang dipakai di prompt. Jangan mengarang identitas.' },
    { key: 'age', label: 'Usia', hint: 'Jika relevan. Jika tidak, tulis “Tidak berlaku”.' },
    { key: 'family', label: 'Anak atau anggota keluarga', hint: 'Jika relevan. Jika tidak, tulis “Tidak berlaku”.' },
    { key: 'traits', label: 'Ciri khas', hint: '' },
    { key: 'voice', label: 'Suara dan sudut pandang', hint: '' },
    { key: 'pronounsAllowed', label: 'Kata ganti yang boleh dipakai', hint: '' },
    { key: 'pronounsForbidden', label: 'Kata ganti yang dilarang', hint: 'Jika tidak ada, tulis “Tidak berlaku”.' },
    { key: 'greetingsForbidden', label: 'Sapaan yang dilarang', hint: 'Jika tidak ada, tulis “Tidak berlaku”.' },
    { key: 'topicsAllowed', label: 'Topik yang boleh dibahas', hint: '' },
    { key: 'topicsForbidden', label: 'Topik yang pantang', hint: 'Jika tidak ada, tulis “Tidak berlaku”.' },
    { key: 'honesty', label: 'Aturan kejujuran produk', hint: '' },
    { key: 'styleForbidden', label: 'Kata dan gaya yang dilarang', hint: 'Jika tidak ada, tulis “Tidak berlaku”.' },
    { key: 'appearance', label: 'Penampilan talent yang perlu dijaga konsisten', hint: 'Jika relevan. Jika tidak, tulis “Tidak berlaku”.' }
  ];

  // soft = boleh diisi penanda “Belum diketahui” / “Tidak berlaku” (bila template membutuhkannya)
  var PRODUCT_FIELDS = [
    { key: 'name', label: 'Nama produk', soft: false, hint: 'Wajib untuk semua template.' },
    { key: 'link', label: 'Link produk Shopee atau link referensi', soft: true, hint: 'Harus diawali http:// atau https:// jika diisi. Validasi format saja — halaman tidak diperiksa. Jika belum ada, tulis “Belum diketahui”.' },
    { key: 'category', label: 'Kategori produk', soft: false, hint: 'Contoh: Fashion pria.' },
    { key: 'problem', label: 'Masalah atau kebutuhan yang relevan dengan produk', soft: true, hint: '' },
    { key: 'experience', label: 'Pengalaman nyata yang spesifik', soft: true, hint: 'Jika tidak tersedia, tulis “Belum diketahui” — jangan dikarang.' },
    { key: 'weakness', label: 'Satu kekurangan yang jujur', soft: true, hint: 'Jika memang diketahui. Jika tidak, tulis “Belum diketahui”.' },
    { key: 'alternatives', label: 'Alternatif yang pernah dicoba', soft: true, hint: 'Jika memang ada. Jika tidak, tulis “Tidak berlaku” atau “Belum diketahui”.' },
    { key: 'visual', label: 'Warna, bahan, bentuk, dan detail visual produk', soft: false, hint: 'Wajib untuk semua template.' },
    { key: 'consistency', label: 'Detail produk yang wajib konsisten dalam gambar atau video', soft: false, hint: 'Wajib untuk semua template.' }
  ];
  var SOFT_KEYS = PRODUCT_FIELDS.filter(function (f) { return f.soft; }).map(function (f) { return f.key; });

  function charField(key) {
    for (var i = 0; i < CHAR_FIELDS.length; i++) if (CHAR_FIELDS[i].key === key) return CHAR_FIELDS[i];
    return null;
  }
  function productField(key) {
    for (var i = 0; i < PRODUCT_FIELDS.length; i++) if (PRODUCT_FIELDS[i].key === key) return PRODUCT_FIELDS[i];
    return null;
  }

  /* ------------------------------------------------------------ template */
  var TEMPLATE_DEFS = [
    {
      key: 'A',
      name: 'Storyboard Video Produk',
      description: 'Storyboard dua bagian (masing-masing 10 detik) dalam tabel Timestamp | Visual | SFX.',
      instructions: [
        'Buat storyboard video produk Shopee dalam dua bagian, masing-masing 10 detik (total ±20 detik).',
        'Sajikan sebagai tabel dengan tiga kolom: Timestamp | Visual | SFX.',
        '',
        'Aturan:',
        '- Bagian 1 (0–10 detik): perkenalkan produk sesuai BAHAN, tunjukkan detail visual yang wajib konsisten.',
        '- Bagian 2 (10–20 detik): tunjukkan pemakaian/gerakan produk oleh talent sesuai Character Bible.',
        '- Setiap baris tabel memuat rentang timestamp, deskripsi visual yang konkret (komposisi, gerakan, angle kamera), dan SFX yang realistis.',
        '- Jangan menulis dialog atau voiceover kecuali diminta pada input tambahan.',
        '- Gaya, lingkungan, dan detail mengikuti BAHAN pengguna; jangan menambah fakta produk yang tidak ada.',
        '',
        'Tujuan & gaya video: {{input.tujuan}}',
        'Catatan tambahan: {{input.catatan}}'
      ].join('\n'),
      requiredSoft: ['problem'],
      extraInputs: [
        { id: 'tujuan', label: 'Tujuan & gaya video', required: false, placeholder: 'Contoh: iklan produk realistis, vertikal 9:16, handheld, ASMR tanpa musik/voiceover/teks' },
        { id: 'catatan', label: 'Catatan tambahan', required: false, placeholder: 'Opsional' }
      ]
    },
    {
      key: 'B',
      name: 'Gambar Storyboard atau Infografis',
      description: 'Prompt gambar storyboard/infografis berdasarkan storyboard yang diberikan pengguna.',
      instructions: [
        'Buat prompt untuk menghasilkan gambar storyboard atau infografis berdasarkan storyboard yang diberikan pengguna di bawah.',
        '- Pecah storyboard menjadi panel gambar (satu panel per shot penting) dengan konsistensi produk, talent, dan lingkungan di semua panel.',
        '- Untuk setiap panel, tulis: deskripsi komposisi, angle kamera, ekspresi/gerakan talent, detail produk yang wajib terlihat, palet warna, dan pencahayaan.',
        '- Sertakan instruksi konsistensi: gunakan referensi produk dan talent yang sama untuk semua panel; jangan mengubah warna, bahan, atau bentuk produk.',
        '- Jika storyboard pengguna tidak lengkap, tanyakan atau tandai bagian yang belum tersedia — jangan mengarang adegan.',
        '- Format output: daftar panel bernomor, lalu satu paragraf “prompt gambar” siap pakai untuk setiap panel.',
        '',
        'Storyboard pengguna: {{input.storyboard}}',
        'Gaya gambar & lingkungan: {{input.gaya}}'
      ].join('\n'),
      requiredSoft: [],
      extraInputs: [
        { id: 'storyboard', label: 'Storyboard (tabel dari Template A)', required: true, placeholder: 'Tempel tabel storyboard dari hasil Template A' },
        { id: 'gaya', label: 'Gaya gambar & lingkungan', required: false, placeholder: 'Opsional' }
      ]
    },
    {
      key: 'C',
      name: 'Prompt Video Bagian 1',
      description: 'Satu prompt video pertama (0–10 detik) berdasarkan storyboard pengguna.',
      instructions: [
        'Buat SATU prompt video untuk bagian pertama (0–10 detik) berdasarkan storyboard yang diberikan pengguna.',
        '- Prompt ditujukan untuk model video (text-to-video / image-to-video) dan harus berdiri sendiri (self-contained).',
        '- Muat: durasi, rasio aspek, gaya visual, lingkungan, adegan shot demi shot, gerakan kamera, gerakan talent, detail produk yang wajib konsisten, dan SFX/-suara.',
        '- Sebutkan penggunaan foto referensi produk/talent jika foto itu tersedia di BAHAN; jika tidak tersedia, tulis bahwa foto referensi belum tersedia dan detail visual hanya boleh mengikuti BAHAN.',
        '- Jangan menambah fakta, manfaat, atau pengalaman yang tidak ada di BAHAN.',
        '',
        'Storyboard pengguna: {{input.storyboard}}',
        'Adegan bagian 1: {{input.adegan}}',
        'Gaya, lingkungan, catatan: {{input.gaya}}'
      ].join('\n'),
      requiredSoft: [],
      extraInputs: [
        { id: 'storyboard', label: 'Storyboard (tabel dari Template A)', required: true, placeholder: 'Tempel tabel storyboard dari hasil Template A' },
        { id: 'adegan', label: 'Adegan bagian 1', required: true, placeholder: 'Gerakan/shot yang harus muncul di bagian 1' },
        { id: 'gaya', label: 'Gaya, lingkungan, catatan', required: false, placeholder: 'Opsional' }
      ]
    },
    {
      key: 'D',
      name: 'Prompt Video Bagian 2',
      description: 'Satu prompt video kedua (10–20 detik) dengan referensi yang sama seperti bagian 1.',
      instructions: [
        'Buat SATU prompt video untuk bagian kedua (10–20 detik) berdasarkan storyboard yang diberikan pengguna.',
        '- Prompt ditujukan untuk model video (text-to-video / image-to-video) dan harus berdiri sendiri (self-contained).',
        '- Muat: durasi, rasio aspek, gaya visual, lingkungan, adegan shot demi shot, gerakan kamera, gerakan talent, detail produk yang wajib konsisten, dan SFX/suara.',
        '- Instruksikan penggunaan referensi yang SAMA dengan bagian 1 (foto referensi produk, foto talent, dan frame akhir bagian 1) untuk menjaga konsistensi tampilan, warna, dan lingkungan.',
        '- Sebutkan penggunaan foto referensi produk/talent jika foto itu tersedia di BAHAN; jika tidak tersedia, tulis bahwa foto referensi belum tersedia dan detail visual hanya boleh mengikuti BAHAN.',
        '- Jangan menambah fakta, manfaat, atau pengalaman yang tidak ada di BAHAN.',
        '',
        'Storyboard pengguna: {{input.storyboard}}',
        'Adegan bagian 2: {{input.adegan}}',
        'Gaya, lingkungan, catatan: {{input.gaya}}'
      ].join('\n'),
      requiredSoft: [],
      extraInputs: [
        { id: 'storyboard', label: 'Storyboard (tabel dari Template A)', required: true, placeholder: 'Tempel tabel storyboard dari hasil Template A' },
        { id: 'adegan', label: 'Adegan bagian 2', required: true, placeholder: 'Gerakan/shot yang harus muncul di bagian 2' },
        { id: 'gaya', label: 'Gaya, lingkungan, catatan', required: false, placeholder: 'Opsional' }
      ]
    },
    {
      key: 'E',
      name: 'Prompt Video Produk Tunggal',
      description: 'Satu prompt video produk berdasarkan durasi, gaya, adegan, dan detail dari pengguna.',
      instructions: [
        'Buat SATU prompt video produk berdasarkan durasi, gaya, adegan, dan detail yang diberikan pengguna.',
        '- Prompt harus berdiri sendiri dan siap ditempel ke model video.',
        '- Muat: durasi, gaya, adegan shot demi shot, lingkungan, pencahayaan, gerakan kamera, detail produk yang wajib konsisten, serta suara/ASMR sesuai Character Bible.',
        '- Sebutkan penggunaan foto referensi produk/talent jika foto itu tersedia di BAHAN; jika tidak tersedia, tulis bahwa foto referensi belum tersedia dan detail visual hanya boleh mengikuti BAHAN.',
        '- Jangan menambah fakta, manfaat, harga, atau pengalaman yang tidak ada di BAHAN.',
        '',
        'Durasi: {{input.durasi}}',
        'Gaya: {{input.gayaVideo}}',
        'Adegan: {{input.adegan}}',
        'Detail tambahan: {{input.detail}}'
      ].join('\n'),
      requiredSoft: ['problem'],
      extraInputs: [
        { id: 'durasi', label: 'Durasi', required: true, placeholder: 'Contoh: 15 detik' },
        { id: 'gayaVideo', label: 'Gaya', required: true, placeholder: 'Contoh: vertikal 9:16, iklan realistis, handheld, ASMR' },
        { id: 'adegan', label: 'Adegan', required: true, placeholder: 'Shot demi shot yang diinginkan' },
        { id: 'detail', label: 'Detail tambahan', required: false, placeholder: 'Opsional' }
      ]
    }
  ];

  function createTemplate(def) {
    def = def || {};
    var inputs = Array.isArray(def.extraInputs) ? def.extraInputs : [];
    return {
      id: def.id || uid('tpl'),
      key: def.key || '',
      name: trim(def.name) || 'Template baru',
      description: trim(def.description),
      instructions: sanitizeText(def.instructions),
      requiredSoft: (Array.isArray(def.requiredSoft) ? def.requiredSoft : []).filter(function (k) { return SOFT_KEYS.indexOf(k) !== -1; }),
      extraInputs: inputs.map(function (i) {
        return { id: slug(i.id || i.label), label: trim(i.label) || 'Input', required: !!i.required, placeholder: trim(i.placeholder) };
      }),
      builtIn: !!def.builtIn,
      createdAt: def.createdAt || nowIso(),
      updatedAt: def.updatedAt || nowIso()
    };
  }
  function defaultTemplates() {
    return TEMPLATE_DEFS.map(function (d) { return createTemplate({ key: d.key, name: d.name, description: d.description, instructions: d.instructions, requiredSoft: d.requiredSoft, extraInputs: d.extraInputs, builtIn: true }); });
  }
  function normalizeTemplate(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var t = createTemplate(raw);
    if (raw.id) t.id = sanitizeText(raw.id).slice(0, 64);
    return t;
  }

  /* ------------------------------------------------------------- product */
  function createProduct(attrs) {
    attrs = attrs || {};
    var p = { id: attrs.id || uid('prd'), referencePhoto: null, createdAt: attrs.createdAt || nowIso(), updatedAt: nowIso() };
    PRODUCT_FIELDS.forEach(function (f) { p[f.key] = sanitizeText(attrs[f.key]); });
    if (attrs.referencePhoto && attrs.referencePhoto.dataUrl) p.referencePhoto = { name: sanitizeText(attrs.referencePhoto.name).slice(0, 200) || 'foto', dataUrl: String(attrs.referencePhoto.dataUrl) };
    return p;
  }
  function normalizeProduct(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var attrs = { id: (typeof raw.id === 'string' && raw.id) ? raw.id.slice(0, 64) : undefined, createdAt: raw.createdAt };
    PRODUCT_FIELDS.forEach(function (f) { attrs[f.key] = sanitizeText(raw[f.key]); });
    var ph = raw.referencePhoto;
    if (ph && typeof ph === 'object' && typeof ph.dataUrl === 'string' && /^data:image\/(png|jpeg|jpg|webp);base64,/.test(ph.dataUrl) && ph.dataUrl.length <= MAX_PHOTO_BYTES) {
      attrs.referencePhoto = { name: sanitizeText(ph.name).slice(0, 200) || 'foto', dataUrl: ph.dataUrl };
    }
    return createProduct(attrs);
  }

  /* ------------------------------------------------- character & project */
  function emptyCharFields() {
    var o = {};
    CHAR_FIELDS.forEach(function (f) { o[f.key] = ''; });
    return o;
  }
  function createProject(opts) {
    opts = opts || {};
    var templates = opts.templates || defaultTemplates();
    var p = {
      id: opts.id || uid('prj'),
      name: trim(opts.name) || 'Project baru',
      code: trim(opts.code) || 'PRJ-001',
      isSample: !!opts.isSample,
      createdAt: opts.createdAt || nowIso(),
      updatedAt: nowIso(),
      character: { fields: opts.characterFields ? clone(opts.characterFields) : emptyCharFields(), locked: !!opts.locked, log: [] },
      products: [],
      activeProductId: null,
      templates: templates,
      activeTemplateId: templates[0] ? templates[0].id : null,
      drafts: {},
      history: []
    };
    if (opts.initialLog) p.character.log.push({ at: nowIso(), text: sanitizeText(opts.initialLog).slice(0, 500) });
    return p;
  }
  function normalizeLog(log) {
    if (!Array.isArray(log)) return [];
    return log.filter(function (e) { return e && typeof e === 'object'; }).slice(0, 500).map(function (e) {
      return { at: (typeof e.at === 'string' && !isNaN(Date.parse(e.at))) ? e.at : nowIso(), text: sanitizeText(e.text).slice(0, 500) };
    });
  }
  function normalizeHistory(h) {
    if (!h || typeof h !== 'object' || typeof h.content !== 'string') return null;
    return {
      id: (typeof h.id === 'string' && h.id) ? h.id.slice(0, 64) : uid('hst'),
      at: (typeof h.at === 'string' && !isNaN(Date.parse(h.at))) ? h.at : nowIso(),
      projectName: sanitizeText(h.projectName).slice(0, 200),
      projectCode: sanitizeText(h.projectCode).slice(0, 50),
      productName: sanitizeText(h.productName).slice(0, 200),
      templateName: sanitizeText(h.templateName).slice(0, 200),
      content: sanitizeText(h.content),
      isDemo: !!h.isDemo
    };
  }
  function normalizeProject(raw) {
    var p = (raw && typeof raw === 'object') ? raw : {};
    var proj = {
      id: (typeof p.id === 'string' && p.id) ? p.id.slice(0, 64) : uid('prj'),
      name: (typeof p.name === 'string' && sanitizeText(p.name)) ? sanitizeText(p.name).slice(0, 200) : 'Project tanpa nama',
      code: (typeof p.code === 'string' && sanitizeText(p.code)) ? sanitizeText(p.code).slice(0, 50) : 'PRJ-000',
      isSample: !!p.isSample,
      createdAt: (typeof p.createdAt === 'string') ? p.createdAt : nowIso(),
      updatedAt: (typeof p.updatedAt === 'string') ? p.updatedAt : nowIso()
    };
    var c = (p.character && typeof p.character === 'object') ? p.character : {};
    var cf = (c.fields && typeof c.fields === 'object') ? c.fields : {};
    var fields = emptyCharFields();
    CHAR_FIELDS.forEach(function (f) { fields[f.key] = sanitizeText(cf[f.key]); });
    proj.character = { fields: fields, locked: !!c.locked, log: normalizeLog(c.log) };
    proj.products = Array.isArray(p.products) ? p.products.map(normalizeProduct).filter(Boolean) : [];
    proj.templates = Array.isArray(p.templates) ? p.templates.map(normalizeTemplate).filter(Boolean) : [];
    if (!proj.templates.length) proj.templates = defaultTemplates();
    proj.activeProductId = proj.products.some(function (x) { return x.id === p.activeProductId; }) ? p.activeProductId : (proj.products[0] ? proj.products[0].id : null);
    proj.activeTemplateId = proj.templates.some(function (x) { return x.id === p.activeTemplateId; }) ? p.activeTemplateId : proj.templates[0].id;
    proj.history = Array.isArray(p.history) ? p.history.map(normalizeHistory).filter(Boolean) : [];
    proj.drafts = {};
    if (p.drafts && typeof p.drafts === 'object') {
      Object.keys(p.drafts).forEach(function (tid) {
        var d = p.drafts[tid];
        if (d && typeof d === 'object' && !Array.isArray(d)) {
          var o = {};
          Object.keys(d).forEach(function (k) { if (typeof d[k] === 'string') o[sanitizeText(k).slice(0, 64)] = sanitizeText(d[k]); });
          proj.drafts[sanitizeText(tid).slice(0, 64)] = o;
        }
      });
    }
    return proj;
  }
  function normalizeData(raw) {
    var d = {
      formatVersion: FORMAT_VERSION,
      schema: 'vidprompt-data',
      projects: [],
      activeProjectId: null,
      savedAt: nowIso()
    };
    if (raw && Array.isArray(raw.projects)) {
      d.projects = raw.projects.map(normalizeProject);
    }
    if (!d.projects.length) {
      var sample = createSampleProject();
      d.projects = [sample];
      d.activeProjectId = sample.id;
    } else if (!d.projects.some(function (p) { return p.id === raw.activeProjectId; })) {
      d.activeProjectId = d.projects[0].id;
    } else {
      d.activeProjectId = raw.activeProjectId;
    }
    return d;
  }
  function createEmptyData() {
    var p = createProject({ name: 'Project baru', code: 'PRJ-001' });
    return { formatVersion: FORMAT_VERSION, schema: 'vidprompt-data', projects: [p], activeProjectId: p.id, savedAt: nowIso() };
  }

  /* --------------------------------------------------------- data contoh */
  var SAMPLE_ENV = 'Kamar minimalis; dinding beige terang; kasur kayu dengan sprei abu muda; meja samping kayu; cahaya natural siang yang lembut.';
  var SAMPLE_STYLE = 'Video vertikal 9:16; iklan produk realistis; kamera handheld; shallow depth of field; ASMR tanpa musik, tanpa voiceover, dan tanpa teks di video.';

  function createSampleProject() {
    var templates = defaultTemplates();
    var byKey = {};
    templates.forEach(function (t) { byKey[t.key] = t; });
    var charFields = {
      name: 'Belum diketahui',
      age: 'Belum diketahui (hanya disebut “pria muda”)',
      family: 'Belum diketahui',
      traits: 'Pria muda Indonesia.',
      voice: 'Tidak berlaku (gaya contoh: ASMR tanpa voiceover)',
      pronounsAllowed: 'Belum diketahui',
      pronounsForbidden: 'Belum diketahui',
      greetingsForbidden: 'Belum diketahui',
      topicsAllowed: 'Produk Celana Jogger Baho (data contoh, belum diverifikasi).',
      topicsForbidden: 'Belum diketahui',
      honesty: 'Jangan mengklaim spesifikasi, pengalaman pemakaian, kekurangan, manfaat, atau harga yang tidak tertulis di BAHAN. Sebut kekurangan hanya jika tercantum di BAHAN.',
      styleForbidden: 'Musik, voiceover, teks di video (sesuai gaya contoh ASMR). Klaim berlebihan dilarang.',
      appearance: 'Rambut hitam pendek; kaos hitam polos; sneakers putih. Jaga konsistensi tampilan talent di semua shot.'
    };
    var p = createProject({
      name: 'Contoh Video Produk',
      code: 'CONTOH-001',
      isSample: true,
      templates: templates,
      characterFields: charFields,
      locked: true,
      initialLog: 'Character contoh dibuat dari DATA CONTOH (rekonstruksi materi pengguna, belum diverifikasi) dan dikunci.'
    });
    var prod = createProduct({
      name: 'Celana Jogger Baho',
      link: 'Belum diketahui',
      category: 'Fashion pria',
      problem: 'Belum diketahui',
      experience: 'Belum diketahui',
      weakness: 'Belum diketahui',
      alternatives: 'Belum diketahui',
      visual: 'Warna hitam pekat; pinggang karet; tali serut hitam dengan ujung metal silver; kantong samping; jahitan samping rapi; ujung kaki karet ribbed elastis; bahan terlihat matte dan tidak mengkilap.',
      consistency: 'Hitam pekat; pinggang karet; tali serut hitam ujung metal silver; kantong samping; jahitan samping rapi; ujung kaki karet ribbed elastis; bahan matte tidak mengkilap — harus sama di semua shot.'
    });
    p.products = [prod];
    p.activeProductId = prod.id;
    p.activeTemplateId = byKey.A.id;
    p.drafts[byKey.A.id] = { tujuan: SAMPLE_STYLE, catatan: SAMPLE_ENV };
    p.drafts[byKey.B.id] = { storyboard: '', gaya: SAMPLE_ENV + '\n' + SAMPLE_STYLE };
    p.drafts[byKey.C.id] = { storyboard: '', adegan: 'Lempar celana; detail kain; pinggang; kantong; jahitan; dan ujung kaki.', gaya: SAMPLE_ENV + '\n' + SAMPLE_STYLE };
    p.drafts[byKey.D.id] = { storyboard: '', adegan: 'Memakai celana; berjalan; pose depan dan samping; gerakan; duduk; dan final shot.', gaya: SAMPLE_ENV + '\n' + SAMPLE_STYLE };
    p.drafts[byKey.E.id] = { durasi: '2 × 10 detik (total ±20 detik) — sesuaikan jika perlu', gayaVideo: SAMPLE_STYLE, adegan: 'Bagian 1: lempar celana, detail kain, pinggang, kantong, jahitan, dan ujung kaki.\nBagian 2: memakai celana, berjalan, pose depan dan samping, gerakan, duduk, dan final shot.', detail: SAMPLE_ENV };
    return p;
  }

  /* -------------------------------------------------------------- akses */
  function getProject(data, id) {
    for (var i = 0; i < data.projects.length; i++) if (data.projects[i].id === id) return data.projects[i];
    return null;
  }
  function getActiveProject(data) { return getProject(data, data.activeProjectId) || data.projects[0] || null; }
  function getProduct(project, id) {
    for (var i = 0; i < project.products.length; i++) if (project.products[i].id === id) return project.products[i];
    return null;
  }
  function getActiveProduct(project) { return project ? getProduct(project, project.activeProductId) : null; }
  function getTemplate(project, id) {
    for (var i = 0; i < project.templates.length; i++) if (project.templates[i].id === id) return project.templates[i];
    return null;
  }
  function getActiveTemplate(project) { return project ? getTemplate(project, project.activeTemplateId) : null; }
  function getInputs(project, template) {
    return (project.drafts && project.drafts[template.id]) || {};
  }

  /* ---------------------------------------------------------- validasi */
  function characterStatus(project) {
    var c = project.character || { fields: {}, locked: false };
    var missing = CHAR_FIELDS.filter(function (f) { return isBlank(c.fields[f.key]); }).map(function (f) { return f.label; });
    return { locked: !!c.locked, complete: missing.length === 0, missing: missing, canPrompt: !!c.locked && missing.length === 0 };
  }
  function productMissingFields(product, template) {
    var missing = [];
    var req = (template && Array.isArray(template.requiredSoft)) ? template.requiredSoft : [];
    PRODUCT_FIELDS.forEach(function (f) {
      var v = trim(product[f.key]);
      var needed = !f.soft || req.indexOf(f.key) !== -1;
      if (!needed) return;
      if (v === '') { missing.push({ key: f.key, label: f.label, reason: 'Belum diisi' }); return; }
      if (!f.soft && isMarker(v)) { missing.push({ key: f.key, label: f.label, reason: 'Isi dengan informasi nyata, bukan penanda “' + trim(v) + '”' }); return; }
      if (f.key === 'link' && !isMarker(v) && !isValidLink(v)) { missing.push({ key: f.key, label: f.label, reason: 'Link harus diawali http:// atau https://' }); }
    });
    return missing;
  }
  function productStatus(project, product, template) {
    var tpl = template || getActiveTemplate(project);
    var missing = productMissingFields(product, tpl);
    return { complete: missing.length === 0, missing: missing, templateName: tpl ? tpl.name : '' };
  }
  function validateInputs(template, inputs) {
    var missing = [];
    (template.extraInputs || []).forEach(function (i) {
      if (i.required && isBlank(inputs[i.id])) missing.push(i.label);
    });
    return missing;
  }
  /**
   * Menyimpan Character Bible dan menguncinya. Mengembalikan {ok, missing, changed, logAdded}.
   * Catatan log hanya dibuat jika ada field yang berubah (atau saat penguncian pertama).
   */
  function saveCharacter(project, newFields) {
    var c = project.character;
    var wasLocked = !!c.locked;
    var after = {}, missing = [];
    CHAR_FIELDS.forEach(function (f) {
      var v = trim(newFields ? newFields[f.key] : '');
      after[f.key] = v;
      if (!v) missing.push(f.label);
    });
    if (missing.length) return { ok: false, missing: missing, changed: [], logAdded: false };
    var changed = CHAR_FIELDS.filter(function (f) { return trim(c.fields[f.key]) !== after[f.key]; });
    c.fields = after;
    c.locked = true;
    var logAdded = false;
    if (changed.length) {
      c.log.push({ at: nowIso(), text: wasLocked ? 'Mengubah: ' + changed.map(function (f) { return f.label; }).join(', ') : 'Character Bible diisi dan dikunci (pengisian awal).' });
      logAdded = true;
    } else if (!wasLocked) {
      c.log.push({ at: nowIso(), text: 'Character Bible dikunci.' });
      logAdded = true;
    }
    return { ok: true, missing: [], changed: changed, logAdded: logAdded };
  }
  function canGenerate(project) {
    var reasons = [];
    var cs = characterStatus(project);
    if (!cs.locked) reasons.push({ code: 'CHAR_UNLOCKED', text: 'Character Bible belum dikunci.' });
    if (!cs.complete) reasons.push({ code: 'CHAR_INCOMPLETE', text: 'Character Bible belum lengkap: ' + cs.missing.join(', ') });
    var product = getActiveProduct(project);
    var template = getActiveTemplate(project);
    if (!product) reasons.push({ code: 'NO_PRODUCT', text: 'Belum ada produk aktif. Tambahkan produk di menu Produk.' });
    if (!template) reasons.push({ code: 'NO_TEMPLATE', text: 'Belum ada template aktif. Pilih template di menu Template.' });
    var missingFields = [], missingInputs = [];
    if (product && template) {
      missingFields = productMissingFields(product, template);
      if (missingFields.length) reasons.push({ code: 'BAHAN_INCOMPLETE', text: 'BAHAN produk belum lengkap: ' + missingFields.map(function (m) { return m.label; }).join(', ') });
      missingInputs = validateInputs(template, getInputs(project, template));
      if (missingInputs.length) reasons.push({ code: 'INPUT_MISSING', text: 'Input template belum diisi: ' + missingInputs.join(', ') });
    }
    return { ok: reasons.length === 0, reasons: reasons, missingFields: missingFields, missingInputs: missingInputs, character: cs, product: product, template: template };
  }

  /* ----------------------------------------------------------- prompt */
  function annotate(value) {
    var v = trim(value);
    if (v === '') return 'Belum diisi → JANGAN ditebak; tandai sebagai belum tersedia.';
    if (isMarker(v)) return v + ' → JANGAN ditebak dan JANGAN diasumsikan. Sebut sebagai belum tersedia atau tanyakan kepada pengguna.';
    return v;
  }
  var PROD_ALIASES = { nama: 'name', name: 'name', link: 'link', kategori: 'category', category: 'category', masalah: 'problem', problem: 'problem', pengalaman: 'experience', experience: 'experience', kekurangan: 'weakness', weakness: 'weakness', alternatif: 'alternatives', alternatives: 'alternatives', visual: 'visual', konsistensi: 'consistency', consistency: 'consistency' };
  var CHAR_ALIASES = { nama: 'name', name: 'name', usia: 'age', age: 'age', keluarga: 'family', family: 'family', cirikhas: 'traits', traits: 'traits', suara: 'voice', voice: 'voice', katagantiboleh: 'pronounsAllowed', pronounsallowed: 'pronounsAllowed', katagantilarang: 'pronounsForbidden', pronounsforbidden: 'pronounsForbidden', sapaanlarang: 'greetingsForbidden', greetingsforbidden: 'greetingsForbidden', topikboleh: 'topicsAllowed', topicsallowed: 'topicsAllowed', topikpantang: 'topicsForbidden', topicsforbidden: 'topicsForbidden', kejujuran: 'honesty', honesty: 'honesty', gayalarang: 'styleForbidden', styleforbidden: 'styleForbidden', penampilan: 'appearance', appearance: 'appearance' };
  function aliasKey(map, key) {
    var k = norm(key).replace(/[^a-z]/g, '');
    return map[k] || map[key] || key;
  }
  function fillVariables(text, ctx) {
    return str(text).replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, function (m, path) {
      var parts = path.split('.');
      var head = parts[0].toLowerCase();
      var rest = parts.slice(1).join('.');
      var val;
      if (head === 'input' || head === 'masukan') val = ctx.inputs[parts[1]];
      else if (head === 'produk' || head === 'product') val = ctx.product[aliasKey(PROD_ALIASES, rest)];
      else if (head === 'character' || head === 'karakter') val = ctx.character[aliasKey(CHAR_ALIASES, rest)];
      else if (head === 'project' || head === 'projek') {
        if (rest === 'nama' || rest === 'name') val = ctx.projectName; else if (rest === 'kode' || rest === 'code') val = ctx.projectCode;
      }
      if (val === undefined) return m;
      return trim(val) || '(belum diisi)';
    });
  }
  function buildPrompt(project) {
    var template = getActiveTemplate(project);
    var product = getActiveProduct(project);
    if (!template || !product) return null;
    var inputs = getInputs(project, template);
    var ctx = { inputs: inputs, product: product, character: project.character.fields, projectName: project.name, projectCode: project.code };
    var out = [];
    out.push('KAMU adalah asisten penyusun konten video produk untuk kreator Shopee. Kerjakan tugas di bawah HANYA berdasarkan data yang diberikan.');
    out.push('');
    out.push('## TUGAS — ' + template.name);
    out.push(fillVariables(template.instructions, ctx));
    out.push('');
    out.push('## CHARACTER BIBLE (WAJIB, TERKUNCI — tidak boleh diubah atau dihilangkan)');
    CHAR_FIELDS.forEach(function (f) { out.push('- ' + f.label + ': ' + annotate(project.character.fields[f.key])); });
    out.push('');
    out.push('## BAHAN PRODUK — ' + (trim(product.name) || '(nama belum diisi)'));
    PRODUCT_FIELDS.forEach(function (f) { out.push('- ' + f.label + ': ' + annotate(product[f.key])); });
    var ph = product.referencePhoto;
    if (ph && ph.dataUrl) {
      out.push('- Foto referensi produk: Tersedia (' + ph.name + '). Pengguna melampirkan foto ini sebagai referensi — gunakan sebagai acuan visual; jangan mengarang detail yang tidak terlihat pada foto/BAHAN.');
    } else {
      out.push('- Foto referensi produk: Tidak tersedia → JANGAN mengklaim detail visual di luar BAHAN. Minta pengguna melampirkan foto jika diperlukan.');
    }
    out.push('');
    out.push('## INPUT TAMBAHAN DARI PENGGUNA');
    var any = false;
    (template.extraInputs || []).forEach(function (i) {
      var v = trim(inputs[i.id]);
      if (v) { any = true; out.push('- ' + i.label + ': ' + v); }
      else if (!i.required) { out.push('- ' + i.label + ': (belum diisi)'); }
    });
    if (!any && !(template.extraInputs || []).length) out.push('- Tidak ada.');
    out.push('');
    out.push('## ATURAN KEJUJURAN (WAJIB)');
    out.push('1. Jangan menambahkan fakta, angka, harga, spesifikasi, manfaat, testimoni, atau pengalaman yang tidak tertulis di atas.');
    out.push('2. Setiap informasi bertanda “Belum diketahui” atau “Tidak berlaku” tidak boleh ditebak; sebut sebagai belum tersedia atau tanyakan kepada pengguna.');
    out.push('3. Jika informasi kurang untuk menyelesaikan tugas, tanyakan dulu atau tandai bagian yang belum tersedia — jangan mengisi sendiri.');
    out.push('4. Gunakan hanya kata ganti yang diizinkan; hindari kata ganti, sapaan, topik, serta kata dan gaya yang dilarang di Character Bible.');
    out.push('5. Pertahankan konsistensi talent (penampilan) dan produk (detail yang wajib konsisten) di seluruh bagian.');
    out.push('6. Tulis output dalam Bahasa Indonesia.');
    var content = out.join('\n');
    return {
      id: uid('res'),
      content: content,
      fenced: '```text\n' + content + '\n```',
      meta: { projectName: project.name, projectCode: project.code, productName: product.name, templateName: template.name },
      isDemo: !!project.isSample,
      templateId: template.id,
      productId: product.id
    };
  }
  function metaText(result) {
    var m = result.meta;
    return 'Project: ' + m.projectName + ' (' + m.projectCode + ')\nProduk: ' + m.productName + '\nTemplate: ' + m.templateName;
  }
  function copyFull(result) { return metaText(result) + '\n\n' + result.fenced; }
  function copyContent(result) { return result.content; }
  function historyEntry(result, project) {
    return {
      id: result.id, at: nowIso(), projectName: project.name, projectCode: project.code,
      productName: result.meta.productName, templateName: result.meta.templateName,
      content: result.content, isDemo: !!result.isDemo
    };
  }
  function resultFromHistory(entry) {
    return { id: entry.id, content: entry.content, fenced: '```text\n' + entry.content + '\n```', meta: { projectName: entry.projectName, projectCode: entry.projectCode, productName: entry.productName, templateName: entry.templateName }, isDemo: !!entry.isDemo };
  }

  /* ------------------------------------------------------------ project */
  function suggestCode(data, prefix) {
    prefix = prefix || 'PRJ-';
    var max = 0;
    data.projects.forEach(function (p) {
      var m = new RegExp('^' + prefix.replace(/[-]/g, '\\-') + '(\\d+)$').exec(trim(p.code));
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    var n = max + 1, code;
    do { code = prefix + (n < 1000 ? ('00' + n).slice(-3) : n); n++; } while (data.projects.some(function (p) { return p.code === code; }));
    return code;
  }
  function duplicateProject(project, data) {
    var copy = normalizeProject(clone(project));
    copy.id = uid('prj');
    copy.name = trim(project.name) + ' (salinan)';
    copy.code = suggestCode(data);
    copy.isSample = !!project.isSample;
    copy.createdAt = nowIso();
    copy.updatedAt = nowIso();
    copy.history = []; // riwayat tidak disalin secara default
    copy.character.log = [{ at: nowIso(), text: 'Character disalin dari project “' + trim(project.name) + '”. Data mandiri — perubahan di sini tidak memengaruhi project asal.' }];
    // ID produk & template dibuat baru agar benar-benar mandiri
    var pidMap = {}, tidMap = {};
    copy.products.forEach(function (pr) { var nid = uid('prd'); pidMap[pr.id] = nid; pr.id = nid; });
    copy.templates.forEach(function (t) { var nid = uid('tpl'); tidMap[t.id] = nid; t.id = nid; });
    copy.activeProductId = copy.activeProductId ? (pidMap[copy.activeProductId] || (copy.products[0] && copy.products[0].id)) : (copy.products[0] ? copy.products[0].id : null);
    copy.activeTemplateId = tidMap[copy.activeTemplateId] || copy.templates[0].id;
    var drafts = {};
    Object.keys(project.drafts || {}).forEach(function (tid) { if (tidMap[tid]) drafts[tidMap[tid]] = clone(project.drafts[tid]); });
    copy.drafts = drafts;
    return copy;
  }
  function deleteProject(data, id) {
    data.projects = data.projects.filter(function (p) { return p.id !== id; });
    if (!data.projects.length) {
      var fresh = createProject({ name: 'Project baru', code: 'PRJ-001' });
      data.projects.push(fresh);
      data.activeProjectId = fresh.id;
    } else if (data.activeProjectId === id) {
      data.activeProjectId = data.projects[0].id;
    }
    return data;
  }
  function projectSummary(p) {
    return {
      id: p.id, name: p.name, code: p.code, isSample: !!p.isSample,
      products: p.products.length, templates: p.templates.length, history: p.history.length,
      characterLocked: !!p.character.locked
    };
  }

  /* ---------------------------------------------------------------- CSV */
  var CSV_ALIASES = {
    name: ['nama', 'nama produk', 'produk', 'product', 'product name', 'name'],
    link: ['link', 'link produk', 'link shopee', 'url', 'tautan', 'shopee', 'link'],
    category: ['kategori', 'kategori produk', 'category'],
    problem: ['masalah', 'kebutuhan', 'masalah/kebutuhan', 'masalah atau kebutuhan', 'problem', 'need'],
    experience: ['pengalaman', 'pengalaman nyata', 'experience'],
    weakness: ['kekurangan', 'kekurangan jujur', 'weakness', 'downside'],
    alternatives: ['alternatif', 'alternatif yang pernah dicoba', 'alternatives', 'alternative'],
    visual: ['visual', 'detail visual', 'warna bahan bentuk', 'warna, bahan, bentuk, dan detail visual produk', 'visual detail', 'detail produk'],
    consistency: ['konsistensi', 'detail konsisten', 'detail produk yang wajib konsisten', 'consistency', 'wajib konsisten']
  };
  function detectDelimiter(text) {
    var firstLine = text.split(/\r?\n/)[0] || '';
    var best = ',', bestCount = -1;
    [',', ';', '\t', '|'].forEach(function (d) {
      var count = 0, inQ = false;
      for (var i = 0; i < firstLine.length; i++) {
        var ch = firstLine.charAt(i);
        if (ch === '"') inQ = !inQ; else if (ch === d && !inQ) count++;
      }
      if (count > bestCount) { bestCount = count; best = d; }
    });
    return best;
  }
  function parseDelimited(text, delim) {
    var rows = [], row = [], field = '', inQ = false, i = 0;
    var s = str(text).replace(/^\uFEFF/, '');
    while (i < s.length) {
      var ch = s.charAt(i);
      if (inQ) {
        if (ch === '"') { if (s.charAt(i + 1) === '"') { field += '"'; i += 2; continue; } inQ = false; i++; continue; }
        field += ch; i++; continue;
      }
      if (ch === '"' && field === '') { inQ = true; i++; continue; }
      if (ch === delim) { row.push(field); field = ''; i++; continue; }
      if (ch === '\r') { i++; continue; }
      if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }
      field += ch; i++;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows;
  }
  function csvToProducts(text) {
    var delim = detectDelimiter(text);
    var allRows = parseDelimited(text, delim).filter(function (r) { return r.some(function (c) { return trim(c) !== ''; }); });
    var result = { ok: false, delimiter: delim, header: [], colMap: {}, unknownColumns: [], rows: [], errors: [], validCount: 0, invalidCount: 0 };
    if (!allRows.length) { result.errors.push({ line: 1, message: 'File kosong atau tidak ada baris data.' }); return result; }
    var header = allRows[0].map(norm);
    result.header = header;
    PRODUCT_FIELDS.forEach(function (f) {
      var aliases = [f.key].concat(CSV_ALIASES[f.key] || []);
      for (var i = 0; i < header.length; i++) {
        if (aliases.indexOf(header[i]) !== -1 && result.colMap[f.key] === undefined) { result.colMap[f.key] = i; break; }
      }
    });
    if (result.colMap.name === undefined) {
      result.errors.push({ line: 1, message: 'Kolom wajib “nama” tidak ditemukan. Header yang terbaca: ' + header.join(delim === '\t' ? '<tab>' : delim) });
      return result;
    }
    var mappedIdx = Object.keys(result.colMap).map(function (k) { return result.colMap[k]; });
    header.forEach(function (h, i) { if (mappedIdx.indexOf(i) === -1 && h !== '') result.unknownColumns.push(h); });
    allRows.slice(1).forEach(function (cells, idx) {
      var lineNo = idx + 2;
      var attrs = {};
      PRODUCT_FIELDS.forEach(function (f) { attrs[f.key] = (result.colMap[f.key] !== undefined) ? trim(cells[result.colMap[f.key]]) : ''; });
      var product = createProduct(attrs);
      var rowErrors = [];
      if (trim(attrs.name) === '') rowErrors.push('Nama produk kosong.');
      if (trim(attrs.link) !== '' && !isMarker(attrs.link) && !isValidLink(attrs.link)) rowErrors.push('Link tidak valid (harus diawali http:// atau https://).');
      result.rows.push({ line: lineNo, product: product, errors: rowErrors });
      if (rowErrors.length) result.invalidCount++; else result.validCount++;
    });
    result.ok = result.validCount > 0;
    return result;
  }
  function csvExample() {
    return [
      'nama,link,kategori,masalah,pengalaman,kekurangan,alternatif,visual,konsistensi',
      '"Celana Jogger Baho, contoh",Belum diketahui,Fashion pria,Belum diketahui,Belum diketahui,Belum diketahui,Tidak berlaku,"Hitam pekat; pinggang karet; kantong samping",Hitam pekat dan pinggang karet harus sama di semua shot',
      '"Kaos Polos Katun, contoh 2",https://shopee.co.id/contoh,Fashion pria,Belum diketahui,Belum diketahui,Belum diketahui,Belum diketahui,"Hitam; bahan katun; lengan pendek","Warna hitam dan bahan katun harus sama di semua shot"'
    ].join('\n');
  }

  /* ------------------------------------------------------------- backup */
  function createBackup(data, kind, projectId) {
    var projects = kind === 'all' ? data.projects : data.projects.filter(function (p) { return p.id === projectId; });
    return {
      format: BACKUP_FORMAT,
      version: FORMAT_VERSION,
      kind: kind,
      exportedAt: nowIso(),
      app: { name: 'VidPrompt' },
      includesReferencePhotos: true,
      activeProjectId: kind === 'all' ? data.activeProjectId : projectId,
      projects: clone(projects)
    };
  }
  function validateBackup(obj) {
    var errors = [];
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['Backup bukan objek JSON yang valid.'], projects: [] };
    if (obj.format !== BACKUP_FORMAT) errors.push('Field "format" tidak dikenal (harus "' + BACKUP_FORMAT + '").');
    if (typeof obj.version !== 'number' || obj.version < 1 || obj.version > FORMAT_VERSION) errors.push('Versi format backup tidak didukung: ' + str(obj.version) + ' (didukung: 1).' );
    if (obj.kind !== 'project' && obj.kind !== 'all') errors.push('Jenis backup tidak valid (harus "project" atau "all").');
    var projects = Array.isArray(obj.projects) ? obj.projects : null;
    if (!projects) { errors.push('Field "projects" harus berupa daftar.'); projects = []; }
    else if (projects.length === 0) errors.push('Backup tidak berisi project apa pun.');
    else {
      var seen = {};
      projects.forEach(function (p, i) {
        var where = 'Project #' + (i + 1);
        if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !p.id) { errors.push(where + ': tidak memiliki "id" yang valid.'); return; }
        if (seen[p.id]) errors.push('ID project ganda dalam backup: ' + p.id); seen[p.id] = true;
        if (typeof p.name !== 'string') errors.push(where + ': "name" tidak valid.');
        if (!p.character || typeof p.character !== 'object') errors.push(where + ': "character" tidak valid.');
        if (!Array.isArray(p.products)) errors.push(where + ': "products" harus daftar.');
        if (!Array.isArray(p.templates)) errors.push(where + ': "templates" harus daftar.');
        if (!Array.isArray(p.history)) errors.push(where + ': "history" harus daftar.');
      });
      if (obj.kind === 'project' && projects.length > 1) errors.push('Backup jenis "project" seharusnya berisi tepat satu project (ditemukan ' + projects.length + ').');
    }
    return { ok: errors.length === 0, errors: errors, projects: projects };
  }
  function backupSummary(backup) {
    return {
      kind: backup.kind, exportedAt: backup.exportedAt, version: backup.version,
      includesReferencePhotos: backup.includesReferencePhotos !== false,
      projects: (backup.projects || []).map(function (p) {
        var s = projectSummary(normalizeProject(p));
        s.characterLocked = !!(p.character && p.character.locked);
        return s;
      })
    };
  }
  function applyBackup(data, backup, options) {
    options = options || {};
    var mode = options.mode === 'replace' ? 'replace' : 'copy';
    var incoming = backup.projects.map(normalizeProject);
    var result = { data: data, added: 0, replaced: 0 };
    if (backup.kind === 'project') {
      var src = incoming[0];
      if (mode === 'replace') {
        var target = getProject(data, options.targetProjectId || data.activeProjectId);
        if (!target) throw new Error('Project tujuan tidak ditemukan.');
        src.id = target.id;
        var idx = data.projects.indexOf(target);
        data.projects[idx] = src;
        data.activeProjectId = src.id;
        result.replaced = 1;
      } else {
        src.id = uid('prj');
        if (data.projects.some(function (p) { return p.code === src.code; })) src.code = suggestCode(data, (src.code.replace(/-\d+$/, '') || 'PRJ') + '-');
        data.projects.push(src);
        data.activeProjectId = src.id;
        result.added = 1;
      }
    } else {
      if (mode === 'replace') {
        data.projects = incoming;
        data.activeProjectId = incoming.some(function (p) { return p.id === backup.activeProjectId; }) ? backup.activeProjectId : incoming[0].id;
        result.replaced = incoming.length;
      } else {
        incoming.forEach(function (p) {
          p.id = uid('prj');
          if (data.projects.some(function (x) { return x.code === p.code; })) p.code = suggestCode(data, (p.code.replace(/-\d+$/, '') || 'PRJ') + '-');
          data.projects.push(p);
          result.added++;
        });
      }
    }
    return result;
  }

  return {
    FORMAT_VERSION: FORMAT_VERSION,
    BACKUP_FORMAT: BACKUP_FORMAT,
    MARKERS: MARKERS,
    CHAR_FIELDS: CHAR_FIELDS,
    PRODUCT_FIELDS: PRODUCT_FIELDS,
    SOFT_KEYS: SOFT_KEYS,
    TEMPLATE_DEFS: TEMPLATE_DEFS,
    SAMPLE_STYLE: SAMPLE_STYLE,
    SAMPLE_ENV: SAMPLE_ENV,
    uid: uid, nowIso: nowIso, str: str, trim: trim, isMarker: isMarker, isBlank: isBlank, isValidLink: isValidLink, sanitizeText: sanitizeText, slug: slug,
    createTemplate: createTemplate, defaultTemplates: defaultTemplates, normalizeTemplate: normalizeTemplate,
    createProduct: createProduct, normalizeProduct: normalizeProduct,
    createProject: createProject, normalizeProject: normalizeProject, normalizeData: normalizeData, createEmptyData: createEmptyData, createSampleProject: createSampleProject,
    getProject: getProject, getActiveProject: getActiveProject, getProduct: getProduct, getActiveProduct: getActiveProduct, getTemplate: getTemplate, getActiveTemplate: getActiveTemplate, getInputs: getInputs,
    characterStatus: characterStatus, saveCharacter: saveCharacter, productMissingFields: productMissingFields, productStatus: productStatus, validateInputs: validateInputs, canGenerate: canGenerate,
    buildPrompt: buildPrompt, metaText: metaText, copyFull: copyFull, copyContent: copyContent, historyEntry: historyEntry, resultFromHistory: resultFromHistory,
    suggestCode: suggestCode, duplicateProject: duplicateProject, deleteProject: deleteProject, projectSummary: projectSummary,
    parseDelimited: parseDelimited, detectDelimiter: detectDelimiter, csvToProducts: csvToProducts, csvExample: csvExample,
    createBackup: createBackup, validateBackup: validateBackup, backupSummary: backupSummary, applyBackup: applyBackup
  };
}));
