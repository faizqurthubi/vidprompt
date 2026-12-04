/* ============================================================================
 * VidPrompt – core.js
 * Logika murni (tanpa DOM): model data, validasi, penyusun prompt, CSV, backup.
 * Bisa dipakai di browser (window.VP) dan di Node (untuk pengujian).
 * ==========================================================================*/
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.VP = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var FORMAT_VERSION = 2;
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
    { key: 'link', label: 'Link produk Shopee atau link referensi', soft: true, hint: 'Harus diawali http:// atau https:// jika diisi. Validasi format saja; halaman tidak diperiksa. Jika belum ada, tulis “Belum diketahui”.' },
    { key: 'category', label: 'Kategori produk', soft: false, hint: 'Contoh: Fashion pria.' },
    { key: 'problem', label: 'Masalah atau kebutuhan yang relevan dengan produk', soft: true, hint: '' },
    { key: 'experience', label: 'Pengalaman nyata yang spesifik', soft: true, hint: 'Jika tidak tersedia, tulis “Belum diketahui”; jangan dikarang.' },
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
      key: 'F',
      name: 'Ide Cerita Produk & Character',
      description: 'Ide cerita video produk Shopee dengan karakter dari Character Bible. Dipakai langkah pertama alur.',
      instructions: [
        'Buat ide cerita untuk video produk Shopee yang memakai karakter di Character Bible.',
        '- Usulkan 3 ide cerita berbeda. Setiap ide memuat: judul pendek, alur singkat (masalah → pemakaian produk → hasil), interaksi karakter dengan produk, dan momen penutup.',
        '- Tandai satu ide yang paling cocok untuk video ±20 detik dua bagian, dengan alasan satu kalimat.',
        '- Cerita harus jujur mengikuti BAHAN; jangan menambah manfaat, testimoni, harga, atau pengalaman yang tidak tertulis.',
        '- Karakter harus konsisten dengan Character Bible (penampilan, suara, kata ganti, sapaan, dan topik yang diizinkan).',
        '',
        'Arah cerita: {{input.arah}}',
        'Catatan tambahan: {{input.catatan}}'
      ].join('\n'),
      requiredSoft: ['problem'],
      extraInputs: [
        { id: 'arah', label: 'Arah cerita', required: false, placeholder: 'Contoh: keseharian di dapur, masalah nyata, tone hangat' },
        { id: 'catatan', label: 'Catatan tambahan', required: false, placeholder: 'Opsional' }
      ]
    },
    {
      key: 'A',
      name: 'Storyboard Video Produk',
      description: 'Storyboard dua bagian (masing-masing 10 detik) dalam tabel Timestamp | Visual | SFX.',
      instructions: [
        'Buat storyboard video produk Shopee dalam dua bagian, masing-masing 10 detik (total ±20 detik).',
        'Sajikan sebagai tabel dengan tiga kolom: Timestamp | Visual | SFX.',
        '',
        'Aturan:',
        '- Gunakan ide cerita dari bahan langkah sebelumnya bila tersedia; bila tidak ada, susun alur sederhana dari BAHAN.',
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
      description: 'Prompt gambar storyboard/infografis dari storyboard langkah sebelumnya.',
      instructions: [
        'Buat prompt untuk menghasilkan gambar storyboard atau infografis.',
        '- Pecah storyboard dari bahan langkah sebelumnya menjadi panel gambar (satu panel per shot penting) dengan konsistensi produk, talent, dan lingkungan di semua panel.',
        '- Untuk setiap panel, tulis: deskripsi komposisi, angle kamera, ekspresi/gerakan talent, detail produk yang wajib terlihat, palet warna, dan pencahayaan.',
        '- Sertakan instruksi konsistensi: gunakan referensi produk dan talent yang sama untuk semua panel; jangan mengubah warna, bahan, atau bentuk produk.',
        '- Jika bahan langkah sebelumnya tidak lengkap, tanyakan atau tandai bagian yang belum tersedia, jangan mengarang adegan.',
        '- Format output: daftar panel bernomor, lalu satu paragraf “prompt gambar” siap pakai untuk setiap panel.',
        '',
        'Gaya gambar & lingkungan: {{input.gaya}}'
      ].join('\n'),
      requiredSoft: [],
      extraInputs: [
        { id: 'gaya', label: 'Gaya gambar & lingkungan', required: false, placeholder: 'Opsional' }
      ]
    },
    {
      key: 'C',
      name: 'Prompt Video Bagian 1',
      description: 'Satu prompt video pertama (0–10 detik) dari storyboard langkah sebelumnya.',
      instructions: [
        'Buat SATU prompt video untuk bagian pertama (0–10 detik).',
        '- Gunakan storyboard dari bahan langkah sebelumnya sebagai acuan; bila tidak ada, tanyakan atau tandai bagian yang belum tersedia.',
        '- Prompt ditujukan untuk model video (text-to-video / image-to-video) dan harus berdiri sendiri (self-contained).',
        '- Muat: durasi, rasio aspek, gaya visual, lingkungan, adegan shot demi shot, gerakan kamera, gerakan talent, detail produk yang wajib konsisten, dan SFX/suara.',
        '- Sebutkan penggunaan foto referensi produk/talent jika foto itu tersedia di BAHAN; jika tidak tersedia, tulis bahwa foto referensi belum tersedia dan detail visual hanya boleh mengikuti BAHAN.',
        '- Jangan menambah fakta, manfaat, atau pengalaman yang tidak ada di BAHAN.',
        '',
        'Adegan bagian 1: {{input.adegan}}',
        'Gaya, lingkungan, catatan: {{input.gaya}}'
      ].join('\n'),
      requiredSoft: [],
      extraInputs: [
        { id: 'adegan', label: 'Adegan bagian 1', required: true, placeholder: 'Gerakan/shot yang harus muncul di bagian 1' },
        { id: 'gaya', label: 'Gaya, lingkungan, catatan', required: false, placeholder: 'Opsional' }
      ]
    },
    {
      key: 'D',
      name: 'Prompt Video Bagian 2',
      description: 'Satu prompt video kedua (10–20 detik) dengan referensi yang sama seperti bagian 1.',
      instructions: [
        'Buat SATU prompt video untuk bagian kedua (10–20 detik).',
        '- Gunakan storyboard dari bahan langkah sebelumnya sebagai acuan; bila tidak ada, tanyakan atau tandai bagian yang belum tersedia.',
        '- Prompt ditujukan untuk model video (text-to-video / image-to-video) dan harus berdiri sendiri (self-contained).',
        '- Muat: durasi, rasio aspek, gaya visual, lingkungan, adegan shot demi shot, gerakan kamera, gerakan talent, detail produk yang wajib konsisten, dan SFX/suara.',
        '- Instruksikan penggunaan referensi yang SAMA dengan bagian 1 (foto referensi produk, foto talent, dan frame akhir bagian 1) untuk menjaga konsistensi tampilan, warna, dan lingkungan.',
        '- Sebutkan penggunaan foto referensi produk/talent jika foto itu tersedia di BAHAN; jika tidak tersedia, tulis bahwa foto referensi belum tersedia dan detail visual hanya boleh mengikuti BAHAN.',
        '- Jangan menambah fakta, manfaat, atau pengalaman yang tidak ada di BAHAN.',
        '',
        'Adegan bagian 2: {{input.adegan}}',
        'Gaya, lingkungan, catatan: {{input.gaya}}'
      ].join('\n'),
      requiredSoft: [],
      extraInputs: [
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
        '- Gunakan storyboard dari bahan langkah sebelumnya sebagai acuan adegan; bila tidak ada, susun adegan dari BAHAN.',
        '- Muat: durasi, gaya, adegan shot demi shot, lingkungan, pencahayaan, gerakan kamera, detail produk yang wajib konsisten, serta suara/ASMR sesuai Character Bible.',
        '- Sebutkan penggunaan foto referensi produk/talent jika foto itu tersedia di BAHAN; jika tidak tersedia, tulis bahwa foto referensi belum tersedia dan detail visual hanya boleh mengikuti BAHAN.',
        '- Jangan menambah fakta, manfaat, harga, atau pengalaman yang tidak ada di BAHAN.',
        '',
        'Durasi: {{input.durasi}}',
        'Gaya: {{input.gayaVideo}}',
        'Adegan tambahan: {{input.adegan}}',
        'Detail tambahan: {{input.detail}}'
      ].join('\n'),
      requiredSoft: ['problem'],
      extraInputs: [
        { id: 'durasi', label: 'Durasi', required: true, placeholder: 'Contoh: 15 detik' },
        { id: 'gayaVideo', label: 'Gaya', required: true, placeholder: 'Contoh: vertikal 9:16, iklan realistis, handheld, ASMR' },
        { id: 'adegan', label: 'Adegan tambahan', required: false, placeholder: 'Opsional; bila kosong, adegan mengikuti storyboard langkah sebelumnya' },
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
    var p = { id: attrs.id || uid('prd'), referencePhoto: null, isSample: !!attrs.isSample, possibleDuplicate: !!attrs.possibleDuplicate, createdAt: attrs.createdAt || nowIso(), updatedAt: attrs.updatedAt || nowIso() };
    PRODUCT_FIELDS.forEach(function (f) { p[f.key] = sanitizeText(attrs[f.key]); });
    if (attrs.referencePhoto && attrs.referencePhoto.dataUrl) p.referencePhoto = { name: sanitizeText(attrs.referencePhoto.name).slice(0, 200) || 'foto', dataUrl: String(attrs.referencePhoto.dataUrl) };
    return p;
  }
  function normalizeProduct(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var attrs = { id: (typeof raw.id === 'string' && raw.id) ? raw.id.slice(0, 64) : undefined, createdAt: raw.createdAt, updatedAt: raw.updatedAt, isSample: raw.isSample, possibleDuplicate: raw.possibleDuplicate };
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
  /* Character = entitas bank universal (dipakai lintas project); project menyimpan characterId. */
  function createCharacter(attrs) {
    attrs = attrs || {};
    var fields = emptyCharFields();
    var src = (attrs.fields && typeof attrs.fields === 'object') ? attrs.fields : {};
    CHAR_FIELDS.forEach(function (f) { fields[f.key] = sanitizeText(src[f.key]); });
    return {
      id: attrs.id || uid('chr'),
      fields: fields,
      locked: !!attrs.locked,
      log: normalizeLog(attrs.log),
      isSample: !!attrs.isSample,
      possibleDuplicate: !!attrs.possibleDuplicate,
      createdAt: attrs.createdAt || nowIso(),
      updatedAt: attrs.updatedAt || nowIso()
    };
  }
  function normalizeCharacter(raw) {
    if (!raw || typeof raw !== 'object') return null;
    return createCharacter({ id: (typeof raw.id === 'string' && raw.id) ? raw.id.slice(0, 64) : undefined, fields: raw.fields, locked: raw.locked, log: raw.log, isSample: raw.isSample, possibleDuplicate: raw.possibleDuplicate, createdAt: raw.createdAt, updatedAt: raw.updatedAt });
  }
  function characterLabel(c) {
    if (!c) return 'Belum ada character';
    var n = trim(c.fields && c.fields.name);
    return (n && !isMarker(n)) ? n.slice(0, 80) : 'Character tanpa nama';
  }
  /* Langkah alur dalam project (mis. Ide cerita → Storyboard → Prompt video).
     Tiap langkah punya template sendiri, input sendiri, dan hasil AI eksternal (opsional)
     yang otomatis jadi bahan langkah berikutnya. */
  function normalizeStepInputs(raw) {
    var o = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      Object.keys(raw).forEach(function (k) {
        if (typeof raw[k] === 'string') o[slug(k).slice(0, 64)] = sanitizeText(raw[k]); // kunci = id input template (sudah slug)
      });
    }
    return o;
  }
  function createStep(opts) {
    opts = opts || {};
    return {
      id: opts.id || uid('stp'),
      nama: trim(opts.nama) || 'Langkah baru',
      templateId: (typeof opts.templateId === 'string') ? opts.templateId.slice(0, 64) : null,
      inputs: normalizeStepInputs(opts.inputs),
      hasil: sanitizeText(opts.hasil).slice(0, 50000)
    };
  }
  function normalizeStep(raw) {
    if (!raw || typeof raw !== 'object') return null;
    return createStep({
      id: (typeof raw.id === 'string' && raw.id) ? raw.id.slice(0, 64) : undefined,
      nama: raw.nama,
      templateId: (typeof raw.templateId === 'string') ? raw.templateId : null,
      inputs: raw.inputs,
      hasil: raw.hasil
    });
  }
  /* Alur bawaan project baru: tiga langkah sesuai alur kerja pemilik (keputusan 4 Des 2026). */
  function defaultFlowSteps(data) {
    function tid(k, fallback) {
      for (var i = 0; i < data.library.templates.length; i++) if (data.library.templates[i].key === k) return data.library.templates[i].id;
      return data.library.templates[fallback] ? data.library.templates[fallback].id : null;
    }
    return [
      createStep({ nama: 'Ide cerita produk & karakter', templateId: tid('F', 0) }),
      createStep({ nama: 'Storyboard', templateId: tid('A', 1) }),
      createStep({ nama: 'Prompt video', templateId: tid('E', 2) })
    ];
  }
  /* Project = satu video: pilihan bank (characterIds, activeProductId) + langkah alur + riwayat.
     Field lama (characterId, activeTemplateId, drafts) tetap ditulis demi kompatibilitas backup lama. */
  function createProject(opts) {
    opts = opts || {};
    var characterIds = Array.isArray(opts.characterIds) ? opts.characterIds.slice() : (opts.characterId ? [opts.characterId] : []);
    return {
      id: opts.id || uid('prj'),
      name: trim(opts.name) || 'Project baru',
      code: trim(opts.code) || 'PRJ-001',
      isSample: !!opts.isSample,
      createdAt: opts.createdAt || nowIso(),
      updatedAt: nowIso(),
      characterIds: characterIds,
      characterId: characterIds[0] || null,
      activeProductId: opts.activeProductId || null,
      activeTemplateId: opts.activeTemplateId || null,
      steps: Array.isArray(opts.steps) ? opts.steps.map(normalizeStep).filter(Boolean) : [],
      drafts: {},
      history: []
    };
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
      stepName: sanitizeText(h.stepName).slice(0, 200),
      content: sanitizeText(h.content),
      isDemo: !!h.isDemo
    };
  }
  function normalizeDrafts(raw) {
    var drafts = {};
    if (raw && typeof raw === 'object') {
      Object.keys(raw).forEach(function (tid) {
        var d = raw[tid];
        if (d && typeof d === 'object' && !Array.isArray(d)) {
          var o = {};
          Object.keys(d).forEach(function (k) { if (typeof d[k] === 'string') o[sanitizeText(k).slice(0, 64)] = sanitizeText(d[k]); });
          drafts[sanitizeText(tid).slice(0, 64)] = o;
        }
      });
    }
    return drafts;
  }
  function normalizeProject(raw) {
    var p = (raw && typeof raw === 'object') ? raw : {};
    var characterIds = [];
    if (Array.isArray(p.characterIds)) {
      characterIds = p.characterIds.filter(function (id) { return typeof id === 'string' && id; }).map(function (id) { return id.slice(0, 64); });
    } else if (typeof p.characterId === 'string' && p.characterId) {
      characterIds = [p.characterId.slice(0, 64)];
    }
    var seen = {};
    characterIds = characterIds.filter(function (id) { if (seen[id]) return false; seen[id] = true; return true; });
    return {
      id: (typeof p.id === 'string' && p.id) ? p.id.slice(0, 64) : uid('prj'),
      name: (typeof p.name === 'string' && sanitizeText(p.name)) ? sanitizeText(p.name).slice(0, 200) : 'Project tanpa nama',
      code: (typeof p.code === 'string' && sanitizeText(p.code)) ? sanitizeText(p.code).slice(0, 50) : 'PRJ-000',
      isSample: !!p.isSample,
      createdAt: (typeof p.createdAt === 'string') ? p.createdAt : nowIso(),
      updatedAt: (typeof p.updatedAt === 'string') ? p.updatedAt : nowIso(),
      characterIds: characterIds,
      characterId: characterIds[0] || null,
      activeProductId: (typeof p.activeProductId === 'string' && p.activeProductId) ? p.activeProductId.slice(0, 64) : null,
      activeTemplateId: (typeof p.activeTemplateId === 'string' && p.activeTemplateId) ? p.activeTemplateId.slice(0, 64) : null,
      steps: Array.isArray(p.steps) ? p.steps.map(normalizeStep).filter(Boolean) : [],
      drafts: normalizeDrafts(p.drafts),
      history: Array.isArray(p.history) ? p.history.map(normalizeHistory).filter(Boolean) : []
    };
  }
  /* ---------------------------------------------------------- bank universal */
  function createLibrary() { return { products: [], characters: [], templates: [] }; }
  function normalizeLibrary(raw) {
    var lib = createLibrary();
    var r = (raw && typeof raw === 'object') ? raw : {};
    if (Array.isArray(r.products)) lib.products = r.products.map(normalizeProduct).filter(Boolean);
    if (Array.isArray(r.characters)) lib.characters = r.characters.map(normalizeCharacter).filter(Boolean);
    if (Array.isArray(r.templates)) lib.templates = r.templates.map(normalizeTemplate).filter(Boolean);
    if (!lib.templates.length) lib.templates = defaultTemplates();
    return lib;
  }
  function dedupeById(list) {
    var seen = {};
    return list.filter(function (x) { if (seen[x.id]) return false; seen[x.id] = true; return true; });
  }
  function isLegacyData(raw) {
    return !!(raw && typeof raw === 'object' && Array.isArray(raw.projects) && !(raw.library && typeof raw.library === 'object' && !Array.isArray(raw.library)));
  }
  /* Teks instruksi bawaan versi lama (v2, sebelum alur langkah) – pembanding penyegaran. */
  var LEGACY_TEMPLATE_INSTRUCTIONS = {"A": "Buat storyboard video produk Shopee dalam dua bagian, masing-masing 10 detik (total ±20 detik).\nSajikan sebagai tabel dengan tiga kolom: Timestamp | Visual | SFX.\n\nAturan:\n- Bagian 1 (0–10 detik): perkenalkan produk sesuai BAHAN, tunjukkan detail visual yang wajib konsisten.\n- Bagian 2 (10–20 detik): tunjukkan pemakaian/gerakan produk oleh talent sesuai Character Bible.\n- Setiap baris tabel memuat rentang timestamp, deskripsi visual yang konkret (komposisi, gerakan, angle kamera), dan SFX yang realistis.\n- Jangan menulis dialog atau voiceover kecuali diminta pada input tambahan.\n- Gaya, lingkungan, dan detail mengikuti BAHAN pengguna; jangan menambah fakta produk yang tidak ada.\n\nTujuan & gaya video: {{input.tujuan}}\nCatatan tambahan: {{input.catatan}}", "B": "Buat prompt untuk menghasilkan gambar storyboard atau infografis berdasarkan storyboard yang diberikan pengguna di bawah.\n- Pecah storyboard menjadi panel gambar (satu panel per shot penting) dengan konsistensi produk, talent, dan lingkungan di semua panel.\n- Untuk setiap panel, tulis: deskripsi komposisi, angle kamera, ekspresi/gerakan talent, detail produk yang wajib terlihat, palet warna, dan pencahayaan.\n- Sertakan instruksi konsistensi: gunakan referensi produk dan talent yang sama untuk semua panel; jangan mengubah warna, bahan, atau bentuk produk.\n- Jika storyboard pengguna tidak lengkap, tanyakan atau tandai bagian yang belum tersedia, jangan mengarang adegan.\n- Format output: daftar panel bernomor, lalu satu paragraf “prompt gambar” siap pakai untuk setiap panel.\n\nStoryboard pengguna: {{input.storyboard}}\nGaya gambar & lingkungan: {{input.gaya}}", "C": "Buat SATU prompt video untuk bagian pertama (0–10 detik) berdasarkan storyboard yang diberikan pengguna.\n- Prompt ditujukan untuk model video (text-to-video / image-to-video) dan harus berdiri sendiri (self-contained).\n- Muat: durasi, rasio aspek, gaya visual, lingkungan, adegan shot demi shot, gerakan kamera, gerakan talent, detail produk yang wajib konsisten, dan SFX/-suara.\n- Sebutkan penggunaan foto referensi produk/talent jika foto itu tersedia di BAHAN; jika tidak tersedia, tulis bahwa foto referensi belum tersedia dan detail visual hanya boleh mengikuti BAHAN.\n- Jangan menambah fakta, manfaat, atau pengalaman yang tidak ada di BAHAN.\n\nStoryboard pengguna: {{input.storyboard}}\nAdegan bagian 1: {{input.adegan}}\nGaya, lingkungan, catatan: {{input.gaya}}", "D": "Buat SATU prompt video untuk bagian kedua (10–20 detik) berdasarkan storyboard yang diberikan pengguna.\n- Prompt ditujukan untuk model video (text-to-video / image-to-video) dan harus berdiri sendiri (self-contained).\n- Muat: durasi, rasio aspek, gaya visual, lingkungan, adegan shot demi shot, gerakan kamera, gerakan talent, detail produk yang wajib konsisten, dan SFX/suara.\n- Instruksikan penggunaan referensi yang SAMA dengan bagian 1 (foto referensi produk, foto talent, dan frame akhir bagian 1) untuk menjaga konsistensi tampilan, warna, dan lingkungan.\n- Sebutkan penggunaan foto referensi produk/talent jika foto itu tersedia di BAHAN; jika tidak tersedia, tulis bahwa foto referensi belum tersedia dan detail visual hanya boleh mengikuti BAHAN.\n- Jangan menambah fakta, manfaat, atau pengalaman yang tidak ada di BAHAN.\n\nStoryboard pengguna: {{input.storyboard}}\nAdegan bagian 2: {{input.adegan}}\nGaya, lingkungan, catatan: {{input.gaya}}", "E": "Buat SATU prompt video produk berdasarkan durasi, gaya, adegan, dan detail yang diberikan pengguna.\n- Prompt harus berdiri sendiri dan siap ditempel ke model video.\n- Muat: durasi, gaya, adegan shot demi shot, lingkungan, pencahayaan, gerakan kamera, detail produk yang wajib konsisten, serta suara/ASMR sesuai Character Bible.\n- Sebutkan penggunaan foto referensi produk/talent jika foto itu tersedia di BAHAN; jika tidak tersedia, tulis bahwa foto referensi belum tersedia dan detail visual hanya boleh mengikuti BAHAN.\n- Jangan menambah fakta, manfaat, harga, atau pengalaman yang tidak ada di BAHAN.\n\nDurasi: {{input.durasi}}\nGaya: {{input.gayaVideo}}\nAdegan: {{input.adegan}}\nDetail tambahan: {{input.detail}}"};
  /* Template bawaan yang belum pernah diedit pengguna disegarkan ke definisi terbaru
     (alur langkah, 4 Des 2026) + template bawaan yang belum ada ditambahkan (mis. Ide Cerita). */
  function refreshBuiltInTemplates(data) {
    data.library.templates.forEach(function (t) {
      if (!t.builtIn || !t.key) return;
      if (LEGACY_TEMPLATE_INSTRUCTIONS[t.key] !== t.instructions) return; // bukan teks bawaan lama (pernah diedit) → jangan ditimpa
      var def = null;
      for (var i = 0; i < TEMPLATE_DEFS.length; i++) if (TEMPLATE_DEFS[i].key === t.key) def = TEMPLATE_DEFS[i];
      if (!def || (t.name === def.name && t.instructions === def.instructions)) return;
      t.name = def.name;
      t.description = def.description;
      t.instructions = def.instructions;
      t.requiredSoft = def.requiredSoft.slice();
      t.extraInputs = def.extraInputs.map(function (i) { return { id: i.id, label: i.label, required: !!i.required, placeholder: i.placeholder || '' }; });
    });
    TEMPLATE_DEFS.forEach(function (def) {
      if (!data.library.templates.some(function (t) { return t.key === def.key; })) {
        data.library.templates.push(createTemplate({ key: def.key, name: def.name, description: def.description, instructions: def.instructions, requiredSoft: def.requiredSoft, extraInputs: def.extraInputs, builtIn: true }));
      }
    });
  }
  /* Rujukan project harus menunjuk entitas bank yang ada; draf untuk template yang hilang tetap disimpan (tidak dibuang). */
  function fixReferences(data) {
    data.library.products = dedupeById(data.library.products);
    data.library.characters = dedupeById(data.library.characters);
    data.library.templates = dedupeById(data.library.templates);
    if (!data.library.templates.length) data.library.templates = defaultTemplates();
    refreshBuiltInTemplates(data);
    data.projects = dedupeById(data.projects);
    data.projects.forEach(function (p) {
      if (!Array.isArray(p.characterIds)) p.characterIds = p.characterId ? [p.characterId] : [];
      p.characterIds = p.characterIds.filter(function (id) { return !!getCharacter(data, id); });
      p.characterId = p.characterIds[0] || null;
      if (p.activeProductId && !getProduct(data, p.activeProductId)) p.activeProductId = null;
      if (!p.activeTemplateId || !getTemplate(data, p.activeTemplateId)) p.activeTemplateId = data.library.templates[0].id;
      if (!Array.isArray(p.steps) || !p.steps.length) {
        p.steps = defaultFlowSteps(data);
        /* Data lama: input draf dipindahkan ke langkah yang templatenya sama; template yang
           terakhir dipakai mengisi langkah 3 bila belum terwakili. */
        p.steps.forEach(function (s) {
          if (s.templateId && p.drafts && p.drafts[s.templateId]) s.inputs = normalizeStepInputs(p.drafts[s.templateId]);
        });
        if (p.activeTemplateId && !p.steps.some(function (s) { return s.templateId === p.activeTemplateId; })) {
          p.steps[p.steps.length - 1].templateId = p.activeTemplateId;
          if (p.drafts && p.drafts[p.activeTemplateId]) p.steps[p.steps.length - 1].inputs = normalizeStepInputs(p.drafts[p.activeTemplateId]);
        }
      }
      p.steps.forEach(function (s) {
        if (!s.templateId || !getTemplate(data, s.templateId)) s.templateId = data.library.templates[0].id;
      });
    });
    if (!data.projects.some(function (p) { return p.id === data.activeProjectId; })) data.activeProjectId = data.projects[0] ? data.projects[0].id : null;
    return data;
  }
  function normalizeData(raw) {
    var r = (raw && typeof raw === 'object') ? raw : null;
    if (isLegacyData(r)) return migrateData(r).data;
    if (!r || !Array.isArray(r.projects) || !r.projects.length) return createSampleData();
    var d = {
      formatVersion: FORMAT_VERSION,
      schema: 'vidprompt-data',
      library: normalizeLibrary(r.library),
      projects: r.projects.map(normalizeProject),
      activeProjectId: r.activeProjectId,
      savedAt: nowIso()
    };
    return fixReferences(d);
  }
  function createEmptyData() {
    var lib = createLibrary();
    lib.templates = defaultTemplates();
    var p = createProject({ name: 'Project baru', code: 'PRJ-001', activeTemplateId: lib.templates[0].id, steps: defaultFlowSteps({ library: lib }) });
    return { formatVersion: FORMAT_VERSION, schema: 'vidprompt-data', library: lib, projects: [p], activeProjectId: p.id, savedAt: nowIso() };
  }

  /* ------------------------------- migrasi skema v1 (data per project) -> v2 (bank universal) */
  function normalizeProjectV1(raw) {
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

  function sameFields(a, b, keys) {
    return keys.every(function (k) { return norm(a[k]) === norm(b[k]); });
  }
  /**
   * Mengumpulkan produk, character, dan template dari semua project v1 ke bank universal.
   * - Identik (semua field sama) -> digabung. - Hampir sama (nama sama, isi berbeda) -> keduanya disimpan & ditandai possibleDuplicate.
   * - Character kosong (tanpa isi & tanpa log) tidak dipindahkan (project merujuk null).
   * Mengembalikan { data, report }.
   */
  function migrateData(raw) {
    var projects = (Array.isArray(raw && raw.projects) ? raw.projects : []).map(normalizeProjectV1);
    var lib = createLibrary();
    var report = { projects: projects.length, products: 0, mergedProducts: 0, flaggedProducts: 0, characters: 0, mergedCharacters: 0, flaggedCharacters: 0, templates: 0, mergedTemplates: 0, flaggedTemplates: 0 };
    var productMap = {}, templateMap = {}, charMap = {};
    var PK = PRODUCT_FIELDS.map(function (f) { return f.key; }), CK = CHAR_FIELDS.map(function (f) { return f.key; });
    var TK = ['name', 'description', 'instructions', 'requiredSoft', 'extraInputs'];
    function sameTemplate(a, b) {
      return a.name === b.name && a.description === b.description && a.instructions === b.instructions &&
        JSON.stringify(a.requiredSoft) === JSON.stringify(b.requiredSoft) && JSON.stringify(a.extraInputs) === JSON.stringify(b.extraInputs);
    }
    var productGroups = {}, allTemplates = [];
    projects.forEach(function (p, pi) {
      p.products.forEach(function (pr) { pr.isSample = !!p.isSample; var key = norm(pr.name) + '|' + norm(pr.link); (productGroups[key] = productGroups[key] || []).push(pr); });
      p.templates.forEach(function (t) { allTemplates.push({ prj: pi, tpl: t }); });
      // character kosong tidak dipindahkan
      var c = p.character, blank = CK.every(function (k) { return isBlank(c.fields[k]); }) && !c.log.length && !c.locked;
      if (blank) charMap[pi] = null;
    });
    Object.keys(productGroups).forEach(function (key) {
      var group = productGroups[key], kept = [];
      group.forEach(function (pr) {
        var twin = null;
        for (var i = 0; i < kept.length; i++) {
          if (sameFields(kept[i].entry, pr, PK) && JSON.stringify(kept[i].entry.referencePhoto || null) === JSON.stringify(pr.referencePhoto || null)) { twin = kept[i]; break; }
        }
        if (twin) { productMap[pr.id] = twin.entry.id; }
        else { kept.push({ entry: pr }); productMap[pr.id] = pr.id; }
      });
      if (kept.length > 1) kept.forEach(function (k) { k.entry.possibleDuplicate = true; });
      report.products += group.length;
      report.mergedProducts += group.length - kept.length;
      report.flaggedProducts += kept.length > 1 ? kept.length : 0;
      kept.forEach(function (k) { lib.products.push(k.entry); });
    });
    // character: identik -> gabung (log digabung, locked = salah satu terkunci); nama sama isi beda -> tandai
    var charGroups = [];
    projects.forEach(function (p, pi) {
      if (charMap[pi] === null) return;
      var c = p.character, found = null;
      for (var i = 0; i < charGroups.length; i++) {
        if (sameFields(charGroups[i].entry.fields, c.fields, CK)) { found = charGroups[i]; break; }
      }
      if (found) {
        found.entry.log = found.entry.log.concat(c.log).sort(function (a, b) { return String(a.at).localeCompare(String(b.at)); });
        found.entry.locked = found.entry.locked || !!c.locked;
        charMap[pi] = found.entry.id;
      } else {
        var entry = createCharacter({ fields: c.fields, locked: c.locked, log: c.log, isSample: p.isSample });
        charGroups.push({ entry: entry });
        charMap[pi] = entry.id;
      }
      report.characters++;
    });
    var nameCount = {};
    charGroups.forEach(function (g) { var n = norm(g.entry.fields.name); if (n && !isMarker(n)) nameCount[n] = (nameCount[n] || 0) + 1; });
    charGroups.forEach(function (g) { var n = norm(g.entry.fields.name); if (n && !isMarker(n) && nameCount[n] > 1) g.entry.possibleDuplicate = true; lib.characters.push(g.entry); });
    report.mergedCharacters = report.characters - lib.characters.length;
    report.flaggedCharacters = lib.characters.filter(function (c) { return c.possibleDuplicate; }).length;
    // template: identik -> gabung; nama sama isi beda -> tandai
    var keptT = [];
    allTemplates.forEach(function (item) {
      var twin = null;
      for (var i = 0; i < keptT.length; i++) { if (sameTemplate(keptT[i].entry, item.tpl)) { twin = keptT[i]; break; } }
      if (twin) templateMap[item.prj + '|' + item.tpl.id] = twin.entry.id;
      else { keptT.push({ entry: item.tpl }); templateMap[item.prj + '|' + item.tpl.id] = item.tpl.id; }
    });
    var tNameCount = {};
    keptT.forEach(function (k) { var n = norm(k.entry.name); if (n) tNameCount[n] = (tNameCount[n] || 0) + 1; });
    keptT.forEach(function (k) { if (tNameCount[norm(k.entry.name)] > 1) k.entry.possibleDuplicate = true; lib.templates.push(k.entry); });
    report.templates = allTemplates.length;
    report.mergedTemplates = allTemplates.length - keptT.length;
    report.flaggedTemplates = lib.templates.filter(function (t) { return t.possibleDuplicate; }).length;
    if (!lib.templates.length) lib.templates = defaultTemplates();
    var newProjects = projects.map(function (p, pi) {
      var drafts = {};
      Object.keys(p.drafts || {}).forEach(function (tid) { var nid = templateMap[pi + '|' + tid]; if (nid) drafts[nid] = p.drafts[tid]; });
      return {
        id: p.id, name: p.name, code: p.code, isSample: p.isSample, createdAt: p.createdAt, updatedAt: p.updatedAt,
        characterId: charMap[pi] || null,
        activeProductId: p.activeProductId ? (productMap[p.activeProductId] || null) : null,
        activeTemplateId: p.activeTemplateId ? (templateMap[pi + '|' + p.activeTemplateId] || null) : null,
        drafts: drafts, history: p.history
      };
    });
    var data = { formatVersion: FORMAT_VERSION, schema: 'vidprompt-data', library: lib, projects: newProjects, activeProjectId: (raw && raw.activeProjectId) || null, savedAt: nowIso() };
    fixReferences(data);
    return { data: data, report: report };
  }

  /* --------------------------------------------------------- data contoh */
  var SAMPLE_ENV = 'Kamar minimalis; dinding beige terang; kasur kayu dengan sprei abu muda; meja samping kayu; cahaya natural siang yang lembut.';
  var SAMPLE_STYLE = 'Video vertikal 9:16; iklan produk realistis; kamera handheld; shallow depth of field; ASMR tanpa musik, tanpa voiceover, dan tanpa teks di video.';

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
  function sampleCharacter() {
    return createCharacter({ fields: charFields, locked: true, isSample: true, log: [{ at: nowIso(), text: 'Character contoh dibuat dari DATA CONTOH (rekonstruksi materi pengguna, belum diverifikasi) dan dikunci.' }] });
  }
  /* Character contoh kedua: memperlihatkan bahwa satu project boleh memakai beberapa karakter. */
  function sampleCharacter2() {
    var fields = {};
    CHAR_FIELDS.forEach(function (f) { fields[f.key] = charFields[f.key]; });
    fields.name = 'Talent pendamping';
    fields.age = 'Belum diketahui';
    fields.traits = 'Teman serumah; membantu memperagakan produk (data contoh, belum diverifikasi).';
    fields.appearance = 'Rambut hitam panjang diikat; kaos putih polos; sandal rumah. Jaga konsistensi tampilan di semua shot.';
    return createCharacter({ fields: fields, locked: true, isSample: true, log: [{ at: nowIso(), text: 'Character contoh kedua dibuat untuk memperlihatkan alur multi karakter (DATA CONTOH, belum diverifikasi).' }] });
  }
  function sampleProduct() {
    return createProduct({
      name: 'Celana Jogger Baho',
      link: 'Belum diketahui',
      category: 'Fashion pria', isSample: true,
      problem: 'Belum diketahui',
      experience: 'Belum diketahui',
      weakness: 'Belum diketahui',
      alternatives: 'Belum diketahui',
      visual: 'Warna hitam pekat; pinggang karet; tali serut hitam dengan ujung metal silver; kantong samping; jahitan samping rapi; ujung kaki karet ribbed elastis; bahan terlihat matte dan tidak mengkilap.',
      consistency: 'Hitam pekat; pinggang karet; tali serut hitam ujung metal silver; kantong samping; jahitan samping rapi; ujung kaki karet ribbed elastis; bahan matte tidak mengkilap; harus sama di semua shot.'
    })
  }
  function sampleSteps(byKey) {
    return [
      createStep({ nama: 'Ide cerita produk & karakter', templateId: byKey.F ? byKey.F.id : null, inputs: { arah: 'Keseharian di kamar; tone hangat dan realistis.', catatan: '' } }),
      createStep({ nama: 'Storyboard', templateId: byKey.A ? byKey.A.id : null, inputs: { tujuan: SAMPLE_STYLE, catatan: SAMPLE_ENV } }),
      createStep({ nama: 'Prompt video', templateId: byKey.E ? byKey.E.id : null, inputs: { durasi: '2 × 10 detik (total ±20 detik), sesuaikan jika perlu', gayaVideo: SAMPLE_STYLE, adegan: 'Bagian 1: lempar celana, detail kain, pinggang, kantong, jahitan, dan ujung kaki.\nBagian 2: memakai celana, berjalan; pose depan dan samping; gerakan; duduk; dan final shot.', detail: SAMPLE_ENV } })
    ];
  }
  /* Data awal (pertama kali dibuka): bank berisi template bawaan + produk & character contoh, satu project contoh dengan alur tiga langkah. */
  function createSampleData() {
    var lib = createLibrary();
    lib.templates = defaultTemplates();
    var byKey = {};
    lib.templates.forEach(function (t) { byKey[t.key] = t; });
    var prod = sampleProduct(), ch = sampleCharacter(), ch2 = sampleCharacter2();
    lib.products.push(prod);
    lib.characters.push(ch);
    lib.characters.push(ch2);
    var p = createProject({ name: 'Contoh Video Produk', code: 'CONTOH-001', isSample: true, characterIds: [ch.id, ch2.id], activeProductId: prod.id, activeTemplateId: byKey.A.id, steps: sampleSteps(byKey) });
    return { formatVersion: FORMAT_VERSION, schema: 'vidprompt-data', library: lib, projects: [p], activeProjectId: p.id, savedAt: nowIso() };
  }
  /* "Tambah data contoh": tambah produk & character contoh (flag isSample) + project contoh yang merujuknya; template memakai yang sudah ada di bank. */
  function addSampleData(data) {
    var s = createSampleData();
    data.library.products.push(s.library.products[0]);
    data.library.characters.push(s.library.characters[0]);
    data.library.characters.push(s.library.characters[1]);
    var byKey = {};
    data.library.templates.forEach(function (t) { byKey[t.key] = t; });
    s.library.templates.forEach(function (t) { if (!byKey[t.key]) { data.library.templates.push(t); byKey[t.key] = t; } });
    var p = s.projects[0];
    p.activeTemplateId = byKey.A.id;
    p.steps.forEach(function (st) {
      var t = s.library.templates.filter(function (x) { return x.id === st.templateId; })[0];
      if (t && byKey[t.key]) st.templateId = byKey[t.key].id;
    });
    data.projects.push(p);
    data.activeProjectId = p.id;
    return p;
  }

  /* -------------------------------------------------------------- akses */
  function getProject(data, id) {
    for (var i = 0; i < data.projects.length; i++) if (data.projects[i].id === id) return data.projects[i];
    return null;
  }
  function getActiveProject(data) { return getProject(data, data.activeProjectId) || data.projects[0] || null; }
  function findIn(list, id) {
    if (!id) return null;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function getProduct(data, id) { return data ? findIn(data.library.products, id) : null; }
  function getTemplate(data, id) { return data ? findIn(data.library.templates, id) : null; }
  function getCharacter(data, id) { return data ? findIn(data.library.characters, id) : null; }
  function getActiveProduct(data, project) { return project ? getProduct(data, project.activeProductId) : null; }
  function getStep(project, stepId) {
    if (!project || !Array.isArray(project.steps)) return null;
    for (var i = 0; i < project.steps.length; i++) if (project.steps[i].id === stepId) return project.steps[i];
    return null;
  }
  function getStepTemplate(data, step) { return step ? getTemplate(data, step.templateId) : null; }
  function getCharacters(data, project) {
    if (!project) return [];
    return (project.characterIds || []).map(function (id) { return getCharacter(data, id); }).filter(Boolean);
  }
  function stepInputs(step) {
    return (step && step.inputs) || {};
  }
  /* Pemakaian entitas bank oleh project (untuk aturan hapus: entitas yang masih dirujuk tidak boleh dihapus). */
  function productUsage(data, id) { return data.projects.filter(function (p) { return p.activeProductId === id; }); }
  function characterUsage(data, id) { return data.projects.filter(function (p) { return (p.characterIds || []).indexOf(id) !== -1; }); }
  function templateUsage(data, id) { return data.projects.filter(function (p) { return (p.steps || []).some(function (s) { return s.templateId === id; }); }); }
  function usageNames(list) { return list.map(function (p) { return p.name; }); }
  function removeProduct(data, id) {
    var used = productUsage(data, id);
    if (used.length) return { ok: false, reason: 'Dipakai oleh project: ' + usageNames(used).join(', ') + '. Pilih produk lain di project tersebut terlebih dahulu.' };
    data.library.products = data.library.products.filter(function (x) { return x.id !== id; });
    return { ok: true };
  }
  function removeCharacter(data, id) {
    var used = characterUsage(data, id);
    if (used.length) return { ok: false, reason: 'Dipakai oleh project: ' + usageNames(used).join(', ') + '. Pilih character lain di project tersebut terlebih dahulu.' };
    data.library.characters = data.library.characters.filter(function (x) { return x.id !== id; });
    return { ok: true };
  }
  function removeTemplate(data, id) {
    if (data.library.templates.length <= 1) return { ok: false, reason: 'Minimal harus ada satu template di bank.' };
    var used = templateUsage(data, id);
    if (used.length) return { ok: false, reason: 'Dipakai oleh project: ' + usageNames(used).join(', ') + '. Pilih template lain di project tersebut terlebih dahulu.' };
    data.library.templates = data.library.templates.filter(function (x) { return x.id !== id; });
    return { ok: true };
  }
  function restoreBuiltInTemplates(data) {
    var added = 0;
    defaultTemplates().forEach(function (d) {
      if (!data.library.templates.some(function (t) { return t.key === d.key; })) { data.library.templates.push(d); added++; }
    });
    return added;
  }

  /* ---------------------------------------------------------- validasi */
  function characterStatus(c) {
    c = c || { fields: {}, locked: false };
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
  function productStatus(product, template) {
    var tpl = template || null;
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
  function saveCharacter(c, newFields) {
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
    c.updatedAt = nowIso();
    c.possibleDuplicate = false;
    return { ok: true, missing: [], changed: changed, logAdded: logAdded };
  }
  function canGenerate(data, project, step) {
    var reasons = [];
    var characters = getCharacters(data, project);
    var charChecks = characters.map(function (c) { return { character: c, status: characterStatus(c) }; });
    if (!characters.length) reasons.push({ code: 'CHAR_NONE', text: 'Belum ada character yang dipilih. Pilih dari Character Bank.' });
    charChecks.forEach(function (cc) {
      var label = characterLabel(cc.character);
      if (!cc.status.locked) reasons.push({ code: 'CHAR_UNLOCKED', text: 'Character Bible “' + label + '” belum dikunci.' });
      else if (!cc.status.complete) reasons.push({ code: 'CHAR_INCOMPLETE', text: 'Character Bible “' + label + '” belum lengkap: ' + cc.status.missing.join(', ') });
    });
    var product = getActiveProduct(data, project);
    var template = getStepTemplate(data, step);
    if (!product) reasons.push({ code: 'NO_PRODUCT', text: 'Belum ada produk yang dipilih. Pilih produk dari Product Bank.' });
    if (!template) reasons.push({ code: 'NO_TEMPLATE', text: 'Langkah ini belum punya template. Pilih template dari Prompt Bank.' });
    var missingFields = [], missingInputs = [];
    if (product && template) {
      missingFields = productMissingFields(product, template);
      if (missingFields.length) reasons.push({ code: 'BAHAN_INCOMPLETE', text: 'BAHAN produk belum lengkap: ' + missingFields.map(function (m) { return m.label; }).join(', ') });
      missingInputs = validateInputs(template, stepInputs(step));
      if (missingInputs.length) reasons.push({ code: 'INPUT_MISSING', text: 'Input langkah belum diisi: ' + missingInputs.join(', ') });
    }
    return { ok: reasons.length === 0, reasons: reasons, missingFields: missingFields, missingInputs: missingInputs, characters: charChecks, product: product, template: template, step: step };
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
  function fillVariables(text, ctx, template) {
    /* Perbaikan audit UX 2026-12-05 (P0-1): variabel {{input.*}} yang TERDAFTAR
       di extraInputs template tetapi kosong/tidak diisi tidak boleh bocor ke
       hasil. Baris berbentuk "Label: {{input.x}}" dibuang seluruhnya; variabel
       terdaftar yang muncul di tengah kalimat diganti string kosong.
       Variabel yang TIDAK terdaftar (salah ketik penulis template) tetap
       dibiarkan apa adanya agar penulis template menyadarinya (uji C5c). */
    var declared = {};
    ((template && template.extraInputs) || []).forEach(function (i) { declared[i.id] = true; });
    function isDeclaredInput(path) {
      var parts = path.split('.');
      var head = parts[0].toLowerCase();
      return (head === 'input' || head === 'masukan') && !!declared[parts[1]];
    }
    function resolve(path) {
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
      return val;
    }
    var varRe = /\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g;
    var lines = str(text).split('\n').filter(function (line) {
      var single = /^\s*-?\s*[^:\n{}]{1,80}:\s*\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}\s*$/.exec(line) ||
        /^\s*\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}\s*$/.exec(line);
      if (single && isDeclaredInput(single[1]) && !trim(resolve(single[1]))) return false; // baris label saja + input kosong -> buang baris
      return true;
    });
    return lines.join('\n').replace(varRe, function (m, path) {
      var val = resolve(path);
      if (val === undefined) return isDeclaredInput(path) ? '' : m;
      if (!trim(val) && isDeclaredInput(path)) return '';
      return trim(val) || '(belum diisi)';
    }).replace(/\n{3,}/g, '\n\n');
  }
  function buildPrompt(data, project, step) {
    step = step || (project && project.steps && project.steps[0]) || null;
    var template = getStepTemplate(data, step);
    var product = getActiveProduct(data, project);
    var characters = getCharacters(data, project);
    if (!template || !product || !step) return null;
    var inputs = stepInputs(step);
    var cfields = characters.length ? characters[0].fields : emptyCharFields();
    var ctx = { inputs: inputs, product: product, character: cfields, projectName: project.name, projectCode: project.code };
    var out = [];
    out.push('KAMU adalah asisten penyusun konten video produk untuk kreator Shopee. Kerjakan tugas di bawah HANYA berdasarkan data yang diberikan.');
    out.push('');
    out.push('## TUGAS: ' + step.nama + ' \u2013 ' + template.name);
    out.push(fillVariables(template.instructions, ctx, template));
    out.push('');
    /* Hasil AI eksternal dari langkah sebelumnya menjadi bahan kerja langkah berikutnya. */
    var cur = project.steps.indexOf(step);
    var prev = project.steps.filter(function (s, i) { return i < cur && trim(s.hasil); });
    out.push('## HASIL LANGKAH SEBELUMNYA (bahan kerja dari AI lain, bukan fakta produk)');
    if (prev.length) {
      prev.forEach(function (s) {
        out.push('');
        out.push('### Langkah ' + (project.steps.indexOf(s) + 1) + ' \u2013 ' + s.nama);
        out.push(trim(s.hasil));
      });
      out.push('');
      out.push('Gunakan bahan di atas sebagai acuan kerja; jangan mengutipnya sebagai testimoni, manfaat, atau fakta produk di luar BAHAN.');
    } else {
      out.push('- Tidak ada. Bila tugas ini bergantung pada hasil langkah sebelumnya, tandai bagian yang belum tersedia atau tanyakan kepada pengguna.');
    }
    out.push('');
    out.push('## CHARACTER BIBLE (WAJIB, TERKUNCI, tidak boleh diubah atau dihilangkan)');
    if (characters.length > 1) {
      characters.forEach(function (c, i) {
        out.push('');
        out.push('### CHARACTER ' + (i + 1) + ' \u2013 ' + (trim(c.fields.name) || 'Tanpa nama'));
        CHAR_FIELDS.forEach(function (f) { out.push('- ' + f.label + ': ' + annotate(c.fields[f.key])); });
      });
    } else {
      CHAR_FIELDS.forEach(function (f) { out.push('- ' + f.label + ': ' + annotate(cfields[f.key])); });
    }
    out.push('');
    out.push('## BAHAN PRODUK: ' + (trim(product.name) || '(nama belum diisi)'));
    PRODUCT_FIELDS.forEach(function (f) { out.push('- ' + f.label + ': ' + annotate(product[f.key])); });
    var ph = product.referencePhoto;
    if (ph && ph.dataUrl) {
      out.push('- Foto referensi produk: Tersedia (' + ph.name + '). Pengguna melampirkan foto ini sebagai referensi. Gunakan sebagai acuan visual; jangan mengarang detail yang tidak terlihat pada foto/BAHAN.');
    } else {
      out.push('- Foto referensi produk: Tidak tersedia \u2192 JANGAN mengklaim detail visual di luar BAHAN. Minta pengguna melampirkan foto jika diperlukan.');
    }
    out.push('');
    out.push('## INPUT TAMBAHAN DARI PENGGUNA');
    var any = false;
    (template.extraInputs || []).forEach(function (i) {
      var v = trim(inputs[i.id]);
      if (v) { any = true; out.push('- ' + i.label + ': ' + v); }
      else if (!i.required) out.push('- ' + i.label + ': (belum diisi)');
    });
    if (!any && !(template.extraInputs || []).length) out.push('- Tidak ada.');
    out.push('');
    out.push('## ATURAN KEJUJURAN (WAJIB)');
    out.push('1. Jangan menambahkan fakta, angka, harga, spesifikasi, manfaat, testimoni, atau pengalaman yang tidak tertulis di atas.');
    out.push('2. Setiap informasi bertanda \u201cBelum diketahui\u201d atau \u201cTidak berlaku\u201d tidak boleh ditebak; sebut sebagai belum tersedia atau tanyakan kepada pengguna.');
    out.push('3. Jika informasi kurang untuk menyelesaikan tugas, tanyakan dulu atau tandai bagian yang belum tersedia, jangan mengisi sendiri.');
    out.push('4. Gunakan hanya kata ganti yang diizinkan; hindari kata ganti, sapaan, topik, serta kata dan gaya yang dilarang di Character Bible.');
    out.push('5. Pertahankan konsistensi talent (penampilan) dan produk (detail yang wajib konsisten) di seluruh bagian.');
    out.push('6. Tulis output dalam Bahasa Indonesia.');
    var content = out.join('\n');
    return {
      id: uid('res'),
      content: content,
      fenced: '```text\n' + content + '\n```',
      meta: {
        projectName: project.name, projectCode: project.code, productName: product.name,
        templateName: template.name, stepName: step.nama, stepIndex: cur, stepId: step.id
      },
      isDemo: !!project.isSample || !!product.isSample || characters.some(function (c) { return !!c.isSample; }),
      templateId: template.id,
      productId: product.id,
      characterId: characters[0] ? characters[0].id : null
    };
  }
  function metaText(result) {
    var m = result.meta;
    return 'Project: ' + m.projectName + ' (' + m.projectCode + ')\n' + (m.stepName ? 'Langkah: ' + m.stepName + '\n' : '') + 'Produk: ' + m.productName + '\nTemplate: ' + m.templateName;
  }
  function copyFull(result) { return metaText(result) + '\n\n' + result.fenced; }
  function copyContent(result) { return result.content; }
  function historyEntry(result, project) {
    return {
      id: result.id, at: nowIso(), projectName: project.name, projectCode: project.code,
      productName: result.meta.productName, templateName: result.meta.templateName,
      stepName: result.meta.stepName || '',
      content: result.content, isDemo: !!result.isDemo
    };
  }
  function resultFromHistory(entry) {
    return { id: entry.id, content: entry.content, fenced: '```text\n' + entry.content + '\n```', meta: { projectName: entry.projectName, projectCode: entry.projectCode, productName: entry.productName, templateName: entry.templateName, stepName: entry.stepName || '' }, isDemo: !!entry.isDemo };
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
  function duplicateProject(data, project) {
    var copy = normalizeProject(clone(project));
    copy.id = uid('prj');
    copy.name = trim(project.name) + ' (salinan)';
    copy.code = suggestCode(data);
    copy.isSample = !!project.isSample;
    copy.createdAt = nowIso();
    copy.updatedAt = nowIso();
    copy.history = []; // riwayat tidak disalin secara default; character/produk/template tetap merujuk bank yang sama
    return copy;
  }
  function deleteProject(data, id) {
    data.projects = data.projects.filter(function (p) { return p.id !== id; });
    if (!data.projects.length) {
      var fresh = createProject({ name: 'Project baru', code: 'PRJ-001', activeTemplateId: data.library.templates[0] ? data.library.templates[0].id : null, steps: defaultFlowSteps(data) });
      data.projects.push(fresh);
      data.activeProjectId = fresh.id;
    } else if (data.activeProjectId === id) {
      data.activeProjectId = data.projects[0].id;
    }
    return data;
  }
  function projectSummary(data, p) {
    var chars = getCharacters(data, p), pr = getActiveProduct(data, p);
    return {
      id: p.id, name: p.name, code: p.code, isSample: !!p.isSample,
      productName: pr ? pr.name : '', characterName: chars.map(characterLabel).join(', '),
      stepCount: (p.steps || []).length, stepNames: (p.steps || []).map(function (s) { return s.nama; }),
      history: p.history.length, characterLocked: chars.length > 0 && chars.every(function (c) { return !!c.locked; })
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
  /* Backup v2: { library, projects }. Jenis "project" hanya membawa entitas bank yang dirujuk agar file mandiri. Backup v1 tetap bisa diimpor. */
  function createBackup(data, kind, projectId) {
    var projects = kind === 'all' ? data.projects : data.projects.filter(function (p) { return p.id === projectId; });
    var lib;
    if (kind === 'all') {
      lib = clone(data.library);
    } else {
      var p = projects[0], pids = [], cids = [], tids = [];
      if (p) {
        if (p.activeProductId) pids.push(p.activeProductId);
        (p.characterIds || (p.characterId ? [p.characterId] : [])).forEach(function (cid) { if (cid && cids.indexOf(cid) === -1) cids.push(cid); });
        [p.activeTemplateId].concat(Object.keys(p.drafts || {})).concat((p.steps || []).map(function (s) { return s.templateId; })).forEach(function (tid) { if (tid && tids.indexOf(tid) === -1) tids.push(tid); });
      }
      lib = {
        products: data.library.products.filter(function (x) { return pids.indexOf(x.id) !== -1; }),
        characters: data.library.characters.filter(function (x) { return cids.indexOf(x.id) !== -1; }),
        templates: data.library.templates.filter(function (x) { return tids.indexOf(x.id) !== -1; })
      };
      if (!lib.templates.length) lib.templates = defaultTemplates();
      lib = clone(lib);
    }
    return {
      format: BACKUP_FORMAT,
      version: FORMAT_VERSION,
      kind: kind,
      exportedAt: nowIso(),
      app: { name: 'VidPrompt' },
      includesReferencePhotos: true,
      activeProjectId: kind === 'all' ? data.activeProjectId : projectId,
      library: lib,
      projects: clone(projects)
    };
  }
  function validateBackup(obj) {
    var errors = [];
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['Backup bukan objek JSON yang valid.'], projects: [] };
    if (obj.format !== BACKUP_FORMAT) errors.push('Field "format" tidak dikenal (harus "' + BACKUP_FORMAT + '").');
    if (typeof obj.version !== 'number' || obj.version < 1 || obj.version > FORMAT_VERSION) errors.push('Versi format backup tidak didukung: ' + str(obj.version) + ' (didukung: 1–' + FORMAT_VERSION + ').');
    if (obj.kind !== 'project' && obj.kind !== 'all') errors.push('Jenis backup tidak valid (harus "project" atau "all").');
    if (typeof obj.version === 'number' && obj.version >= 2 && (!obj.library || typeof obj.library !== 'object' || Array.isArray(obj.library))) errors.push('Field "library" (bank produk/character/template) tidak valid.');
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
        if (obj.version === 1 || !obj.library) { // struktur lama: data tertanam di project
          if (!p.character || typeof p.character !== 'object') errors.push(where + ': "character" tidak valid.');
          if (!Array.isArray(p.products)) errors.push(where + ': "products" harus daftar.');
          if (!Array.isArray(p.templates)) errors.push(where + ': "templates" harus daftar.');
        }
        if (!Array.isArray(p.history)) errors.push(where + ': "history" harus daftar.');
      });
      if (obj.kind === 'project' && projects.length > 1) errors.push('Backup jenis "project" seharusnya berisi tepat satu project (ditemukan ' + projects.length + ').');
    }
    return { ok: errors.length === 0, errors: errors, projects: projects };
  }
  /* Backup (v1 atau v2) -> data v2 yang ternormalisasi. */
  function backupToData(backup) {
    if (!backup || backup.version === 1 || !backup.library) return migrateData({ projects: backup ? backup.projects : [], activeProjectId: backup ? backup.activeProjectId : null }).data;
    return fixReferences({
      formatVersion: FORMAT_VERSION, schema: 'vidprompt-data',
      library: normalizeLibrary(backup.library),
      projects: (backup.projects || []).map(normalizeProject),
      activeProjectId: backup.activeProjectId, savedAt: nowIso()
    });
  }
  function backupSummary(backup) {
    var d = backupToData(backup);
    return {
      kind: backup.kind, exportedAt: backup.exportedAt, version: backup.version,
      includesReferencePhotos: backup.includesReferencePhotos !== false,
      library: { products: d.library.products.length, characters: d.library.characters.length, templates: d.library.templates.length },
      projects: d.projects.map(function (p) { return projectSummary(d, p); })
    };
  }
  function applyBackup(data, backup, options) {
    options = options || {};
    var mode = options.mode === 'replace' ? 'replace' : 'copy';
    var incoming = backupToData(backup);
    var result = { data: data, added: 0, replaced: 0, libraryAdded: 0 };
    function adoptLibrary(lib) {
      var idMap = {};
      ['products', 'characters', 'templates'].forEach(function (kind) {
        lib[kind].forEach(function (e) {
          if (findIn(data.library[kind], e.id)) { idMap[e.id] = e.id; return; }
          data.library[kind].push(e);
          idMap[e.id] = e.id;
          result.libraryAdded++;
        });
      });
      return idMap;
    }
    function remapProject(p, idMap) {
      p.characterIds = (p.characterIds || []).map(function (cid) { return idMap[cid] || null; }).filter(Boolean);
      p.characterId = p.characterIds[0] || null;
      p.activeProductId = (p.activeProductId && idMap[p.activeProductId]) ? idMap[p.activeProductId] : null;
      p.activeTemplateId = (p.activeTemplateId && idMap[p.activeTemplateId]) ? idMap[p.activeTemplateId] : null;
      (p.steps || []).forEach(function (s) { if (s.templateId && idMap[s.templateId]) s.templateId = idMap[s.templateId]; });
      var drafts = {};
      Object.keys(p.drafts || {}).forEach(function (tid) { if (idMap[tid]) drafts[idMap[tid]] = p.drafts[tid]; });
      p.drafts = drafts;
    }
    function uniqueCode(code) {
      return data.projects.some(function (x) { return x.code === code; }) ? suggestCode(data, (code.replace(/-\d+$/, '') || 'PRJ') + '-') : code;
    }
    if (backup.kind === 'project') {
      var src = incoming.projects[0];
      if (mode === 'replace') {
        var target = getProject(data, options.targetProjectId || data.activeProjectId);
        if (!target) throw new Error('Project tujuan tidak ditemukan.');
        remapProject(src, adoptLibrary(incoming.library));
        src.id = target.id;
        data.projects[data.projects.indexOf(target)] = src;
        data.activeProjectId = src.id;
        result.replaced = 1;
      } else {
        remapProject(src, adoptLibrary(incoming.library));
        src.id = uid('prj');
        src.code = uniqueCode(src.code);
        data.projects.push(src);
        data.activeProjectId = src.id;
        result.added = 1;
      }
    } else if (mode === 'replace') {
      // ganti SELURUH data: bank + project
      data.library = incoming.library;
      data.projects = incoming.projects;
      data.activeProjectId = data.projects.some(function (p) { return p.id === backup.activeProjectId; }) ? backup.activeProjectId : data.projects[0].id;
      data.formatVersion = FORMAT_VERSION;
      result.replaced = incoming.projects.length;
    } else {
      var idMap = adoptLibrary(incoming.library);
      incoming.projects.forEach(function (p) {
        remapProject(p, idMap);
        p.id = uid('prj');
        p.code = uniqueCode(p.code);
        data.projects.push(p);
        result.added++;
      });
    }
    fixReferences(data);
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
    createProject: createProject, normalizeProject: normalizeProject, normalizeData: normalizeData, createEmptyData: createEmptyData, createSampleData: createSampleData, addSampleData: addSampleData,
    isLegacyData: isLegacyData, migrateData: migrateData, createLibrary: createLibrary, normalizeLibrary: normalizeLibrary, fixReferences: fixReferences,
    createCharacter: createCharacter, normalizeCharacter: normalizeCharacter, characterLabel: characterLabel,
    getProject: getProject, getActiveProject: getActiveProject, getProduct: getProduct, getActiveProduct: getActiveProduct, getTemplate: getTemplate, getCharacter: getCharacter,
    createStep: createStep, normalizeStep: normalizeStep, defaultFlowSteps: defaultFlowSteps, getStep: getStep, getStepTemplate: getStepTemplate, getCharacters: getCharacters, stepInputs: stepInputs,
    productUsage: productUsage, characterUsage: characterUsage, templateUsage: templateUsage, removeProduct: removeProduct, removeCharacter: removeCharacter, removeTemplate: removeTemplate, restoreBuiltInTemplates: restoreBuiltInTemplates,
    characterStatus: characterStatus, saveCharacter: saveCharacter, productMissingFields: productMissingFields, productStatus: productStatus, validateInputs: validateInputs, canGenerate: canGenerate,
    buildPrompt: buildPrompt, metaText: metaText, copyFull: copyFull, copyContent: copyContent, historyEntry: historyEntry, resultFromHistory: resultFromHistory,
    suggestCode: suggestCode, duplicateProject: duplicateProject, deleteProject: deleteProject, projectSummary: projectSummary,
    parseDelimited: parseDelimited, detectDelimiter: detectDelimiter, csvToProducts: csvToProducts, csvExample: csvExample,
    createBackup: createBackup, validateBackup: validateBackup, backupSummary: backupSummary, applyBackup: applyBackup, backupToData: backupToData
  };
}));
