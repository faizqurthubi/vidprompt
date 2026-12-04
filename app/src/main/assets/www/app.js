/* ============================================================================
 * VidPrompt – app.js (v1.2.7: bank universal + perbaikan audit UX 2026-12-05)
 * Antarmuka (Bahasa Indonesia, mobile-first). Semua data pengguna dirender
 * lewat esc(); tidak ada innerHTML dengan data mentah.
 * Model v2: character, produk, dan template tersimpan di bank universal (data.library);
 * project menyimpan characterIds (multi karakter), activeProductId, alur langkah (steps: template, input, hasil AI eksternal), dan riwayat.
 * ==========================================================================*/
(function () {
  'use strict';
  var VP = window.VP;
  var native = window.VidPromptNative || null; // bridge Kotlin (hanya ada di APK)
  var STORAGE_KEY = 'vidprompt.data.v1'; // kunci dipertahankan agar data lama (skema v1) otomatis dimigrasikan saat dibuka
  var PRE_V2_PREFIX = 'vidprompt.data.v1.pre-v2-'; // salinan data lama (pratinjau web) sebelum migrasi
  var data = null;
  var appInfo = null;
  var lastSave = { ok: null, at: null, msg: '' };
  var saveTimer = null;
  var pendingImportCb = null;
  var migrationReport = null; // ringkasan migrasi v1 -> v2; ditampilkan sekali setelah aplikasi dibuka
  var ui = { page: 'generator', bankTab: 'products', bahanCollapsed: false, charId: null, drawer: false, result: null, results: {}, aiBusy: null, charDrafts: {}, modals: [], pageScroll: {} };
  var charBaruUntukProject = false; // character baru dibuat dari dropdown Generator -> langsung dipakai project aktif

  /* ------------------------------------------------------------ helpers */
  function esc(s) {
    return VP.str(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* Ikon SVG sebaris (stroke currentColor), pengganti emoji. Dekoratif: aria-hidden. */
  /* Ikon: Lucide v1.86.0 (ISC) - lisensi di assets/www/licenses/lucide.txt. */
  /* Ikon dari paket with-icons-brutal (MIT, kontributor with icons) — isi di icons.js (window.VP_ICONS).
     Nama kunci mempertahankan nama lama agar titik pemanggilan tidak berubah (mis. 'cross' = ikon x-circle).
     Warna ikon melekat pada file (gaya stiker), bukan mengikuti warna teks. */
  function icon(name) { return '<span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24">' + ((window.VP_ICONS || {})[name] || '') + '</svg></span>'; }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function fmtDate(iso) {
    try { return new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return iso; }
  }
  function fmtTime(iso) {
    try { return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return iso; }
  }
  function activeProject() { return VP.getActiveProject(data); }
  function touch(p) { p.updatedAt = VP.nowIso(); }
  function toast(msg, type, ms) {
    var root = $('#toast-root'); if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.innerHTML = icon(type === 'error' ? 'cross' : (type === 'ok' ? 'check' : 'info')) + '<span>' + esc(msg) + '</span>';
    root.appendChild(el);
    setTimeout(function () { el.classList.add('hide'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 350); }, ms || 3500);
  }
  /* Pesan error di bawah input (DESIGN.md): teks menjelaskan cara memperbaiki, aria-invalid + aria-describedby, fokus ke input. msg = null menghapus. */
  function setFieldError(input, msg) {
    if (!input) return;
    var field = input.closest('.field') || input.parentNode;
    var err = field ? field.querySelector('.field-error') : null;
    if (!msg) {
      if (err && err.classList.contains('is-on')) err.parentNode.removeChild(err);
      input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby');
      return;
    }
    if (!err) { err = document.createElement('small'); err.className = 'field-error is-on'; field.appendChild(err); }
    err.textContent = msg; err.id = 'err-' + (input.id || VP.uid('f'));
    err.classList.add('is-on');
    input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', err.id);
    focusEl(input);
  }
  function appVersion() { return appInfo ? appInfo.versionName : '1.2.7 (web preview)'; }
  function prefersReducedMotion() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function isMobileLayout() { return !!(window.matchMedia && window.matchMedia('(max-width: 1023px)').matches); }
  function appPackage() { return appInfo ? appInfo.packageName : 'id.vidprompt.app'; }
  function onlineText() { return navigator.onLine ? 'Online' : 'Offline'; }
  function updateOnline() {
    var el = $('#onlineStatus'); if (el) el.textContent = onlineText() + ' – fungsi utama berjalan offline; internet hanya untuk pembaruan dan Asisten AI bila Anda mengaktifkannya';
    var dot = $('#connDot'); if (dot) { dot.className = 'dot ' + (navigator.onLine ? 'on' : 'off'); dot.title = onlineText(); }
  }
  function updateSaveStatus(ok, msg) {
    lastSave = { ok: ok, at: VP.nowIso(), msg: msg || '' };
    var el = $('#saveStatus'); if (el) el.textContent = lastSaveText();
    var el2 = $('#saveStatusInline'); if (el2) el2.textContent = lastSaveText();
  }
  function lastSaveText() {
    if (lastSave.ok === null) return 'Belum ada perubahan sejak dibuka';
    return lastSave.ok ? ('Tersimpan ' + fmtTime(lastSave.at)) : ('Gagal menyimpan: ' + lastSave.msg);
  }
  function charName(c) { return c ? (VP.characterLabel(c) + (c.isSample ? ' (contoh)' : '')) : 'Belum ada character'; }
  function usageText(n) { return n ? ('Dipakai ' + n + ' project') : 'Belum dipakai project mana pun'; }
  /* Relasi antar-entitas ditampilkan sebagai chip (S-8), bukan aksi berkonteks project. */
  function chipRelasi(n) { return '<span class="pill">' + (n ? 'Dipakai ' + n + ' project' : 'Belum dipakai') + '</span>'; }

  /* --------------------------------------------------------- persistence */
  function persist() {
    data.savedAt = VP.nowIso();
    var json = JSON.stringify(data);
    var ok = false, msg = '';
    if (native && native.saveData) {
      try { var r = native.saveData(json); ok = (r === 'ok'); msg = ok ? '' : String(r); } catch (e) { msg = String(e); }
    } else {
      try { localStorage.setItem(STORAGE_KEY, json); ok = true; } catch (e) { msg = (e && e.message) ? e.message : String(e); }
    }
    updateSaveStatus(ok, msg);
    if (!ok) toast('Gagal menyimpan data (' + msg + '). Jangan tutup aplikasi sebelum penyimpanan berhasil.', 'error', 8000);
    return ok;
  }
  function schedulePersist() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveTimer = null; persist(); }, 300);
  }
  /* Salinan data lama sebelum migrasi skema: file terpisah di storage pribadi (APK) atau kunci localStorage terpisah (web). */
  function keepPreV2Copy(raw) {
    var stamp = VP.nowIso().replace(/[:.]/g, '-');
    if (native && native.savePreV2) { try { return native.savePreV2(raw) || null; } catch (e) { return null; } }
    var key = PRE_V2_PREFIX + stamp;
    try { localStorage.setItem(key, raw); return key; } catch (e) { return null; }
  }
  function load() {
    var raw = '';
    try { raw = (native && native.loadData) ? String(native.loadData() || '') : String(localStorage.getItem(STORAGE_KEY) || ''); } catch (e) { raw = ''; }
    if (!raw) { data = VP.normalizeData(null); persist(); return; }
    var parsed = null;
    try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
    if (!parsed || !Array.isArray(parsed.projects)) {
      var stamp = VP.nowIso().replace(/[:.]/g, '-');
      try { localStorage.setItem(STORAGE_KEY + '.corrupt.' + stamp, raw); } catch (e2) { /* abaikan */ }
      if (native && native.saveCorrupt) { try { native.saveCorrupt(raw); } catch (e2) { /* abaikan */ }
      }
      data = VP.normalizeData(null); persist();
      toast('Data lokal tidak terbaca (rusak). Salinan data lama disimpan sebagai vidprompt-corrupt-' + stamp + '. Aplikasi dimulai dengan data contoh.', 'error', 10000);
      return;
    }
    if (VP.isLegacyData(parsed)) {
      // Skema v1 (character/produk/template per project) -> v2 (bank universal). Salinan data lama disimpan dulu.
      var savedAs = keepPreV2Copy(raw);
      var mig = VP.migrateData(parsed);
      data = mig.data;
      migrationReport = mig.report;
      migrationReport.savedAs = savedAs;
      persist();
      return;
    }
    data = VP.normalizeData(parsed);
  }

  /* ------------------------------------------------------------- modals */
  var FOCUSABLE_SEL = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function focusables(root) {
    if (!root) return [];
    return $all(FOCUSABLE_SEL, root).filter(function (el) { return el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0; });
  }
  function focusEl(el) {
    if (!el || !el.focus) return false;
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
    return true;
  }
  function setBackgroundInert(on) {
    var app = $('.app'); if (!app) return;
    if (on) { app.setAttribute('inert', ''); app.setAttribute('aria-hidden', 'true'); }
    else { app.removeAttribute('inert'); app.removeAttribute('aria-hidden'); }
  }
  function trapTab(e, root) {
    var f = focusables(root);
    if (!f.length) { e.preventDefault(); focusEl(root); return; }
    var first = f[0], last = f[f.length - 1], a = document.activeElement;
    if (a === root || !root.contains(a)) { e.preventDefault(); focusEl(e.shiftKey ? last : first); return; }
    if (e.shiftKey && a === first) { e.preventDefault(); focusEl(last); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); focusEl(first); }
  }
  function openModal(opts) {
    var root = $('#modal-root');
    var m = { id: VP.uid('modal'), opts: opts, opener: document.activeElement };
    ui.modals.push(m);
    var layer = document.createElement('div');
    layer.className = 'modal-layer';
    layer.id = m.id;
    layer.innerHTML = '<div class="scrim" data-action="modal-scrim"></div>' +
      '<div class="modal ' + (opts.size || 'md') + '" role="dialog" aria-modal="true" aria-labelledby="' + m.id + '-title">' +
      '<div class="modal-head"><h3 id="' + m.id + '-title">' + esc(opts.title) + '</h3><button class="icon-btn" data-action="modal-close" aria-label="Tutup">' + icon('close') + '</button></div>' +
      '<div class="modal-body">' + opts.body + '</div>' +
      (opts.footer ? '<div class="modal-foot">' + opts.footer + '</div>' : '') + '</div>';
    root.appendChild(layer);
    document.body.classList.add('modal-open');
    kunciGulir();
    // Fokus dipindah ke dalam modal SEBELUM latar dibuat inert (hindari aria-hidden pada elemen yang memegang fokus).
    // Prioritas: [data-autofocus] -> kontrol pertama di body -> tombol pertama di footer -> wadah modal.
    var modalEl = layer.querySelector('.modal');
    modalEl.setAttribute('tabindex', '-1');
    var bodyEl = layer.querySelector('.modal-body'), footEl = layer.querySelector('.modal-foot');
    var initial = layer.querySelector('[data-autofocus]') || focusables(bodyEl)[0] || (footEl ? focusables(footEl)[0] : null) || modalEl;
    focusEl(initial);
    setBackgroundInert(true);
    if (opts.onMount) opts.onMount(layer);
    updateBackFlag();
    return m;
  }
  function closeTopModal() {
    var m = ui.modals.pop();
    if (!m) return false;
    var layer = document.getElementById(m.id);
    if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
    if (m.opts.onClose) m.opts.onClose();
    if (!ui.modals.length) {
      document.body.classList.remove('modal-open');
      bukaKunciGulir();
      setBackgroundInert(false);
      // kembalikan fokus ke elemen pembuka modal bila masih ada
      var op = m.opener;
      if (op && op !== document.body && op !== document.documentElement && document.documentElement.contains(op) && !(op.closest && op.closest('[inert]'))) focusEl(op);
    }
    updateBackFlag();
    return true;
  }
  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      var done = false;
      function fin(v) { if (!done) { done = true; resolve(v); } }
      openModal({
        title: opts.title || 'Konfirmasi',
        body: '<p>' + esc(opts.message) + '</p>' + (opts.detail ? '<p class="muted small">' + esc(opts.detail) + '</p>' : ''),
        footer: '<button class="btn" data-x="cancel">' + esc(opts.cancelLabel || 'Batal') + '</button><button class="btn ' + (opts.danger ? 'danger' : 'primary') + '" data-x="ok">' + esc(opts.confirmLabel || 'Lanjutkan') + '</button>',
        onMount: function (el) {
          el.querySelector('[data-x="ok"]').addEventListener('click', function () { fin(true); closeTopModal(); });
          el.querySelector('[data-x="cancel"]').addEventListener('click', function () { fin(false); closeTopModal(); });
        },
        onClose: function () { fin(false); }
      });
    });
  }
  /* Penjelasan keputusan user (arsitektur v2): entitas bank yang masih dirujuk project tidak dihapus, ditolak dengan alasan. */
  function blockedDialog(title, reason) {
    openModal({
      title: esc(title),
      body: '<div class="status warn">' + icon('info') + '<b>' + esc(reason) + '</b></div>' +
        '<p class="muted small">Entitas bank yang masih dipakai project tidak dihapus agar project tersebut tidak kehilangan data. Pilih entitas lain di project yang disebutkan (dropdown di Generator), lalu hapus lagi.</p>',
      footer: '<button class="btn" data-action="modal-close">Tutup</button>'
    });
  }
  /* Ringkasan migrasi v1 -> v2: ditampilkan sekali setelah data lama dipindahkan ke bank. */
  function showMigrationSummary() {
    var r = migrationReport;
    if (!r) return;
    migrationReport = null;
    var li = function (label, total, merged, flagged) {
      return '<li><span>' + esc(label) + '</span> ' + total + ' dipindahkan' + (merged ? ', ' + merged + ' digabung karena identik' : '') + (flagged ? ', ' + flagged + ' ditandai “kemungkinan duplikat”' : '') + '</li>';
    };
    openModal({
      title: 'Data dipindahkan ke bank universal',
      body: '<p>VidPrompt 1.1.0 menyimpan <b>character, produk, dan template di satu bank</b> yang bisa dipakai semua project. Data lama Anda telah dipindahkan otomatis; setiap project tetap memakai character, produk, dan template yang sama seperti sebelumnya.</p>' +
        '<ul class="kv small">' +
        '<li><span>Project</span> ' + r.projects + ' (tidak berubah)</li>' +
        li('Produk', r.products, r.mergedProducts, r.flaggedProducts) +
        li('Character', r.characters, r.mergedCharacters, r.flaggedCharacters) +
        li('Template', r.templates, r.mergedTemplates, r.flaggedTemplates) +
        '</ul>' +
        '<p class="muted small">' + (r.savedAs ? 'Salinan data lama (sebelum migrasi) disimpan sebagai <code>' + esc(r.savedAs) + '</code>.' : 'Salinan data lama tidak bisa dibuat (penyimpanan penuh atau tidak tersedia).') + ' Tidak ada data yang dibuang. Entri yang ditandai “kemungkinan duplikat” dapat Anda periksa dan hapus manual di halaman Bank.</p>',
      footer: '<button class="btn primary" data-action="modal-close">Mengerti</button>'
    });
  }
  function updateBackFlag() {
    // Flag Back sistem (S-6): aktif selama masih ada yang bisa ditutup/dikembalikan.
    var flag = ui.drawer || ui.modals.length > 0 ||
      ui.page === 'bank' || ui.page === 'backup' || ui.page === 'history';
    if (native && native.setBackFlag) { try { native.setBackFlag(flag); } catch (e) { /* abaikan */ } }
  }
  /* Urutan Back sistem (S-6): tutup modal → tutup drawer → dari Bank/Backup kembali ke
     layar project terakhir → dari Riwayat kembali ke Generator → dari Generator/Mulai
     biarkan Android keluar aplikasi. */
  window.VPApp = {
    handleBack: function () {
      if (ui.modals.length) { closeTopModal(); return true; }
      if (ui.drawer) { closeDrawer(); return true; }
      if (ui.page === 'bank' || ui.page === 'backup') { navigate(ui.lastProjectPage || 'generator'); return true; }
      if (ui.page === 'history') { navigate('generator'); return true; }
      return false;
    }
  };

  /* --------------------------------------------------------------- shell */
  function syncDrawer() {
    var sb = $('#sidebar'), mb = $('.menu-btn');
    var open = !!ui.drawer;
    var hadFocus = !!(sb && sb.contains(document.activeElement));
    document.body.classList.toggle('drawer-open', open);
    if (open) kunciGulir(); else bukaKunciGulir();
    // Sidebar di luar layar (mobile, drawer tertutup) tidak boleh bisa difokus
    if (sb) sb.inert = !!(isMobileLayout() && !open);
    if (mb) mb.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (!open && hadFocus) focusEl(mb); // fokus ditinggalkan sidebar -> kembali ke tombol menu
    updateBackFlag();
  }
  function openDrawer() { ui.drawer = true; syncDrawer(); focusEl($('#sidebar')); }
  function closeDrawer() { var was = ui.drawer; ui.drawer = false; syncDrawer(); if (was) focusEl($('.menu-btn')); }
  function renderSidebar() {
    $('#projectList').innerHTML = data.projects.map(function (p) {
      var active = p.id === data.activeProjectId;
      var prod = VP.getActiveProduct(data, p);
      return '<li><button class="proj-item' + (active ? ' active' : '') + '" data-action="switch-project" data-id="' + esc(p.id) + '" aria-current="' + (active ? 'true' : 'false') + '">' +
        '<span class="proj-name">' + esc(p.name) + '</span>' +
        '<span class="proj-meta">' + esc(p.code) + ', ' + esc(prod ? prod.name : 'Belum ada produk aktif') + (p.isSample ? ', DATA CONTOH' : '') + '</span>' +
        '</button></li>';
    }).join('');
    var ss = $('#saveStatus'); if (ss) { ss.textContent = lastSaveText(); ss.className = 'save-status ' + (lastSave.ok === false ? 'bad' : ''); }
  }
  function pageKosong() {
    return '<div class="placeholder"><p>Belum ada project. Buat project baru untuk mulai menyusun prompt.</p>' +
      '<div class="row-actions"><button class="btn primary big" data-action="new-project">' + icon('plus') + 'Project baru</button></div></div>';
  }
  // Fallback lama: hanya dipakai bila benar-benar tidak ada project.
  // Sejak perbaikan audit UX 2026-12-05, aplikasi membuka project aktif/terakhir
  // langsung ke Generator; pageMulai tidak lagi jadi layar awal bawaan.
  function pageMulai() {
    return '<div class="halaman-awal"><button class="btn primary big" data-action="new-project">' + icon('plus') + 'Project baru</button></div>';
  }
  function renderTopbar(p) {
    // Shell kontekstual: layar project (Generator/Riwayat) vs layar global (Bank/Backup).
    if (!p || ui.page === 'mulai') { // halaman awal: tanpa chrome project, judul aplikasi
      $('#pageTitle').textContent = 'VidPrompt';
      $('#pageTitle').removeAttribute('title');
      $('#projectCode').hidden = true;
      $('#sampleBanner').hidden = true;
      $('#backBtn').hidden = true;
      $('#moreBtn').hidden = true;
      $('#tabBar').hidden = true;
      $all('.side-link[data-nav]').forEach(function (b) { b.classList.remove('active'); b.removeAttribute('aria-current'); });
      return;
    }
    var global = ui.page === 'bank' || ui.page === 'backup';
    var judul = $('#pageTitle'), kode = $('#projectCode'), banner = $('#sampleBanner');
    if (global) {
      judul.textContent = ui.page === 'bank' ? 'Bank' : 'Backup & Pengaturan';
      judul.removeAttribute('title');
      kode.hidden = true;
      banner.hidden = true; // banner data contoh milik konteks project
    } else {
      judul.textContent = p.name;
      judul.title = p.name; // nama lengkap tetap bisa dilihat saat terpotong
      kode.hidden = false;
      kode.textContent = p.code;
      banner.hidden = !p.isSample;
    }
    $('#backBtn').hidden = !global;   // kembali ke layar project terakhir
    $('#moreBtn').hidden = global;    // pengaturan project hanya di layar project
    renderTabs();
    $all('.side-link[data-nav]').forEach(function (b) {
      var on = b.getAttribute('data-nav') === ui.page;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }
  function renderTabs() {
    var nav = $('#tabBar');
    if (ui.page === 'bank') {
      var tabs = [['products', 'Produk', 'package'], ['characters', 'Character', 'user'], ['templates', 'Template', 'layout-template']];
      var counts = { products: data.library.products.length, characters: data.library.characters.length, templates: data.library.templates.length };
      nav.hidden = false;
      nav.className = 'tabs bank-tabs';
      nav.setAttribute('aria-label', 'Bagian bank');
      nav.innerHTML = tabs.map(function (t) {
        var on = ui.bankTab === t[0];
        return '<button class="' + (on ? 'active' : '') + '" data-action="bank-tab" data-id="' + t[0] + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + icon(t[2]) + t[1] + ' (' + counts[t[0]] + ')</button>';
      }).join('');
    } else if (ui.page === 'backup' || ui.page === 'mulai') {
      nav.hidden = true;
      nav.innerHTML = '';
    } else {
      nav.hidden = false;
      nav.className = 'tabs';
      nav.setAttribute('aria-label', 'Bagian project');
      nav.innerHTML = '<button data-nav="generator"' + (ui.page === 'generator' ? ' class="active" aria-current="page"' : '') + '>' + icon('image-sparkles') + 'Generator</button>' +
        '<button data-nav="history"' + (ui.page === 'history' ? ' class="active" aria-current="page"' : '') + '>' + icon('history') + 'Riwayat</button>';
    }
  }
  function render() {
    var p = activeProject();
    renderSidebar();
    renderTopbar(p);
    $('#page').innerHTML = ui.page === 'mulai' ? pageMulai() : (p ? renderPage(p) : pageKosong());
    updateOnline();
    updateBackFlag();
  }
  function renderPage(p) {
    switch (ui.page) {
      case 'history': return pageHistory(p);
      case 'bank': return pageBank(p);
      case 'backup': return pageBackup(p);
      default: return pageGenerator(p);
    }
  }
  function navigate(page) {
    // navigasi lama (tab Character/Produk/Template) kini mengarah ke halaman Bank
    if (page === 'character') { ui.bankTab = 'characters'; var ap = activeProject(); ui.charId = ap && ap.characterIds ? ap.characterIds[0] : null; page = 'bank'; }
    else if (page === 'products') { ui.bankTab = 'products'; page = 'bank'; }
    else if (page === 'templates') { ui.bankTab = 'templates'; page = 'bank'; }
    if (ui.page !== page && drafCharacterKotor()) {
      konfirmasiBuangDraf(function () { navigate(page); });
      return;
    }
    if (ui.page !== page) { ui.charDrafts = {}; }
    ui.page = page;
    if (page === 'generator' || page === 'history' || page === 'mulai') ui.lastProjectPage = page;
    ui.drawer = false;
    syncDrawer();
    render();
    window.scrollTo(0, 0);
    var main = $('.main'); if (main && main.scrollTo) main.scrollTo(0, 0);
  }

  /* Tangani keyboard layar sentuh: keyboard mengambang di atas halaman, jadi lapisan modal
     harus diangkat setinggi keyboard. Ukuran diambil dari visualViewport lalu dipasang sebagai
     --keyboard-inset; CSS memakainya untuk modal dan toast. */
  function perbaruiViewportVisual() {
    var vv = window.visualViewport;
    if (!vv) return;
    var top = Math.max(0, Math.round(vv.offsetTop));
    var tinggi = Math.max(0, Math.round(vv.height));
    var st = document.documentElement.style;
    // lapisan modal diikat langsung ke viewport visual: otomatis tepat di atas keyboard,
    // berapa pun tinggi keyboard sebenarnya dan apa pun perilaku browser
    st.setProperty('--vv-top', top + 'px');
    st.setProperty('--vv-height', tinggi + 'px');
    st.setProperty('--keyboard-inset', Math.max(0, Math.round(window.innerHeight - tinggi - top)) + 'px');
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', perbaruiViewportVisual);
    window.visualViewport.addEventListener('scroll', perbaruiViewportVisual);
    perbaruiViewportVisual();
  }
  // ketuk di mana saja di luar kotak input menutup keyboard
  var pointerMulaiDiModal = false;
  document.addEventListener('pointerdown', function (e) {
    pointerMulaiDiModal = !!(e.target.closest && e.target.closest('.modal'));
    var a = document.activeElement;
    if (a && a.matches && a.matches('input, textarea') && !(e.target.closest && e.target.closest('input, textarea, label'))) a.blur();
  }, true);
  // bantu input yang sedang diedit tetap terlihat setelah keyboard terbuka
  document.addEventListener('focusin', function (e) {
    if (!e.target.matches || !e.target.matches('.modal input, .modal textarea')) return;
    setTimeout(function () {
      try { e.target.scrollIntoView({ block: 'nearest', behavior: 'auto' }); } catch (_) {}
    }, 250);
  });

  /* kunci gulir latar saat modal/drawer terbuka.
     body dipasangi position:fixed (paling kokoh untuk Android WebView) dan <html> ikut dikunci,
     karena overflow-x:hidden di <html> membuat kunci overflow:hidden di body tidak mengunci viewport. */
  var scrollTerkunci = 0;
  function kunciGulir() {
    if (document.body.classList.contains('scroll-locked')) return;
    scrollTerkunci = window.scrollY || document.documentElement.scrollTop || 0;
    document.documentElement.classList.add('scroll-locked');
    document.body.classList.add('scroll-locked');
    document.body.style.top = (-scrollTerkunci) + 'px';
  }
  function bukaKunciGulir() {
    if (!document.body.classList.contains('scroll-locked')) return;
    if (document.body.classList.contains('modal-open') || document.body.classList.contains('drawer-open')) return;
    document.documentElement.classList.remove('scroll-locked');
    document.body.classList.remove('scroll-locked');
    document.body.style.top = '';
    window.scrollTo(0, scrollTerkunci);
  }

  /* ------------------------------------------------- dropdown buatan (cselect) */
  /* Menggantikan <select> bawaan browser (DESIGN.md v2): tombol pemicu + listbox
     dengan dukungan keyboard (panah, Enter, Escape, Home/End, ketik untuk mencari).
     Nilai disimpan di input tersembunyi dengan atribut asli (mis. data-gen-character)
     sehingga alur "change" yang sudah ada tetap berjalan tanpa perubahan. */
  var cselectSeq = 0;
  function cselectHtml(inputAttrs, options, value, placeholder, disabled) {
    var id = 'csl-' + (++cselectSeq);
    var cur = null;
    options.forEach(function (o) { if (o.value === (value || '')) cur = o; });
    var html = '<div class="cselect" data-cselect><input type="hidden" ' + inputAttrs + ' value="' + esc(value || '') + '">';
    html += '<button type="button" class="cselect-trigger" data-cselect-trigger aria-haspopup="listbox" aria-expanded="false" aria-controls="' + id + '" aria-label="' + esc(placeholder) + '"' + (disabled ? ' disabled' : '') + '>' +
      '<span class="cselect-value">' + esc(cur ? cur.label : placeholder) + '</span>' +
      '<span class="cselect-caret">' + icon('chevron-down') + '</span></button>';
    html += '<ul class="cselect-list" role="listbox" id="' + id + '" hidden>';
    options.forEach(function (o) {
      html += '<li role="option" tabindex="-1" data-value="' + esc(o.value) + '" aria-selected="' + (cur && o.value === cur.value ? 'true' : 'false') + '"><span class="cselect-teks">' + (o.icon ? icon(o.icon) : '') + esc(o.label) + '</span><span class="cselect-centang">' + icon('check') + '</span></li>';
    });
    return html + '</ul></div>';
  }
  function cselectCloseAll(except) {
    [].forEach.call(document.querySelectorAll('.cselect[data-open]'), function (w) {
      if (w === except) return;
      w.removeAttribute('data-open');
      var t = w.querySelector('.cselect-trigger'); if (t) t.setAttribute('aria-expanded', 'false');
      var l = w.querySelector('.cselect-list'); if (l) l.hidden = true;
    });
  }
  function cselectOpen(wrap) {
    cselectCloseAll(wrap);
    wrap.setAttribute('data-open', '');
    var t = wrap.querySelector('.cselect-trigger'), l = wrap.querySelector('.cselect-list');
    t.setAttribute('aria-expanded', 'true'); l.hidden = false;
    var act = l.querySelector('li[aria-selected="true"]') || l.querySelector('li');
    if (act) act.focus();
  }
  function cselectPick(wrap, li) {
    var input = wrap.querySelector('input[type="hidden"]');
    var prev = input.value;
    input.value = li.getAttribute('data-value');
    [].forEach.call(wrap.querySelectorAll('.cselect-list li'), function (o) { o.setAttribute('aria-selected', o === li ? 'true' : 'false'); });
    var v = wrap.querySelector('.cselect-value'); if (v) v.textContent = li.textContent.trim();
    cselectCloseAll();
    var t = wrap.querySelector('.cselect-trigger'); if (t) t.focus();
    if (prev !== input.value) input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /* ------------------------------------------------------------ generator */
  /* Tile status (pola "tile aksi" DESIGN.md): ikon keadaan, label, satu baris status, aksi "Buka". */
  function stepHtml(n, label) { return '<span class="num-badge nb-' + n + '">' + n + '</span>' + esc(label); }
  var NAV_LABELS = { character: 'Buka Character', characters: 'Buka Character', products: 'Buka Produk', templates: 'Buka Template', bank: 'Buka Bank' };
  function statusLine(ok, label, status, navTo, extra) {
    return '<li class="' + (ok ? 'ok' : 'bad') + '"><span class="tick">' + icon(ok ? 'check' : 'cross') + '</span>' +
      '<span class="tile-text"><b>' + esc(label) + '</b><span class="tile-status">' + esc(status) + '</span></span>' +
      (navTo ? '<button class="link" data-nav="' + navTo + '">' + (NAV_LABELS[navTo] || 'Buka') + '</button>' : '') + (extra || '') + '</li>';
  }
  function characterTileText(character) {
    if (!character) return 'Belum ada character yang dipilih';
    var cs = VP.characterStatus(character);
    return !cs.locked ? 'Belum dikunci' : (cs.complete ? 'Lengkap dan terkunci' : 'Terkunci, belum lengkap: ' + cs.missing.join(', '));
  }
  function genStatusHtml(check) {
    var items = [];
    if (!check.characters.length) {
      items.push(statusLine(false, 'Character Bible', 'Belum ada character yang dipilih', 'character'));
    } else {
      check.characters.forEach(function (cc) {
        items.push(statusLine(!!cc.status.locked && cc.status.complete, 'Character: ' + charName(cc.character), characterTileText(cc.character), 'character'));
      });
    }
    if (check.product) {
      var ps = VP.productStatus(check.product, check.template);
      items.push(statusLine(ps.complete, 'BAHAN produk', ps.complete ? 'Lengkap untuk langkah ini' : 'Belum lengkap: ' + ps.missing.map(function (m) { return m.label; }).join(', '), ps.complete ? 'products' : null, ps.complete ? '' : '<button class="btn small" data-action="product-edit" data-id="' + esc(check.product.id) + '">Lengkapi BAHAN</button>'));
    } else items.push(statusLine(false, 'BAHAN produk', 'Belum ada produk yang dipilih', 'products'));
    if (check.template) {
      var noInputs = !check.template.extraInputs.length;
      items.push(statusLine(check.missingInputs.length === 0, 'Input langkah', check.missingInputs.length === 0 ? (noInputs ? 'Tidak ada input tambahan' : 'Lengkap') : 'Belum diisi: ' + check.missingInputs.join(', '), null));
    }
    return '<ul class="checklist" aria-label="Status kelengkapan langkah">' + items.join('') + '</ul>';
  }
  function stepResultHtml(r, stepId) {
    if (!r) return '<div class="placeholder"><p>Belum ada prompt untuk langkah ini. Lengkapi bagian di atas, lalu tekan <b class="marker">Buat prompt</b>.</p></div>';
    return '<div class="card-head"><h3 class="result-heading" tabindex="-1" id="resultHeading-' + esc(stepId) + '">Hasil prompt</h3>' +
      (r.meta && r.meta.aiComposed ? '<span class="pill warn">Disusun AI</span>' : '') +
      '<button class="btn primary" data-action="copy-full" data-step="' + esc(stepId) + '">' + icon('clipboard-copy') + 'Salin prompt</button></div>' +
      '<div class="meta-row">' + (r.meta.stepName ? '<span class="pill">Langkah: ' + esc(r.meta.stepName) + '</span>' : '') + '<span class="pill">Project: ' + esc(r.meta.projectCode) + '</span><span class="pill">Produk: ' + esc(r.meta.productName) + '</span><span class="pill">Template: ' + esc(r.meta.templateName) + '</span>' + (r.isDemo ? '<span class="pill demo">DATA CONTOH</span>' : '') + '</div>' +
      '<pre class="prompt" id="promptPre-' + esc(stepId) + '">' + esc(r.content) + '</pre>' +
      '<div class="row-actions"><button class="btn" data-action="copy-content" data-step="' + esc(stepId) + '">' + icon('copy') + 'Salin isi saja</button></div>' +
      '<p class="muted small"><b>Salin prompt</b> berisi metadata plus blok prompt. <b>Salin isi saja</b> hanya isi promptnya.</p>';
  }
  function charRowHtml(p, cid, i) {
    var others = p.characterIds.filter(function (x, j) { return j !== i; });
    var opts = data.library.characters.filter(function (c) { return others.indexOf(c.id) === -1; })
      .map(function (c) { return { value: c.id, label: charName(c) }; });
    opts.push({ value: '__baru__', label: 'Character baru\u2026', icon: 'plus' });
    var c = VP.getCharacter(data, cid);
    return '<div class="char-row">' +
      cselectHtml('data-char-row="' + i + '"', opts, cid, c ? charName(c) : 'Pilih character\u2026', false) +
      '<button class="btn icon-only ghost char-row-x" data-action="char-row-remove" data-id="' + i + '" aria-label="Lepas character ' + esc(c ? charName(c) : '') + '" title="Lepas dari project">' + icon('close') + '</button>' +
      '</div>';
  }
  function charRowAddHtml(p) {
    var dipakai = p.characterIds.slice();
    var sisa = data.library.characters.filter(function (c) { return dipakai.indexOf(c.id) === -1; });
    var opts = [{ value: '', label: 'Tambah character\u2026' }]
      .concat(sisa.map(function (c) { return { value: c.id, label: charName(c) }; }))
      .concat([{ value: '__baru__', label: 'Character baru\u2026', icon: 'plus' }]);
    // Semua character sudah terpilih -> selector nonaktif (keputusan pemilik 4 Des 2026);
    // bank kosong tetap aktif agar "Character baru..." bisa membuat karakter pertama.
    var mati = data.library.characters.length > 0 && !sisa.length;
    return '<div class="char-row char-row-add">' + cselectHtml('data-char-add', opts, '', 'Tambah character\u2026', mati) + (mati ? '<p class="muted small char-add-note">' + data.library.characters.length + '/' + data.library.characters.length + ' character sudah dipakai di project ini.</p>' : '') + '</div>';
  }
  function pageGenerator(p) {
    var product = VP.getActiveProduct(data, p);
    var html = '<div class="gen-grid">';
    /* Bahan project: dipakai semua langkah. Produk satu, character boleh lebih dari satu. */
    html += '<section class="card"><div class="card-head"><h2 class="step-head">Bahan project</h2><button class="btn small" data-action="bahan-toggle" aria-expanded="' + (ui.bahanCollapsed ? 'false' : 'true') + '">' + (ui.bahanCollapsed ? 'Ubah bahan' : 'Ciutkan') + '</button></div>';
    if (ui.bahanCollapsed) {
      var charNames = p.characterIds.map(function (cid) { var c = VP.getCharacter(data, cid); return c ? charName(c) : ''; }).filter(Boolean);
      html += '<p class="muted small">Character: ' + esc(charNames.length ? charNames.join(', ') : 'belum dipilih') + ' &middot; Produk: ' + esc(product ? product.name : 'belum dipilih') + '</p></section>';
    } else {
    html += '<div class="field"><span>Character (boleh lebih dari satu)</span><div class="char-rows">';
    p.characterIds.forEach(function (cid, i) { html += charRowHtml(p, cid, i); });
    html += charRowAddHtml(p);
    if (!data.library.characters.length) html += '<p class="muted small">Belum ada character di bank.</p>';
    html += '</div></div>';
    html += '<div class="row-actions"><button class="btn small ghost" data-nav="bank" data-bank-tab="characters">Kelola Character Bank</button></div>';
    var prodOpts = data.library.products.length
      ? [{ value: '', label: product ? '\u2013 pilih produk \u2013' : 'Belum ada produk yang dipilih' }].concat(data.library.products.map(function (pr) { return { value: pr.id, label: pr.name }; }))
      : [{ value: '', label: 'Belum ada produk' }];
    html += '<div class="field"><span>Produk</span>' + cselectHtml('data-gen-product', prodOpts, product ? product.id : '', prodOpts[0].label, !data.library.products.length) + '</div>';
    html += '<div class="row-actions"><button class="btn small" data-action="product-new">' + icon('plus') + 'Tambah produk</button><button class="btn small ghost" data-nav="bank" data-bank-tab="products">Kelola Product Bank</button></div>';
    html += '</section>';
    }
    /* Rangkaian langkah: tiap langkah satu goal, satu template, satu prompt untuk AI eksternal. */
    p.steps.forEach(function (step, idx) {
      var template = VP.getStepTemplate(data, step);
      var check = VP.canGenerate(data, p, step);
      var inputs = VP.stepInputs(step);
      var r = ui.results[step.id] || null;
      var anyResult = p.steps.some(function (s) { return !!ui.results[s.id]; });
      var firstPending = !anyResult && !p.steps.slice(0, idx).some(function (s) { return !ui.results[s.id]; });
      html += '<section class="card step-card" data-step-card="' + esc(step.id) + '">';
      html += '<div class="card-head"><h2 class="step">' + stepHtml(idx + 1, step.nama) + '</h2><div class="row-actions">' +
        '<button class="btn small icon-only" data-action="step-rename" data-id="' + esc(step.id) + '" aria-label="Ubah nama langkah" title="Ubah nama langkah">' + icon('pencil') + '</button>' +
        (idx > 0 ? '<button class="btn small" data-action="step-up" data-id="' + esc(step.id) + '">Naik</button>' : '') +
        (idx < p.steps.length - 1 ? '<button class="btn small" data-action="step-down" data-id="' + esc(step.id) + '">Turun</button>' : '') +
        (p.steps.length > 1 ? '<button class="btn small icon-only danger ghost" data-action="step-remove" data-id="' + esc(step.id) + '" aria-label="Hapus langkah ' + esc(step.nama) + '" title="Hapus langkah">' + icon('trash-2') + '</button>' : '') +
        '</div></div>';
      var tplOpts = data.library.templates.length
        ? data.library.templates.map(function (t) { return { value: t.id, label: t.name }; })
        : [{ value: '', label: 'Belum ada template' }];
      html += '<div class="field"><span>Template</span>' + cselectHtml('data-gen-template data-step="' + esc(step.id) + '"', tplOpts, template ? template.id : '', tplOpts[0].label, !data.library.templates.length) + '</div>';
      if (template && template.extraInputs.length) {
        template.extraInputs.forEach(function (i) {
          var missing = i.required && VP.isBlank(inputs[i.id]);
          html += '<label class="field' + (missing ? ' missing' : '') + '" data-field-for="' + esc(step.id) + ':' + esc(i.id) + '"><span>' + esc(i.label) + (i.required ? ' <b class="req">wajib</b>' : ' <i class="opt">(opsional)</i>') + '</span>' +
            '<textarea rows="3" data-input="' + esc(i.id) + '" data-step="' + esc(step.id) + '"' + (i.required ? ' aria-describedby="err-' + esc(step.id) + ':' + esc(i.id) + '"' : '') + (missing ? ' aria-invalid="true"' : '') + ' placeholder="' + esc(i.placeholder) + '">' + esc(inputs[i.id] || '') + '</textarea>' + (i.required ? '<small class="field-error" id="err-' + esc(step.id) + ':' + esc(i.id) + '">Wajib diisi sebelum prompt bisa dibuat.</small>' : '') + '</label>';
        });
      }
      html += '<label class="field"><span>Hasil dari AI lain (opsional)</span><textarea rows="3" data-hasil="' + esc(step.id) + '" placeholder="Tempel jawaban ChatGPT/AI lain di sini; otomatis jadi bahan langkah berikutnya.">' + esc(step.hasil || '') + '</textarea></label>';
      html += '<h3 class="step">Periksa & buat</h3><div id="genStatus-' + esc(step.id) + '">' + genStatusHtml(check) + '</div>';
      html += '<div class="row-actions sticky gen-actions"><button id="btnGenerate-' + esc(step.id) + '" class="btn primary big" data-action="generate" data-id="' + esc(step.id) + '"' + (check.ok ? '' : ' disabled') + '>' + icon('text-cursor-input') + 'Buat prompt</button>' +
        '<button class="btn big ai" data-action="ai-susun" data-id="' + esc(step.id) + '">Susun dengan AI</button></div>';
      html += '<div class="ai-status" data-ai-status="' + esc(step.id) + '"></div>';
      html += '<div class="step-result" data-result="' + esc(step.id) + '">' + stepResultHtml(r, step.id) + '</div>';
      html += '</section>';
    });
    html += '<div class="row-actions"><button class="btn" data-action="step-add">' + icon('plus') + 'Tambah langkah</button></div>';
    html += '</div>';
    return html;
  }
  function refreshGenStatus(stepId) {
    var p = activeProject();
    var step = VP.getStep(p, stepId);
    if (!step) return;
    var check = VP.canGenerate(data, p, step);
    var box = document.getElementById('genStatus-' + step.id);
    if (box) box.innerHTML = genStatusHtml(check);
    var btn = document.getElementById('btnGenerate-' + step.id);
    if (btn) btn.disabled = !check.ok;
    if (check.template) check.template.extraInputs.forEach(function (i) {
      var lab = $('[data-field-for="' + step.id + ':' + i.id + '"]');
      var missing = !!(i.required && VP.isBlank(VP.stepInputs(step)[i.id]));
      if (lab) lab.classList.toggle('missing', missing);
      var ta = lab ? lab.querySelector('[data-input]') : null;
      if (ta) { if (missing) ta.setAttribute('aria-invalid', 'true'); else ta.removeAttribute('aria-invalid'); }
    });
  }
  function generate(stepId) {
    var p = activeProject();
    var step = VP.getStep(p, stepId);
    if (!step) return;
    var check = VP.canGenerate(data, p, step);
    if (!check.ok) {
      toast('Prompt belum bisa dibuat: ' + check.reasons.map(function (r) { return r.text; }).join(', '), 'error', 7000);
      refreshGenStatus(step.id);
      return;
    }
    var r = VP.buildPrompt(data, p, step);
    p.history.unshift(VP.historyEntry(r, p));
    touch(p);
    ui.results[step.id] = r;
    ui.result = r;
    persist();
    render();
    // Orientasi (audit UX 2026-12-05): satu gulir halus ke awal blok hasil saja
    // (heading + tombol Salin prompt terlihat), tanpa fokus yang ikut melompat.
    var heading = document.getElementById('resultHeading-' + step.id);
    if (heading) {
      if (heading.scrollIntoView) heading.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      focusEl(heading);
    }
    toast('Prompt langkah “' + step.nama + '” dibuat dan disimpan ke riwayat project ini.');
  }

  /* ------------------------------------------------------- kelola langkah */
  function stepAdd() {
    var p = activeProject();
    var st = VP.createStep({ nama: 'Langkah ' + (p.steps.length + 1), templateId: data.library.templates[0] ? data.library.templates[0].id : null });
    p.steps.push(st); touch(p); persist(); render();
    toast('Langkah ditambahkan. Ubah namanya lewat tombol pensil.');
  }
  function stepRename(id) {
    var p = activeProject(); var st = VP.getStep(p, id); if (!st) return;
    openModal({
      title: 'Ubah nama langkah',
      body: '<div class="form"><label class="field"><span>Nama langkah <b class="req">wajib</b></span><input id="stName" value="' + esc(st.nama) + '"></label><p class="muted small">Nama langkah muncul di header, prompt, dan riwayat.</p></div>',
      footer: '<button class="btn" data-action="modal-close">Batal</button><button class="btn primary" data-action="st-save" data-id="' + esc(id) + '">' + icon('save') + 'Simpan</button>',
      onMount: function (el) { var i = el.querySelector('#stName'); setTimeout(function () { i.focus(); }, 50); }
    });
  }
  function stepSaveName(id, el) {
    var p = activeProject(); var st = VP.getStep(p, id); if (!st) return;
    var nama = VP.trim(el.querySelector('#stName').value);
    if (!nama) { setFieldError(el.querySelector('#stName'), 'Nama langkah wajib diisi.'); return; }
    st.nama = nama; touch(p); persist(); closeTopModal(); render();
    toast('Nama langkah disimpan.');
  }
  function stepRemove(id) {
    var p = activeProject(); var st = VP.getStep(p, id); if (!st) return;
    if (p.steps.length <= 1) { toast('Project harus punya minimal satu langkah.', 'error', 6000); return; }
    confirmDialog({ title: 'Hapus langkah?', message: 'Hapus langkah “' + st.nama + '” beserta input dan hasil tempelannya?', detail: 'Riwayat prompt yang sudah dibuat tidak ikut terhapus.', confirmLabel: 'Hapus langkah', danger: true }).then(function (ok) {
      if (!ok) return;
      p.steps = p.steps.filter(function (s) { return s.id !== id; });
      delete ui.results[id];
      touch(p); persist(); render();
      toast('Langkah dihapus.');
    });
  }
  function stepMove(id, dir) {
    var p = activeProject();
    var i = -1;
    p.steps.forEach(function (s, idx) { if (s.id === id) i = idx; });
    var j = i + dir;
    if (i < 0 || j < 0 || j >= p.steps.length) return;
    var tmp = p.steps[i]; p.steps[i] = p.steps[j]; p.steps[j] = tmp;
    touch(p); persist(); render();
  }

  /* -------------------------------------------------------------- copy */
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.left = '0'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function copyToClipboard(text) {
    if (native && native.copyText) {
      return new Promise(function (resolve) {
        try { resolve(native.copyText(text) === true); } catch (e) { resolve(false); }
      });
    }
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return new Promise(function (resolve) { resolve(legacyCopy(text)); });
  }
  function selectPre(pre) {
    if (!pre || !window.getSelection) return;
    var sel = window.getSelection(), range = document.createRange();
    range.selectNodeContents(pre); sel.removeAllRanges(); sel.addRange(range);
  }
  function copyResult(r, kind) {
    if (!r) return;
    var text = kind === 'full' ? VP.copyFull(r) : VP.copyContent(r);
    copyToClipboard(text).then(function (ok) {
      if (ok) toast(kind === 'full' ? 'Salin prompt: metadata + fenced block disalin.' : 'Salin isi saja: isi prompt disalin (tanpa metadata dan fence).');
      else { toast('Gagal menyalin otomatis. Teks pada blok prompt sudah dipilih. Salin manual: tekan lama, lalu pilih Salin.', 'error', 7000); selectPre($('#promptPre') || $('#historyPre')); }
    });
  }

  /* ---------------------------------------------------------------- bank */
  function pageBank(p) {
    var counts = { products: data.library.products.length, characters: data.library.characters.length, templates: data.library.templates.length };
    var html = '<section class="card"><div class="card-head"><h2>Bank universal</h2><span class="pill">' + (counts.products + counts.characters + counts.templates) + ' entitas</span></div>';
    html += '<p class="muted">Character, produk, dan template dipakai bersama semua project. Entitas yang masih dipakai project lain tidak bisa dihapus.</p>';
    html += '</section>';
    if (ui.bankTab === 'characters') html += bankCharactersHtml(p);
    else if (ui.bankTab === 'templates') html += bankTemplatesHtml(p);
    else html += bankProductsHtml(p);
    return html;
  }
  function possibleDuplicatePill() { return ' <span class="pill warn">' + icon('info') + 'Kemungkinan duplikat</span>'; }

  /* ----------------------------------------------------------- character */
  function bankCharactersHtml(p) {
    var chars = data.library.characters;
    var sel = VP.getCharacter(data, ui.charId) || VP.getCharacters(data, p)[0] || chars[0] || null;
    ui.charId = sel ? sel.id : null;
    var html = '<section class="card"><div class="card-head"><h2>Character Bank</h2><div class="row-actions"><button class="btn" data-action="character-new">' + icon('plus') + 'Tambah character</button></div></div>';
    html += '<p class="muted">Prompt baru memakai character yang <b>lengkap</b> dan <b>terkunci</b>.</p>';
    if (!chars.length) html += '<div class="placeholder"><p>Belum ada character di bank. Tambah dengan tombol di atas.</p></div>';
    else html += '<ul class="cards">' + chars.map(function (c) {
      var cs = VP.characterStatus(c), used = VP.characterUsage(data, c.id).length, isSel = !!(sel && c.id === sel.id);
      return '<li class="item-card' + (isSel ? ' active' : '') + '"><div class="item-head"><div><b>' + esc(charName(c)) + '</b>' + (ui.charDrafts[c.id] ? ' <span class="pill warn">Belum disimpan</span>' : '') + (c.isSample ? ' <span class="pill demo">DATA CONTOH</span>' : '') + (c.possibleDuplicate ? possibleDuplicatePill() : '') +
        '<div class="muted small">' + chipRelasi(used) + '</div></div>' +
        '<span class="pill ' + (cs.locked && cs.complete ? 'ok' : 'warn') + '">' + (cs.locked ? icon('lock') + 'Terkunci' : icon('unlock') + 'Belum dikunci') + '</span></div>' +
        (cs.complete ? '' : '<ul class="missing-list small">' + cs.missing.map(function (m) { return '<li>' + esc(m) + ' belum diisi</li>'; }).join('') + '</ul>') +
        '<div class="row-actions">' + (isSel ? '' : '<button class="btn small" data-action="character-select" data-id="' + esc(c.id) + '">' + icon('eye') + 'Buka</button>') +
        '<button class="btn small icon-only danger ghost" data-action="character-delete" data-id="' + esc(c.id) + '" aria-label="Hapus character ' + esc(charName(c)) + '" title="Hapus character ' + esc(charName(c)) + '">' + icon('trash-2') + '</button></div></li>';
    }).join('') + '</ul>';
    html += '</section>';
    if (sel) html += characterEditorHtml(sel);
    return html;
  }
  function characterEditorHtml(c) {
    var cs = VP.characterStatus(c);
    // Opsi A (S-9): draf disimpan per ID character — tiap character punya
    // status edit & tombol kuncinya sendiri-sendiri.
    if (!ui.charDrafts[c.id] && !c.locked) ui.charDrafts[c.id] = JSON.parse(JSON.stringify(c.fields));
    var editing = !!ui.charDrafts[c.id];
    var html = '<section class="card" id="charEditor"><h2 tabindex="-1" id="charEditorHeading">Character: ' + esc(charName(c)) + '</h2>';
    html += '<div class="card-head"><h3>Character Bible</h3><span class="pill ' + (c.locked ? 'ok' : 'warn') + '">' + (c.locked ? icon('lock') + 'Terkunci' : icon('unlock') + (editing ? 'Terbuka, sedang diedit' : 'Belum dikunci')) + '</span></div>';
    if (editing) html += '<div class="status warn small"><b>Sedang diedit.</b> Prompt project memakai versi terakhir yang tersimpan; setelah disimpan, semua project otomatis mengikuti versi terbaru.</div>';
    if (!cs.complete) html += '<div class="status warn">Field yang belum diisi: ' + cs.missing.map(esc).join(', ') + '. Field yang tidak relevan dapat diisi secara eksplisit dengan “Tidak berlaku”.</div>';
    html += '<div class="char-form">';
    VP.CHAR_FIELDS.forEach(function (f, idx) {
      var v = editing ? (ui.charDrafts[c.id][f.key] || '') : (c.fields[f.key] || '');
      html += '<label class="field' + (VP.isBlank(v) ? ' missing' : '') + '" data-char-field="' + f.key + '"><span>' + (idx + 1) + '. ' + esc(f.label) + '</span>';
      if (editing) {
        html += '<textarea rows="2" data-char="' + f.key + '">' + esc(v) + '</textarea>';
        html += '<div class="chips"><button type="button" class="btn small" data-action="char-marker" data-key="' + f.key + '" data-marker="Tidak berlaku">Tidak berlaku</button><button type="button" class="btn small" data-action="char-marker" data-key="' + f.key + '" data-marker="Belum diketahui">Belum diketahui</button></div>';
        if (f.hint) html += '<small class="hint">' + esc(f.hint) + '</small>';
      } else {
        html += '<div class="ro">' + esc(v) + (VP.isMarker(v) ? ' <span class="tag">jangan ditebak</span>' : '') + '</div>';
      }
      html += '</label>';
    });
    html += '</div>';
    if (!editing) {
      html += '<div class="row-actions sticky"><span class="lock-label">' + icon('lock') + 'Terkunci: field tidak dapat diedit</span><button class="btn primary big" data-action="char-unlock">' + icon('lock-open') + 'Buka kunci</button></div>';
    } else {
      html += '<div class="row-actions sticky"><button class="btn primary big" data-action="char-save">' + icon('lock') + (c.locked ? 'Simpan dan kunci lagi' : 'Simpan dan kunci') + '</button><button class="btn big" data-action="char-cancel">Batal</button></div>';
      if (!c.locked) html += '<p class="muted small">Isi seluruh field (atau tulis “Tidak berlaku” untuk yang tidak relevan), lalu kunci. Character yang terkunci bisa dipilih project mana pun.</p>';
      else html += '<p class="muted small">Perubahan dicatat di log di bawah hanya jika ada field yang berubah. Prompt baru setelah ini (di semua project yang memakai character ini) akan memakai character yang baru; riwayat lama tidak berubah.</p>';
    }
    html += '</section>';
    html += '<section class="card"><h3>Log perubahan character</h3>';
    if (!c.log.length) html += '<p class="muted">Belum ada catatan. Catatan dibuat hanya saat perubahan disimpan.</p>';
    else html += '<ul class="log">' + c.log.slice().reverse().map(function (e) { return '<li><time>' + esc(fmtDate(e.at)) + '</time><span>' + esc(e.text) + '</span></li>'; }).join('') + '</ul>';
    html += '</section>';
    return html;
  }
  /* S-10: perubahan character yang belum disimpan tidak boleh hilang diam-diam. */
  function drafCharacterKotor() {
    return Object.keys(ui.charDrafts).some(function (id) {
      var d = ui.charDrafts[id], c = VP.getCharacter(data, id);
      if (!c) return true;
      return VP.CHAR_FIELDS.some(function (f) { return (d[f.key] || '') !== (c.fields[f.key] || ''); });
    });
  }
  function konfirmasiBuangDraf(lanjut) {
    if (!drafCharacterKotor()) { lanjut(); return; }
    confirmDialog({
      title: 'Buang perubahan character?',
      message: 'Perubahan pada character yang sedang diedit belum disimpan. Tinggalkan dan buang perubahan?',
      detail: 'Pilih “Tetap di sini” untuk kembali mengedit; “Buang perubahan” bila memang ingin meninggalkannya.',
      confirmLabel: 'Buang perubahan', cancelLabel: 'Tetap di sini', danger: true
    }).then(function (ok) {
      if (!ok) return;
      ui.charDrafts = {};
      lanjut();
    });
  }
  function selectedCharacter() { return VP.getCharacter(data, ui.charId) || VP.getCharacters(data, activeProject())[0] || data.library.characters[0] || null; }
  function openNewCharacter() {
    openModal({
      title: 'Tambah character',
      body: '<div class="form"><label class="field"><span>Nama persona atau talent <b class="req">wajib</b></span><input id="cnName" placeholder="mis. Talent utama (atau “Belum diketahui”)" autocomplete="off"><small class="hint">Jangan mengarang identitas. Bila belum tersedia, tulis “Belum diketahui”; field lain diisi pada langkah berikutnya.</small></label><p class="muted small">Character tersimpan di bank universal dan bisa dipakai di semua project.</p></div>',
      footer: '<button class="btn" data-action="modal-close">Batal</button><button class="btn primary" data-action="cn-create">' + icon('plus') + 'Buat character</button>',
      onMount: function (el) { var i = el.querySelector('#cnName'); setTimeout(function () { i.focus(); }, 50); }
    });
  }
  function createCharacterFromModal(el) {
    var name = VP.trim(el.querySelector('#cnName').value);
    if (!name) { setFieldError(el.querySelector('#cnName'), 'Nama wajib diisi. Bila belum tersedia, tulis “Belum diketahui”.'); return; }
    var c = VP.createCharacter({ fields: { name: name } });
    data.library.characters.push(c);
    ui.charId = c.id; ui.charDrafts[c.id] = JSON.parse(JSON.stringify(c.fields));
    ui.page = 'bank'; ui.bankTab = 'characters';
    persist(); closeTopModal(); render();
    focusEl($('#charEditorHeading'));
    toast('Character dibuat di bank (belum terkunci). Lengkapi field lalu tekan “Simpan dan kunci”.');
  }
  function characterSelect(id) {
    if (!VP.getCharacter(data, id)) return;
    // S-9 Opsi A: draf melekat per character — berpindah character aman,
    // perubahan yang belum disimpan tetap tersimpan sementara (ada penanda di kartu).
    ui.charId = id;
    render();
    focusEl($('#charEditorHeading'));
  }
  function charUnlock() {
    var c = selectedCharacter(); if (!c) return;
    var used = VP.characterUsage(data, c.id);
    confirmDialog({
      title: 'Buka kunci Character Bible?',
      message: 'Mengubah character ini akan mengubah semua prompt baru di ' + (used.length ? used.length + ' project yang memakainya' : 'project yang memakainya') + '. Lanjutkan?',
      confirmLabel: 'Ya, buka kunci', cancelLabel: 'Batal'
    }).then(function (ok) {
      if (!ok) return;
      ui.charDrafts[c.id] = JSON.parse(JSON.stringify(c.fields));
      render();
      toast('Character dibuka. Simpan dan kunci lagi setelah selesai.');
    });
  }
  function charSave() {
    var c = selectedCharacter(); if (!c) return;
    var res = VP.saveCharacter(c, ui.charDrafts[c.id] || JSON.parse(JSON.stringify(c.fields)));
    if (!res.ok) {
      toast('Character belum lengkap: ' + res.missing.join(', ') + '. Isi field atau tulis “Tidak berlaku”.', 'error', 8000);
      var first = $('.char-form .field.missing [data-char]'); if (first) focusEl(first); // error juga ditandai di bawah tiap field (class .missing)
      return;
    }
    delete ui.charDrafts[c.id];
    var p = activeProject();
    var autoSelected = false;
    if (charBaruUntukProject) {
      if (p.characterIds.indexOf(c.id) === -1) { p.characterIds.push(c.id); p.characterId = p.characterIds[0] || null; }
      touch(p); autoSelected = true;
      charBaruUntukProject = false;
    } else if (!p.characterIds.length) { p.characterIds = [c.id]; p.characterId = c.id; touch(p); autoSelected = true; }
    persist(); render();
    if (autoSelected) toast('Character tersimpan dan dikunci, lalu langsung dipakai di project “' + p.name + '”.');
    else if (res.logAdded) toast(res.changed.length ? 'Character tersimpan, dicatat di log, dan dikunci lagi.' : 'Character dikunci dan dicatat di log.');
    else toast('Tidak ada perubahan field. Character tetap terkunci (tanpa catatan baru).');
  }
  function charCancel() {
    var c = selectedCharacter(); if (c) delete ui.charDrafts[c.id];
    render();
    toast('Perubahan character dibatalkan.');
  }
  function characterDelete(id) {
    var c = VP.getCharacter(data, id); if (!c) return;
    var used = VP.characterUsage(data, id);
    if (used.length) { blockedDialog('Character tidak bisa dihapus', 'Dipakai oleh project: ' + used.map(function (p) { return p.name; }).join(', ') + '. Pilih character lain di project tersebut terlebih dahulu.'); return; }
    confirmDialog({ title: 'Hapus character?', message: 'Hapus character “' + charName(c) + '” dari Character Bank?', detail: 'Riwayat prompt lama tidak berubah (snapshot). Tidak ada project yang memakai character ini.', confirmLabel: 'Hapus character', danger: true }).then(function (ok) {
      if (!ok) return;
      VP.removeCharacter(data, id);
      if (ui.charId === id) ui.charId = data.library.characters[0] ? data.library.characters[0].id : null;
      ui.charDrafts = {};
      persist(); render();
      toast('Character dihapus dari bank.');
    });
  }

  /* ------------------------------------------------------------- products */
  function bankProductsHtml(p) {
    var template = p.steps && p.steps.length ? VP.getStepTemplate(data, p.steps[0]) : null;
    var html = '<section class="card"><div class="card-head"><h2>Product Bank</h2><div class="row-actions"><button class="btn primary" data-action="product-new">' + icon('plus') + 'Tambah produk</button><button class="btn" data-action="product-csv">' + icon('file-up') + 'Impor CSV</button></div></div>';
    html += '<p class="muted">Status <b>BAHAN</b> dihitung dari template langkah pertama project ini (kebutuhan bisa beda tiap langkah); field kosong berarti belum lengkap. Isi “Belum diketahui” bila data tidak tersedia.</p>';
    if (!data.library.products.length) html += '<div class="placeholder"><p>Belum ada produk di Product Bank. Tambah satu per satu atau impor CSV dengan tombol di atas.</p></div>';
    else html += '<ul class="cards">' + data.library.products.map(function (pr) {
      var st = VP.productStatus(pr, template), active = pr.id === p.activeProductId, used = VP.productUsage(data, pr.id).length;
      return '<li class="item-card' + (active ? ' active' : '') + '"><div class="item-head"><div><b>' + esc(pr.name) + '</b>' + (pr.isSample ? ' <span class="pill demo">DATA CONTOH</span>' : '') + (pr.possibleDuplicate ? possibleDuplicatePill() : '') + '<div class="muted small">' + esc(pr.category || 'Kategori belum diisi') + '</div><div class="muted small">' + chipRelasi(used) + '</div></div>' +
        '<span class="pill ' + (st.complete ? 'ok' : 'warn') + '">BAHAN ' + (st.complete ? 'lengkap' : 'belum lengkap') + '</span></div>' +
        (st.complete ? '' : '<ul class="missing-list small">' + st.missing.map(function (m) { return '<li>' + esc(m.label) + ': ' + esc(m.reason) + '</li>'; }).join('') + '</ul>') +
        '<div class="muted small">Foto referensi: ' + (pr.referencePhoto ? icon('camera') + ' ' + esc(pr.referencePhoto.name) : 'tidak ada') + ', link: ' + ((pr.link && !VP.isMarker(pr.link)) ? 'tersedia' : 'belum ada') + '</div>' +
        '<div class="row-actions">' +
        '<button class="btn small icon-only" data-action="product-edit" data-id="' + esc(pr.id) + '" aria-label="Ubah produk ' + esc(pr.name) + '" title="Ubah produk ' + esc(pr.name) + '">' + icon('pencil') + '</button><button class="btn small icon-only danger ghost" data-action="product-delete" data-id="' + esc(pr.id) + '" aria-label="Hapus produk ' + esc(pr.name) + '" title="Hapus produk ' + esc(pr.name) + '">' + icon('trash-2') + '</button></div></li>';
    }).join('') + '</ul>';
    html += '</section>';
    html += '<section class="card"><h3>Catatan foto referensi</h3><p class="muted small">Foto disimpan di dalam data aplikasi dan ikut dalam backup. Saat memakai prompt di layanan AI, unggah ulang fotonya secara manual.</p></section>';
    return html;
  }
  function productFormHtml(draft) {
    return '<p class="muted small">Produk tersimpan di <b>bank universal</b> dan bisa dipakai di semua project.</p><div class="form">' + VP.PRODUCT_FIELDS.map(function (f) {
      var s = '<label class="field"><span>' + esc(f.label) + (f.soft ? '' : ' <b class="req">wajib</b>') + '</span><textarea rows="2" data-pf="' + f.key + '">' + esc(draft[f.key]) + '</textarea>';
      if (f.soft) s += '<div class="chips"><button type="button" class="btn small" data-action="pf-marker" data-key="' + f.key + '" data-marker="Belum diketahui">Belum diketahui</button><button type="button" class="btn small" data-action="pf-marker" data-key="' + f.key + '" data-marker="Tidak berlaku">Tidak berlaku</button></div>';
      if (f.hint) s += '<small class="hint">' + esc(f.hint) + '</small>';
      return s + '</label>';
    }).join('') +
      '<div class="field"><label class="field-label" for="productPhoto">Foto referensi produk (opsional)</label><div class="photo-row">' +
      (draft.referencePhoto ? '<img class="photo-preview" id="photoPreview" src="' + esc(draft.referencePhoto.dataUrl) + '" alt="Foto referensi">' : '<img class="photo-preview hidden" id="photoPreview" alt="">') +
      '<div class="photo-controls"><input type="file" id="productPhoto" accept="image/*"><div class="chips"><button type="button" class="btn small icon-only danger ghost" data-action="pf-photo-remove" aria-label="Hapus foto" title="Hapus foto">' + icon('trash-2') + '</button></div>' +
      '<small class="hint">Foto dikompresi (maks. 640 px) dan disimpan lokal di data aplikasi. Saat memakai prompt di layanan AI tujuan, unggah foto secara manual ke layanan tersebut.</small></div></div></div>' +
      '<div id="bahanLive"></div></div>';
  }
  function readProductForm(el) {
    var attrs = {};
    VP.PRODUCT_FIELDS.forEach(function (f) { var t = el.querySelector('[data-pf="' + f.key + '"]'); attrs[f.key] = t ? t.value : ''; });
    return attrs;
  }
  function updateBahanLive(el) {
    var box = el.querySelector('#bahanLive'); if (!box) return;
    var apB = activeProject();
    var tpl = apB && apB.steps && apB.steps.length ? VP.getStepTemplate(data, apB.steps[0]) : null;
    var prod = VP.createProduct(readProductForm(el));
    var missing = VP.productMissingFields(prod, tpl);
    box.innerHTML = missing.length
      ? '<div class="status warn small"><b>BAHAN belum lengkap</b> untuk template langkah project ini' + (tpl ? ' “' + esc(tpl.name) + '”' : '') + ':<ul class="missing-list">' + missing.map(function (m) { return '<li>' + esc(m.label) + ': ' + esc(m.reason) + '</li>'; }).join('') + '</ul></div>'
      : '<div class="status ok small"><b>BAHAN lengkap</b> untuk template langkah project ini.</div>';
  }
  function openProductEditor(productId) {
    var product = productId ? VP.getProduct(data, productId) : null;
    var draft = product ? JSON.parse(JSON.stringify(product)) : VP.createProduct();
    var isNew = !product;
    openModal({
      title: isNew ? 'Tambah produk' : 'Ubah produk',
      size: 'lg',
      body: productFormHtml(draft),
      footer: '<button class="btn" data-action="modal-close">Batal</button><button class="btn primary" data-action="pf-save">' + icon('check') + (isNew ? 'Simpan produk' : 'Simpan perubahan') + '</button>',
      onMount: function (el) {
        el.__draft = draft;
        var file = el.querySelector('#productPhoto');
        file.addEventListener('change', function () { handlePhoto(file, draft, el); });
        el.addEventListener('input', function () { updateBahanLive(el); });
        updateBahanLive(el);
      }
    });
  }
  function handlePhoto(input, draft, el) {
    var f = input.files && input.files[0];
    if (!f) return;
    if (!/^image\//.test(f.type)) { toast('File yang dipilih bukan gambar.', 'error'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        try {
          var max = 640, w = img.width, h = img.height, scale = Math.min(1, max / Math.max(w, h, 1));
          var c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          var dataUrl = c.toDataURL('image/jpeg', 0.82);
          if (dataUrl.length > 3 * 1024 * 1024) { toast('Foto terlalu besar setelah kompresi. Pilih foto lain.', 'error'); return; }
          draft.referencePhoto = { name: f.name.slice(0, 200), dataUrl: dataUrl };
          var pv = el.querySelector('#photoPreview'); pv.src = dataUrl; pv.classList.remove('hidden');
          toast('Foto referensi siap disimpan bersama produk.');
        } catch (e) { toast('Gagal memproses foto: ' + e.message, 'error'); }
      };
      img.onerror = function () { toast('Gambar tidak bisa dibaca.', 'error'); };
      img.src = String(reader.result);
    };
    reader.onerror = function () { toast('Gagal membaca file.', 'error'); };
    reader.readAsDataURL(f);
  }
  function productSave(el) {
    var p = activeProject();
    var attrs = readProductForm(el);
    attrs.referencePhoto = el.__draft.referencePhoto;
    // error di bawah input (DESIGN.md), bukan toast
    if (!VP.trim(attrs.name)) { setFieldError(el.querySelector('[data-pf="name"]'), 'Nama produk wajib diisi.'); return; }
    if (VP.trim(attrs.link) && !VP.isMarker(attrs.link) && !VP.isValidLink(attrs.link)) { setFieldError(el.querySelector('[data-pf="link"]'), 'Link tidak valid: awali dengan http:// atau https:// (hanya format yang diperiksa, halaman tidak dibuka).'); return; }
    var existing = el.__draft.id ? VP.getProduct(data, el.__draft.id) : null;
    if (existing) {
      VP.PRODUCT_FIELDS.forEach(function (f) { existing[f.key] = VP.sanitizeText(attrs[f.key]); });
      existing.referencePhoto = attrs.referencePhoto;
      existing.updatedAt = VP.nowIso();
      toast('Produk diperbarui (berlaku untuk semua project yang memakainya).');
    } else {
      var prod = VP.createProduct(attrs);
      data.library.products.push(prod);
      if (!p.activeProductId) { p.activeProductId = prod.id; touch(p); toast('Produk ditambahkan ke Product Bank dan dipilih untuk project “' + p.name + '” (sebelumnya belum memilih produk).'); }
      else toast('Produk ditambahkan ke Product Bank.');
    }
    persist(); closeTopModal(); render();
  }
  function productDelete(id) {
    var prod = VP.getProduct(data, id); if (!prod) return;
    var used = VP.productUsage(data, id);
    if (used.length) { blockedDialog('Produk tidak bisa dihapus', 'Dipakai oleh project: ' + used.map(function (p) { return p.name; }).join(', ') + '. Pilih produk lain di project tersebut terlebih dahulu.'); return; }
    confirmDialog({ title: 'Hapus produk?', message: 'Hapus produk “' + prod.name + '” dari Product Bank?', detail: 'Riwayat prompt lama tidak berubah (snapshot). Tidak ada project yang memakai produk ini.', confirmLabel: 'Hapus produk', danger: true }).then(function (ok) {
      if (!ok) return;
      VP.removeProduct(data, id);
      persist(); render();
      toast('Produk dihapus dari bank.');
    });
  }

  /* ------------------------------------------------------------------ CSV */
  function openCsvImport() {
    openModal({
      title: 'Impor produk dari CSV',
      size: 'lg',
      body: '<p class="muted small">Kolom: <code>nama, link, kategori, masalah, pengalaman, kekurangan, alternatif, visual, konsistensi</code> (nama kolom Inggris juga diterima). Data dengan koma dan tanda kutip didukung (CSV standar; pemisah <code>,</code> <code>;</code> tab atau <code>|</code> terdeteksi otomatis). Baris tidak valid dilewati dan dilaporkan; produk lama tidak dihapus. Produk masuk ke <b>bank universal</b>.</p>' +
        '<div class="row-actions"><label class="btn small file-btn">' + icon('file-up') + 'Pilih file CSV<input type="file" id="csvFile" class="sr-file" accept=".csv,text/csv,text/plain" title="Pilih file CSV"></label><button class="btn small" data-action="csv-example">' + icon('download') + 'Unduh contoh CSV</button></div>' +
        '<label class="field"><span>Atau tempel isi CSV</span><textarea id="csvText" rows="6" placeholder="nama,link,kategori,masalah,pengalaman,kekurangan,alternatif,visual,konsistensi"></textarea></label>' +
        '<div class="row-actions"><button class="btn" data-action="csv-preview">' + icon('eye') + 'Pratinjau</button></div><div id="csvPreview"></div>',
      footer: '<button class="btn" data-action="modal-close">Tutup</button><button class="btn primary" data-action="csv-save" id="csvSave" disabled>' + icon('save') + 'Simpan produk valid</button>',
      onMount: function (el) {
        var file = el.querySelector('#csvFile');
        file.addEventListener('change', function () {
          var f = file.files && file.files[0]; if (!f) return;
          readFileAsText(f).then(function (txt) { el.querySelector('#csvText').value = txt; csvPreview(el); }, function (e) { toast('Gagal membaca file: ' + e, 'error'); });
        });
      }
    });
  }
  function csvPreview(el) {
    var text = el.querySelector('#csvText').value;
    if (!VP.trim(text)) { setFieldError(el.querySelector('#csvText'), 'Tempel isi CSV atau pilih file terlebih dahulu.'); return; }
    var res = VP.csvToProducts(text);
    el.__csv = res;
    var html = '';
    if (res.errors.length) html += '<div class="status bad"><b>CSV tidak bisa dibaca:</b><ul class="missing-list">' + res.errors.map(function (e) { return '<li>Baris ' + e.line + ': ' + esc(e.message) + '</li>'; }).join('') + '</ul></div>';
    if (res.header.length) {
      html += '<p class="small">Pemisah terdeteksi: <code>' + (res.delimiter === '\t' ? 'tab' : esc(res.delimiter)) + '</code>, kolom dikenali: ' + Object.keys(res.colMap).map(esc).join(', ') + (res.unknownColumns.length ? ', kolom diabaikan: ' + res.unknownColumns.map(esc).join(', ') : '') + '</p>';
      html += '<p class="small"><b>' + res.validCount + ' baris valid</b>, ' + res.invalidCount + ' baris bermasalah (tidak akan disimpan).</p>';
      html += '<div class="table-wrap"><table class="tbl"><thead><tr><th>Baris</th><th>Nama</th><th>Kategori</th><th>Status</th></tr></thead><tbody>' + res.rows.map(function (r) {
        return '<tr class="' + (r.errors.length ? 'bad' : 'ok') + '"><td>' + r.line + '</td><td>' + esc(r.product.name || '(kosong)') + '</td><td>' + esc(r.product.category) + '</td><td>' + (r.errors.length ? r.errors.map(esc).join('; ') : icon('check') + ' valid') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    }
    el.querySelector('#csvPreview').innerHTML = html;
    el.querySelector('#csvSave').disabled = !(res.validCount > 0);
  }
  function csvSave(el) {
    var res = el.__csv;
    if (!res || !res.validCount) { toast('Tidak ada baris valid untuk disimpan.', 'error'); return; }
    var p = activeProject();
    res.rows.filter(function (r) { return !r.errors.length; }).forEach(function (r) { data.library.products.push(r.product); });
    if (!p.activeProductId && data.library.products.length) { p.activeProductId = data.library.products[0].id; touch(p); }
    persist(); closeTopModal(); render();
    toast(res.validCount + ' produk ditambahkan ke Product Bank; produk lama tidak dihapus.' + (res.invalidCount ? ' ' + res.invalidCount + ' baris tidak valid dilewati.' : ''));
  }

  /* ------------------------------------------------------------ templates */
  function bankTemplatesHtml(p) {
    var softLabel = function (k) { var f = VP.PRODUCT_FIELDS.filter(function (x) { return x.key === k; })[0]; return f ? f.label : k; };
    var html = '<section class="card"><div class="card-head"><h2>Prompt Bank</h2><div class="row-actions"><button class="btn primary" data-action="template-new">' + icon('plus') + 'Tambah template</button><button class="btn" data-action="template-restore">' + icon('undo-2') + 'Pulihkan bawaan</button></div></div>';
    html += '<p class="muted">Template adalah instruksi untuk AI lain. Character Bible dan BAHAN produk selalu disisipkan otomatis dan tidak bisa dihapus.</p>';
    if (!data.library.templates.length) html += '<div class="placeholder"><p>Belum ada template di Prompt Bank. Tambah template atau pulihkan template bawaan dengan tombol di atas.</p></div>';
    html += '<ul class="cards">' + data.library.templates.map(function (t) {
      var used = VP.templateUsage(data, t.id).length;
      return '<li class="item-card"><div class="item-head"><div><b>' + esc(t.name) + '</b>' + (t.builtIn ? ' <span class="pill">Bawaan</span>' : '') + (t.possibleDuplicate ? possibleDuplicatePill() : '') + '<div class="muted small">' + chipRelasi(used) + '</div></div></div>' +
        '<div class="kv small"><div><span>Input tambahan:</span> ' + (t.extraInputs.length ? t.extraInputs.map(function (i) { return esc(i.label) + (i.required ? ' (wajib)' : ''); }).join(', ') : 'tidak ada') + '</div>' +
        '<div><span>BAHAN opsional yang dibutuhkan:</span> ' + (t.requiredSoft.length ? t.requiredSoft.map(function (k) { return esc(softLabel(k)); }).join(', ') : 'tidak ada') + '</div></div>' +
        '<div class="row-actions">' +
        '<button class="btn small icon-only" data-action="template-edit" data-id="' + esc(t.id) + '" aria-label="Ubah template ' + esc(t.name) + '" title="Ubah template ' + esc(t.name) + '">' + icon('pencil') + '</button><button class="btn small icon-only" data-action="template-duplicate" data-id="' + esc(t.id) + '" aria-label="Duplikat template ' + esc(t.name) + '" title="Duplikat template ' + esc(t.name) + '">' + icon('copy') + '</button><button class="btn small icon-only danger ghost" data-action="template-delete" data-id="' + esc(t.id) + '" aria-label="Hapus template ' + esc(t.name) + '" title="Hapus template ' + esc(t.name) + '">' + icon('trash-2') + '</button></div></li>';
    }).join('') + '</ul></section>';
    html += '<section class="card"><h3>Variabel yang didukung</h3><p class="muted small">Tulis di instruksi template. Nilai kosong ditampilkan “(belum diisi)”; variabel yang tidak dikenal dibiarkan apa adanya.</p><ul class="vars">' +
      '<li><code>{{input.&lt;id&gt;}}</code>: nilai input tambahan (id = label yang disederhanakan)</li>' +
      '<li><code>{{produk.nama}}</code>, <code>{{produk.kategori}}</code>, <code>{{produk.visual}}</code>, <code>{{produk.konsistensi}}</code>, …: field BAHAN produk aktif</li>' +
      '<li><code>{{character.name}}</code>, <code>{{character.appearance}}</code>, …: field Character Bible terkunci</li>' +
      '<li><code>{{project.nama}}</code>, <code>{{project.kode}}</code>: nama & kode project</li></ul></section>';
    return html;
  }
  function templateVariablesHtml(d) {
    var vars = d.extraInputs.map(function (i) { return '{{input.' + i.id + '}}'; });
    vars = vars.concat(['{{produk.nama}}', '{{produk.kategori}}', '{{produk.visual}}', '{{produk.konsistensi}}', '{{character.name}}', '{{character.appearance}}', '{{project.nama}}', '{{project.kode}}']);
    return vars.map(function (v) { return '<button type="button" class="btn small mono" data-action="tpl-var" data-var="' + esc(v) + '">' + esc(v) + '</button>'; }).join(''); // nilai teknis: radius control, bukan pil
  }
  function renderTplInputs(el) {
    var d = el.__tplDraft;
    var box = el.querySelector('#tplInputs'); if (!box) return;
    box.innerHTML = d.extraInputs.length ? d.extraInputs.map(function (i, idx) {
      return '<div class="input-row" data-idx="' + idx + '"><input class="ti-label" data-ti="label" aria-label="Label input tambahan ' + (idx + 1) + '" placeholder="Label input, mis. Storyboard" value="' + esc(i.label) + '"><input data-ti="placeholder" aria-label="Placeholder input tambahan ' + (idx + 1) + '" placeholder="Placeholder (opsional)" value="' + esc(i.placeholder) + '"><label class="check"><input type="checkbox" data-ti="required" aria-label="Input tambahan ' + (idx + 1) + ' wajib diisi"' + (i.required ? ' checked' : '') + '> wajib</label><button type="button" class="icon-btn" data-action="tpl-input-remove" data-idx="' + idx + '" aria-label="Hapus input">' + icon('trash') + '</button></div>';
    }).join('') : '<p class="muted small">Belum ada input tambahan.</p>';
    var vars = el.querySelector('#tplVars'); if (vars) vars.innerHTML = templateVariablesHtml(d);
  }
  function syncTplInputs(el) {
    var d = el.__tplDraft;
    var rows = $all('.input-row', el);
    d.extraInputs = rows.map(function (row) {
      var label = row.querySelector('[data-ti="label"]').value;
      return { id: VP.slug(label), label: label, placeholder: row.querySelector('[data-ti="placeholder"]').value, required: row.querySelector('[data-ti="required"]').checked };
    });
  }
  function openTemplateEditor(templateId) {
    var t = templateId ? VP.getTemplate(data, templateId) : null;
    var draft = t ? JSON.parse(JSON.stringify(t)) : VP.createTemplate({ name: 'Template baru', description: '', instructions: 'Buat … berdasarkan data pengguna di bawah.\n- Muat: …\n- Jangan menambah fakta yang tidak ada di BAHAN.\n- Jika informasi kurang, tanyakan atau tandai sebagai belum tersedia.', extraInputs: [] });
    var body = '<p class="muted small">Template tersimpan di <b>bank universal</b> dan bisa dipakai di semua project.</p><div class="form">' +
      '<label class="field"><span>Nama template <b class="req">wajib</b></span><input id="tplName" value="' + esc(draft.name) + '"></label>' +
      '<label class="field"><span>Deskripsi singkat</span><input id="tplDesc" value="' + esc(draft.description) + '"></label>' +
      '<label class="field"><span>Instruksi untuk AI</span><textarea id="tplInstr" rows="10">' + esc(draft.instructions) + '</textarea><small class="hint">Character Bible dan BAHAN produk disisipkan otomatis sebagai bagian wajib dan tidak bisa dihapus dari instruksi.</small></label>' +
      '<div class="field"><span>Variabel yang didukung (klik untuk menyisipkan ke instruksi)</span><div class="chips" id="tplVars">' + templateVariablesHtml(draft) + '</div></div>' +
      '<fieldset class="field"><legend>BAHAN opsional yang dibutuhkan template ini</legend>' + VP.PRODUCT_FIELDS.filter(function (f) { return f.soft; }).map(function (f) {
        return '<label class="check"><input type="checkbox" data-tpl-soft="' + f.key + '"' + (draft.requiredSoft.indexOf(f.key) !== -1 ? ' checked' : '') + '> ' + esc(f.label) + '</label>';
      }).join('') + '<small class="hint">Nama, kategori, detail visual, dan detail konsisten selalu wajib. Field opsional yang dicentang harus diisi (atau ditandai “Belum diketahui”/“Tidak berlaku”) sebelum prompt bisa dibuat.</small></fieldset>' +
      '<div class="field"><span>Input tambahan (storyboard, adegan, dll.)</span><div id="tplInputs"></div><button type="button" class="btn small" data-action="tpl-input-add">' + icon('plus') + 'Tambah input</button></div></div>';
    openModal({
      title: t ? 'Ubah template' : 'Template baru',
      size: 'lg',
      body: body,
      footer: '<button class="btn" data-action="modal-close">Batal</button><button class="btn primary" data-action="tpl-save">' + icon('check') + (t ? 'Simpan perubahan' : 'Tambah template') + '</button>',
      onMount: function (el) {
        el.__tplDraft = draft;
        el.__tplNew = !t;
        renderTplInputs(el);
        el.addEventListener('input', function (e) { if (e.target.matches('[data-ti="label"]')) { syncTplInputs(el); var vars = el.querySelector('#tplVars'); if (vars) vars.innerHTML = templateVariablesHtml(el.__tplDraft); } });
      }
    });
  }
  function templateSave(el) {
    var p = activeProject();
    syncTplInputs(el);
    var d = el.__tplDraft;
    d.name = VP.trim(el.querySelector('#tplName').value);
    d.description = el.querySelector('#tplDesc').value;
    d.instructions = el.querySelector('#tplInstr').value;
    d.requiredSoft = $all('[data-tpl-soft]:checked', el).map(function (c) { return c.getAttribute('data-tpl-soft'); });
    if (!d.name) { setFieldError(el.querySelector('#tplName'), 'Nama template wajib diisi.'); return; }
    // id input unik
    var seen = {};
    d.extraInputs.forEach(function (i) { var base = VP.slug(i.label), id = base, n = 2; while (seen[id]) { id = base + '_' + (n++); } seen[id] = true; i.id = id; });
    d.extraInputs = d.extraInputs.filter(function (i) { return VP.trim(i.label); });
    var existing = (!el.__tplNew) ? VP.getTemplate(data, d.id) : null;
    if (existing) {
      Object.keys(d).forEach(function (k) { existing[k] = d[k]; });
      existing.updatedAt = VP.nowIso();
      toast('Template diperbarui (berlaku untuk semua project yang memakainya). Bagian wajib tetap disisipkan otomatis.');
    } else {
      d.id = VP.uid('tpl'); d.builtIn = false; d.createdAt = VP.nowIso(); d.updatedAt = d.createdAt;
      var t = VP.createTemplate(d);
      data.library.templates.push(t);
      if (!p.activeTemplateId) { p.activeTemplateId = t.id; touch(p); }
      toast('Template ditambahkan ke Prompt Bank.');
    }
    persist(); closeTopModal(); render();
  }
  function templateDuplicate(id) {
    var t = VP.getTemplate(data, id); if (!t) return;
    var copy = JSON.parse(JSON.stringify(t));
    copy.id = VP.uid('tpl'); copy.name = t.name + ' (salinan)'; copy.builtIn = false; copy.key = ''; copy.createdAt = VP.nowIso(); copy.updatedAt = copy.createdAt;
    data.library.templates.push(copy);
    persist(); render();
    toast('Template diduplikat.');
  }
  function templateDelete(id) {
    var t = VP.getTemplate(data, id); if (!t) return;
    var used = VP.templateUsage(data, id);
    if (used.length) { blockedDialog('Template tidak bisa dihapus', 'Dipakai oleh project: ' + used.map(function (p) { return p.name; }).join(', ') + '. Pilih template lain di project tersebut terlebih dahulu.'); return; }
    if (data.library.templates.length <= 1) { toast('Minimal harus ada satu template di bank. Tambahkan template lain dulu.', 'error'); return; }
    confirmDialog({ title: 'Hapus template?', message: 'Hapus template “' + t.name + '” dari Prompt Bank?', detail: 'Riwayat prompt lama tidak berubah (snapshot). Tidak ada project yang memakai template ini.', confirmLabel: 'Hapus template', danger: true }).then(function (ok) {
      if (!ok) return;
      VP.removeTemplate(data, id);
      persist(); render();
      toast('Template dihapus dari bank.');
    });
  }
  function templateRestore() {
    var added = VP.restoreBuiltInTemplates(data);
    if (!added) { toast('Semua template bawaan sudah ada di bank.'); return; }
    persist(); render();
    toast(added + ' template bawaan dipulihkan ke bank.');
  }

  /* ------------------------------------------------------------- history */
  function pageHistory(p) {
    var html = '<section class="card"><h2>Riwayat prompt</h2><p class="muted">Setiap prompt yang berhasil dibuat otomatis tersimpan di project ini sebagai <b>snapshot</b>: tanggal & waktu, nama produk, nama template, nama langkah, isi prompt lengkap, dan penanda DATA CONTOH bila memakai data demonstrasi. Riwayat lama tidak berubah ketika character, produk, atau template di bank diedit.</p>';
    if (!p.history.length) html += '<div class="placeholder"><p>Belum ada riwayat prompt di project ini.</p><button class="btn" data-nav="generator">Buat prompt</button></div>'; // empty state: satu kalimat + satu tombol
    else html += '<ul class="cards">' + p.history.map(function (h) {
      return '<li class="item-card"><div class="item-head"><div><b>' + esc(h.productName) + '</b> <span class="muted">' + esc(h.templateName) + '</span>' + (h.stepName ? ' <span class="pill">' + esc(h.stepName) + '</span>' : '') + '<div class="muted small">' + esc(fmtDate(h.at)) + ', ' + esc(h.projectCode) + '</div></div>' + (h.isDemo ? '<span class="pill demo">DATA CONTOH</span>' : '') + '</div>' +
        '<div class="row-actions"><button class="btn small icon-only" data-action="history-open" data-id="' + esc(h.id) + '" aria-label="Buka detail riwayat" title="Buka detail riwayat">' + icon('eye') + '</button><button class="btn small icon-only" data-action="history-copy" data-id="' + esc(h.id) + '" aria-label="Salin isi riwayat" title="Salin isi riwayat">' + icon('copy') + '</button><button class="btn small icon-only danger ghost" data-action="history-delete" data-id="' + esc(h.id) + '" aria-label="Hapus riwayat" title="Hapus riwayat">' + icon('trash-2') + '</button></div></li>';
    }).join('') + '</ul>';
    html += '</section>';
    return html;
  }
  function findHistory(p, id) { for (var i = 0; i < p.history.length; i++) if (p.history[i].id === id) return p.history[i]; return null; }
  function historyOpen(id) {
    var p = activeProject();
    var h = findHistory(p, id); if (!h) return;
    var r = VP.resultFromHistory(h);
    openModal({
      title: 'Riwayat prompt',
      size: 'lg',
      body: '<div class="meta-row"><span class="pill">Project: ' + esc(r.meta.projectCode) + '</span>' + (r.meta.stepName ? '<span class="pill">Langkah: ' + esc(r.meta.stepName) + '</span>' : '') + '<span class="pill">Produk: ' + esc(r.meta.productName) + '</span><span class="pill">Template: ' + esc(r.meta.templateName) + '</span><span class="pill">' + esc(fmtDate(h.at)) + '</span>' + (h.isDemo ? '<span class="pill demo">DATA CONTOH</span>' : '') + '</div>' +
        '<pre class="prompt" id="historyPre">' + esc(r.content) + '</pre>',
      footer: '<button class="btn" data-action="modal-close">Tutup</button><button class="btn" data-action="history-copy-open">' + icon('copy') + 'Salin isi saja</button><button class="btn primary" data-action="history-copy-full">' + icon('clipboard-copy') + 'Salin prompt</button>',
      onMount: function (el) { el.__result = r; }
    });
  }
  function historyDelete(id) {
    var p = activeProject();
    var h = findHistory(p, id); if (!h) return;
    confirmDialog({ title: 'Hapus riwayat?', message: 'Hapus entri riwayat (“' + h.productName + '”, ' + h.templateName + ')?', confirmLabel: 'Hapus', danger: true }).then(function (ok) {
      if (!ok) return;
      p.history = p.history.filter(function (x) { return x.id !== id; });
      touch(p); persist(); render();
      toast('Entri riwayat dihapus.');
    });
  }

  /* -------------------------------------------------------------- backup */
  function pageBackup(p) {
    var lib = data.library;
    var html = '<section class="card"><h2>Backup & pemulihan</h2><p class="muted">Backup JSON berisi semua project, bank, dan foto referensi.</p>';
    html += '<div class="backup-grid">';
    html += '<div class="box"><h3>Semua project (' + data.projects.length + ') + bank</h3><p class="muted small">Bank: ' + lib.products.length + ' produk, ' + lib.characters.length + ' character, ' + lib.templates.length + ' template</p><div class="row-actions"><button class="btn primary" data-action="backup-export" data-kind="all">' + icon('download') + 'Ekspor semua project</button><button class="btn" data-action="backup-import" data-kind="all">' + icon('upload') + 'Impor semua project…</button><button class="btn" data-action="backup-import" data-kind="project">' + icon('upload') + 'Impor ke project…</button></div></div>';
    html += '</div>';
    html += '<p class="muted small">Ekspor satu project ada di tombol <b>Pengaturan project</b> (kanan atas layar project).</p></section>';
    html += '<section class="card"><h3>Penyimpanan</h3><ul class="kv">' +
      '<li><span>Lokasi data</span> ' + (native ? 'file lokal di storage pribadi aplikasi (tidak dibagikan ke aplikasi lain)' : 'localStorage browser (pratinjau web)') + '</li>' +
      '<li><span>Skema data</span> v' + VP.FORMAT_VERSION + ' (bank universal)</li>' +
      '<li><span>Status simpan</span> <span id="saveStatusInline">' + esc(lastSaveText()) + '</span></li>' +
      '<li><span>Sinkronisasi cloud</span> Belum ada. Backup manual secara berkala.</li>' +
      '<li><span>Koneksi</span> <span id="onlineStatus">' + esc(onlineText()) + ' – fungsi utama berjalan offline; internet hanya untuk pembaruan dan Asisten AI bila Anda mengaktifkannya</span></li>' +
      '</ul><div class="row-actions"><button class="btn" data-action="backup-sample">' + icon('package-plus') + 'Tambah data contoh (Celana Jogger)</button></div></section>';
    var aiSt = aiSettings();
    html += '<section class="card"><h3>Asisten AI (opsional)</h3><p class="muted small">Dipakai tombol <b>Susun dengan AI</b> di layar Generator. Kunci API disimpan di perangkat ini saja dan tidak ikut file backup. Tanpa kunci, semua fitur tetap berjalan offline.</p>' +
      '<div class="form"><label class="field"><span>Penyedia</span>' + cselectHtml('id="aiProvider"', [{ value: 'gemini', label: 'Google Gemini' }, { value: 'openai', label: 'OpenAI (GPT)' }], aiSt.provider || 'gemini', 'Pilih penyedia', false) + '</label>' +
      '<label class="field"><span>Nama model</span><input id="aiModel" value="' + esc(aiSt.model || '') + '" placeholder="kosongkan untuk model bawaan"></label>' +
      '<label class="field"><span>Kunci API</span><input id="aiKey" type="password" value="" placeholder="' + (aiSt.apiKeyTersedia ? 'Tersimpan (akhiran: ' + esc(aiSt.apiKeyEkor) + ') \u2014 isi untuk mengganti' : 'AIza\u2026 (Gemini) atau sk-\u2026 (OpenAI)') + '" autocomplete="off"><small class="hint">Kunci disimpan terenkripsi di perangkat dan tidak pernah ditampilkan kembali.</small></label>' +
      '<div class="row-actions"><button class="btn" data-action="ai-key-save">' + icon('save') + 'Simpan kunci</button>' + (aiSt.apiKeyTersedia ? '<button class="btn ghost" data-action="ai-key-clear">Hapus kunci</button>' : '') + '</div>' +
      '<div id="aiKeyStatus">' + (aiSt.apiKeyTersedia ? '<div class="status ok">Kunci tersimpan di perangkat ini (akhiran: ' + esc(aiSt.apiKeyEkor) + ').</div>' : '<div class="status warn">Belum ada kunci. Dapatkan di Google AI Studio (aistudio.google.com) atau platform.openai.com.</div>') + '</div></div></section>';
    html += '<section class="card"><h3>Pembaruan</h3><p class="muted small">Versi terpasang: ' + esc(appVersion()) + '. Cek dan pasang pembaruan langsung dari aplikasi.</p>' +
      '<div class="row-actions"><button class="btn" data-action="cek-pembaruan">' + icon('download') + 'Cek pembaruan</button></div>' +
      '<div id="updateStatus"></div></section>';
    html += '<section class="card"><h3>Tentang</h3><ul class="kv"><li><span>Aplikasi</span> VidPrompt ' + esc(appVersion()) + '</li><li><span>Package ID</span> ' + esc(appPackage()) + '</li><li><span>Platform</span> ' + (native ? 'Android (WebView)' : 'Pratinjau web') + '</li></ul></section>';
    return html;
  }
  function readFileAsText(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result)); };
      r.onerror = function () { reject('file tidak terbaca'); };
      r.readAsText(file, 'utf-8');
    });
  }
  function exportTextFile(name, mime, content) {
    if (native && native.exportFile) { native.exportFile(name, mime, content); return; }
    try {
      var blob = new Blob([content], { type: mime + ';charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
      toast('File diunduh: ' + name);
    } catch (e) { toast('Gagal membuat file: ' + e.message, 'error'); }
  }
  function pickFile(cb) {
    if (native && native.importFile) {
      pendingImportCb = cb;
      native.importFile('application/json,text/plain,text/csv');
      return;
    }
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,.csv,.txt,application/json,text/plain,text/csv';
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      readFileAsText(f).then(function (txt) { cb(f.name, txt); }, function (e) { toast('Gagal membaca file: ' + e, 'error'); });
    });
    inp.click();
  }
  /* -------------------------------------------------------- asisten AI */
  /* Penyusun prompt ber-ai: opsional. Kunci API disimpan di perangkat (SharedPreferences
     di Android, localStorage di pratinjau web) dan TIDAK ikut file backup. */
  var AI_SYSTEM = [
    'Anda penyusun prompt untuk asisten penulis konten video produk.',
    'Tugas Anda: merapikan dan menyusun ulang prompt di bawah menjadi teks prompt yang lebih cerdas, mengalir, dan terstruktur.',
    'Aturan:',
    '- Pertahankan SEMUA fakta, angka, nama, dan penanda “Belum diketahui”/“Tidak berlaku” apa adanya.',
    '- Jangan menambah fakta, manfaat, testimoni, harga, atau pengalaman baru.',
    '- Pertahankan seluruh bagian wajib: Character Bible, BAHAN PRODUK, dan ATURAN KEJUJURAN.',
    '- Hindari gaya bahasa berlebihan (tanpa tanda seru promosi, tanpa kata klise “komprehensif/seamless/optimal”).',
    '- Output HANYA teks prompt hasil penyusunan, tanpa komentar dan tanpa pembungkus kode.'
  ].join('\n');
  /* Status Asisten AI. Di aplikasi Android, kunci utuh TIDAK PERNAH sampai ke JS —
     hanya provider, model, apiKeyTersedia, dan 4 karakter terakhir. Pratinjau web
     menyimpan di localStorage (hanya untuk uji; di aplikasi asli kunci terenkripsi). */
  function aiSettings() {
    var dflt = { provider: 'gemini', model: '', apiKeyTersedia: false, apiKeyEkor: '' };
    try {
      if (native && native.kunciAi) {
        var raw = native.kunciAi();
        return raw ? Object.assign(dflt, JSON.parse(raw)) : dflt;
      }
      var ls = localStorage.getItem('vpAi');
      if (ls) {
        var s = JSON.parse(ls);
        return Object.assign(dflt, s, { apiKeyTersedia: !!s.apiKey, apiKeyEkor: s.apiKey ? (String(s.apiKey).slice(-4) || '****') : '' });
      }
    } catch (e) {}
    return dflt;
  }
  function saveAiSettings(s) {
    try {
      if (native && native.simpanKunciAi) { native.simpanKunciAi(JSON.stringify(s)); return; }
      var lama = {};
      try { lama = JSON.parse(localStorage.getItem('vpAi') || '{}'); } catch (e2) {}
      if (!s.apiKey) s.apiKey = lama.apiKey || '';
      localStorage.setItem('vpAi', JSON.stringify(s));
    } catch (e) {}
  }
  function aiKeySave(root) {
    var st = aiSettings();
    var prov = root.querySelector('#aiProvider');
    var model = root.querySelector('#aiModel');
    var key = root.querySelector('#aiKey');
    st.provider = prov ? prov.value : st.provider;
    st.model = model ? VP.trim(model.value) : '';
    st.apiKey = key ? VP.trim(key.value) : ''; // kosong = kunci lama tidak diubah
    if (!st.apiKey && !st.apiKeyTersedia && !(!native && localStorage.getItem('vpAi'))) {
      if (key) setFieldError(key, 'Kunci API wajib diisi untuk memakai Asisten AI.');
      return;
    }
    saveAiSettings(st);
    persist(); render();
    toast('Setelan Asisten AI disimpan di perangkat ini (kunci terenkripsi, tidak ikut backup).');
  }
  function aiKeyClear() {
    if (native && native.hapusKunciAi) native.hapusKunciAi();
    saveAiSettings({ provider: 'gemini', model: '', apiKey: '' });
    try { localStorage.removeItem('vpAi'); } catch (e) {}
    persist(); render();
    toast('Kunci API dihapus dari perangkat ini.');
  }
  function aiSusun(stepId) {
    var p = activeProject();
    var step = VP.getStep(p, stepId); if (!step) return;
    var check = VP.canGenerate(data, p, step);
    if (!check.ok) {
      toast('Bahan langkah belum lengkap untuk disusun AI: ' + check.reasons.map(function (r) { return r.text; }).join(', '), 'error', 7000);
      refreshGenStatus(step.id);
      return;
    }
    var st = aiSettings();
    var box = document.querySelector('[data-ai-status="' + step.id + '"]');
    if (!st.apiKey) {
      if (box) box.innerHTML = '<div class="status warn"><b>Belum ada kunci API.</b> Isi kunci di halaman Backup &amp; Pengaturan, bagian Asisten AI. Tombol “Buat prompt” tetap berjalan tanpa kunci.</div>';
      return;
    }
    var base = VP.buildPrompt(data, p, step);
    if (!base) return;
    if (box) box.innerHTML = '<div class="status">Menyusun prompt dengan AI…</div>';
    ui.aiBusy = step.id;
    // Kunci tidak ikut payload: sisi Android membacanya dari penyimpanan terenkripsi.
    var payload = { provider: st.provider, model: st.model, system: AI_SYSTEM, user: base.content };
    if (native && native.aiSusun) { native.aiSusun(JSON.stringify(payload)); return; }
    webAiSusun(payload); // pratinjau web
  }
  function webAiSusun(payload) {
    function fail(e) { window.__vpNative.onAiSusun('', (e && e.message) ? e.message : 'gagal menghubungi API'); }
    var kunci = '';
    try { kunci = (JSON.parse(localStorage.getItem('vpAi') || '{}').apiKey) || ''; } catch (e2) {}
    if (!kunci) { window.__vpNative.onAiSusun('', 'kunci API belum diisi di Setelan'); return; }
    if (payload.provider === 'openai') {
      fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + kunci },
        body: JSON.stringify({ model: payload.model || 'gpt-5.6-luna', messages: [{ role: 'system', content: payload.system }, { role: 'user', content: payload.user }] })
      }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j.error && j.error.message) || ('HTTP ' + r.status)); return j; }); })
        .then(function (j) {
          if (!j.choices || !j.choices[0] || !j.choices[0].message) throw new Error('respons AI kosong');
          window.__vpNative.onAiSusun(j.choices[0].message.content, '');
        }).catch(fail);
    } else {
      var model = payload.model || 'gemini-3.8-flash';
      fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': kunci },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: payload.user }] }], systemInstruction: { parts: [{ text: payload.system }] } })
      }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j.error && j.error.message) || ('HTTP ' + r.status)); return j; }); })
        .then(function (j) {
          var parts = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts;
          if (!parts || !parts.length) throw new Error('respons AI kosong');
          window.__vpNative.onAiSusun(parts.map(function (x) { return x.text || ''; }).join(''), '');
        }).catch(fail);
    }
  }

  /* ---------------------------------------------------------- pembaruan */
  function versiTerpasang() { return (appInfo && appInfo.versionName) ? appInfo.versionName : String(appVersion()).split(' ')[0]; }
  function bandingVersi(a, b) {
    var pa = String(a || '').replace(/^v/, '').split('.'), pb = String(b || '').replace(/^v/, '').split('.');
    for (var i = 0; i < 3; i++) {
      var na = parseInt(pa[i] || '0', 10) || 0, nb = parseInt(pb[i] || '0', 10) || 0;
      if (na !== nb) return na > nb ? 1 : -1;
    }
    return 0;
  }
  function statusPembaruan(html) { var el = $('#updateStatus'); if (el) el.innerHTML = html; }
  function tampilkanPembaruan(payload, err) {
    if (err) { statusPembaruan('<p class="status warn"><b>Belum bisa memeriksa pembaruan.</b> ' + (native ? esc(err) : 'Pembaruan hanya bisa diperiksa dan dipasang dari aplikasi Android.') + '</p>'); return; }
    var info = null;
    try { info = typeof payload === 'string' ? JSON.parse(payload) : payload; } catch (e) { info = null; }
    if (!info || !info.versi) { statusPembaruan('<p class="status warn">Data pembaruan tidak terbaca.</p>'); return; }
    if (bandingVersi(info.versi, versiTerpasang()) <= 0) {
      statusPembaruan('<p class="status ok"><b>Versi terbaru sudah terpasang</b> (' + esc(versiTerpasang()) + ').</p>');
      return;
    }
    var tombol = (native && native.unduhDanPasang)
      ? '<button class="btn primary" data-action="unduh-pembaruan">' + icon('download') + 'Unduh dan pasang</button>'
      : (info.url ? '<a class="btn" href="' + esc(info.url) + '">' + icon('download') + 'Unduh APK</a>' : '');
    statusPembaruan('<div class="status ok"><b>Pembaruan tersedia: ' + esc(info.versi) + '</b>' +
      (info.ukuran ? ' (' + Math.round(info.ukuran / 104857.6) / 10 + ' MB)' : '') +
      (info.checksum ? '<div class="muted small">' + esc(info.checksum) + ' Unduhan diverifikasi sebelum dipasang.</div>' : '') +
      '<div class="row-actions">' + tombol + '</div></div>');
  }
  function cekPembaruan() {
    statusPembaruan('<p class="muted small">Memeriksa pembaruan…</p>');
    if (native && native.cekPembaruan) { native.cekPembaruan(); return; }
    // pratinjau web: langsung ke API rilis GitHub (di aplikasi, jaringan dipegang sisi Android)
    fetch('https://api.github.com/repos/faizqurthubi/vidprompt/releases/latest')
      .then(function (r) { if (!r.ok) throw new Error('status ' + r.status); return r.json(); })
      .then(function (d) {
        var url = '', ukuran = 0;
        (d.assets || []).forEach(function (a) { if (/-release\.apk$/.test(a.name) && !url) { url = a.browser_download_url; ukuran = a.size || 0; } });
        tampilkanPembaruan({ versi: (d.tag_name || '').replace(/^v/, ''), url: url, ukuran: ukuran }, '');
      })
      .catch(function (e) { tampilkanPembaruan('', 'tidak terhubung'); });
  }

  window.__vpNative = {
    onExportResult: function (ok, msg) { toast(ok ? 'File backup disimpan lewat pemilih file Android.' : 'Gagal menyimpan file: ' + msg, ok ? 'ok' : 'error', 6000); },
    onCekPembaruan: function (payload, err) { tampilkanPembaruan(payload, err); },
    onUnduhPembaruan: function (status, detail) {
      if (status === 'progres') statusPembaruan('<p class="muted small">Mengunduh pembaruan… ' + detail + '%</p>');
      else if (status === 'memasang') statusPembaruan('<p class="status ok"><b>Pemasang sistem terbuka.</b> Ikuti petunjuk untuk memasang pembaruan.</p>');
      else if (status === 'izin') statusPembaruan('<div class="status warn"><b>Izin pemasangan diperlukan.</b> Android meminta Anda mengizinkan VidPrompt memasang aplikasi.<div class="row-actions"><button class="btn" data-action="setelan-izin">' + icon('settings') + 'Buka setelan izin</button></div></div>');
      else statusPembaruan('<p class="status warn"><b>Gagal mengunduh pembaruan.</b> ' + esc(detail || 'kesalahan tidak diketahui') + '</p>');
    },
    onAiSusun: function (hasil, err) {
      var stepId = ui.aiBusy; ui.aiBusy = null;
      var p = activeProject();
      var step = VP.getStep(p, stepId);
      var box = step ? document.querySelector('[data-ai-status="' + step.id + '"]') : null;
      if (err) {
        if (box) box.innerHTML = '<div class="status warn"><b>AI tidak bisa dipakai:</b> ' + esc(err) + '. Tombol “Buat prompt” tetap berjalan offline.</div>';
        return;
      }
      if (!step) return;
      var teks = VP.str(hasil).trim();
      if (!teks) {
        if (box) box.innerHTML = '<div class="status warn">Respons AI kosong. Coba lagi atau gunakan tombol “Buat prompt”.</div>';
        return;
      }
      var base = VP.buildPrompt(data, p, step);
      var r = {
        id: VP.uid('res'), content: teks, fenced: '```text\n' + teks + '\n```',
        meta: base ? Object.assign({}, base.meta, { aiComposed: true }) : { projectName: p.name, projectCode: p.code, productName: '', templateName: '', stepName: step.nama, aiComposed: true },
        isDemo: base ? base.isDemo : false
      };
      p.history.unshift(VP.historyEntry(r, p));
      touch(p);
      ui.results[step.id] = r;
      ui.result = r;
      if (box) box.innerHTML = '<div class="status ok"><b>Prompt disusun AI.</b> Periksa isinya sebelum dipakai; prompt ini tersimpan di riwayat.</div>';
      persist(); render();
      toast('Prompt langkah “' + step.nama + '” disusun AI dan disimpan ke riwayat.');
    },
    onImportResult: function (name, content, error) {
      var cb = pendingImportCb; pendingImportCb = null;
      if (!cb) return;
      if (error) { toast('Gagal membaca file: ' + error, 'error'); return; }
      cb(name, content);
    }
  };
  function exportBackup(kind) {
    var p = activeProject();
    var backup = VP.createBackup(data, kind, p.id);
    var stamp = VP.nowIso().slice(0, 10);
    var safeCode = p.code.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'project';
    var name = kind === 'all' ? 'vidprompt-semua-project-' + stamp + '.json' : 'vidprompt-' + safeCode + '-' + stamp + '.json';
    exportTextFile(name, 'application/json', JSON.stringify(backup, null, 2));
  }
  function startBackupImport(kind) {
    pickFile(function (name, text) {
      var obj;
      try { obj = JSON.parse(text); } catch (e) { toast('File bukan JSON yang valid (' + e.message + '). Data lama tidak diubah.', 'error', 7000); return; }
      var v = VP.validateBackup(obj);
      if (!v.ok) {
        openModal({ title: 'Backup ditolak', body: '<p>File <b>' + esc(name) + '</b> tidak valid dan <b>tidak diimpor</b>. Data lama tidak diubah.</p><ul class="missing-list">' + v.errors.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>', footer: '<button class="btn" data-action="modal-close">Tutup</button>' });
        return;
      }
      if (kind === 'project' && obj.kind !== 'project') { toast('File ini backup “semua project”. Gunakan tombol “Impor semua project…”.', 'error', 6000); return; }
      if (kind === 'all' && obj.kind !== 'all') { toast('File ini backup satu project. Gunakan tombol “Impor ke project…”.', 'error', 6000); return; }
      openBackupImportModal(name, obj, kind);
    });
  }
  function openBackupImportModal(name, obj, kind) {
    var summary = VP.backupSummary(obj);
    var targets;
    if (kind === 'project') {
      targets = '<label class="check"><input type="radio" name="impMode" value="copy" checked> Buat salinan baru (project baru ditambahkan, data lama tetap)</label>' +
        '<div class="check"><span>Ganti data project yang dituju:</span> ' + cselectHtml('id="impTarget"', data.projects.map(function (p) { return { value: p.id, label: p.name + ' (' + p.code + ')' }; }), data.activeProjectId, 'Pilih project', false) + ' <label class="check"><input type="radio" name="impMode" value="replace"> timpa project yang dipilih</label></div>';
    } else {
      targets = '<label class="check"><input type="radio" name="impMode" value="copy" checked> Tambahkan semua sebagai salinan baru (entitas bank yang sama ID-nya tidak diduplikasi; data lama tetap)</label>' +
        '<label class="check"><input type="radio" name="impMode" value="replace"> <b>Ganti SEMUA data</b>: ' + data.projects.length + ' project dan seluruh bank saat ini akan diganti isi backup</label>';
    }
    var body = '<p class="muted small">File: <b>' + esc(name) + '</b>, jenis: ' + (obj.kind === 'all' ? 'semua project' : 'satu project') + ', versi format: ' + esc(obj.version) + (obj.version === 1 ? ' (lama; akan dipindahkan ke bank saat impor)' : '') + ', diekspor: ' + esc(fmtDate(obj.exportedAt)) + ', foto referensi: ' + (summary.includesReferencePhotos ? 'ikut disertakan' : 'tidak') + '</p>' +
      '<p class="small">Bank di file: <b>' + summary.library.products + ' produk, ' + summary.library.characters + ' character, ' + summary.library.templates + ' template</b></p>' +
      '<ul class="missing-list">' + summary.projects.map(function (s) { return '<li><b>' + esc(s.name) + '</b> (' + esc(s.code) + ')' + (s.isSample ? ', DATA CONTOH' : '') + ': produk ' + (s.productName ? esc(s.productName) : 'belum dipilih') + ', character ' + (s.characterLocked ? esc(s.characterName) + ' (terkunci)' : (s.characterName ? esc(s.characterName) + ' (belum dikunci)' : 'belum dipilih')) + ', ' + s.history + ' riwayat</li>'; }).join('') + '</ul>' +
      '<fieldset class="field"><legend>Cara impor</legend>' + targets + '</fieldset>';
    openModal({
      title: 'Ringkasan backup: pilih cara impor',
      body: body,
      footer: '<button class="btn" data-action="modal-close">Batal</button><button class="btn primary" data-action="backup-do-import">' + icon('upload') + 'Impor</button>',
      onMount: function (el) { el.__backup = obj; el.__kind = kind; }
    });
  }
  function doBackupImport(el) {
    var obj = el.__backup, kind = el.__kind;
    var modeEl = el.querySelector('input[name="impMode"]:checked');
    var mode = modeEl ? modeEl.value : 'copy';
    var targetSel = el.querySelector('#impTarget');
    var targetId = targetSel ? targetSel.value : data.activeProjectId;
    function run() {
      try {
        var res = VP.applyBackup(data, obj, { mode: mode, targetProjectId: targetId });
        ui.result = null; ui.charDrafts = {};
        persist(); closeTopModal(); render();
        toast(mode === 'replace' ? 'Data diganti: ' + res.replaced + ' project.' : 'Import selesai: ' + res.added + ' project ditambahkan' + (res.libraryAdded ? ' (' + res.libraryAdded + ' entitas bank baru)' : '') + '.');
      } catch (e) { toast('Import gagal: ' + e.message + ' Data lama tidak diubah.', 'error', 7000); }
    }
    if (mode === 'replace') {
      var target = VP.getProject(data, targetId);
      var msg = kind === 'all'
        ? 'SEMUA data (' + data.projects.length + ' project dan seluruh bank) akan diganti dengan isi backup ini. Tindakan ini tidak bisa dibatalkan. Export backup dulu jika ragu. Lanjutkan?'
        : 'Project “' + (target ? target.name : targetId) + '” akan diganti seluruhnya dengan isi backup (pilihan character, produk, template, draf, riwayat). Lanjutkan?';
      confirmDialog({ title: 'Konfirmasi penggantian data', message: msg, confirmLabel: 'Ya, ganti data', danger: true }).then(function (ok) { if (ok) run(); });
    } else run();
  }
  function addSample() {
    var sp = VP.addSampleData(data);
    if (sp && sp.id) { data.activeProjectId = sp.id; ui.page = 'generator'; }
    ui.result = null; ui.charDrafts = {};
    persist(); render();
    toast('Data contoh ditambahkan: 1 produk dan 1 character ke bank, serta project contoh “' + sp.name + '” (DATA CONTOH: periksa dan sesuaikan).');
  }

  /* ------------------------------------------------------------- projects */
  function openNewProject() {
    var code = VP.suggestCode(data);
    openModal({
      title: 'Project baru',
      body: '<div class="form"><label class="field"><span>Nama project <b class="req">wajib</b></span><input id="npName" placeholder="mis. Video Produk Toko X" autocomplete="off"></label><label class="field"><span>Kode project</span><input id="npCode" value="' + esc(code) + '"></label><p class="muted small">Project baru langsung punya alur tiga langkah (Ide cerita produk & karakter, Storyboard, Prompt video) yang bisa diubah. Pilih character (boleh lebih dari satu) dan produk dari <b>bank universal</b>; tiap langkah memakai template sendiri. Riwayat project baru kosong.</p></div>',
      footer: '<button class="btn" data-action="modal-close">Batal</button><button class="btn primary" data-action="np-create">' + icon('plus') + 'Buat project</button>',
      onMount: function (el) { var i = el.querySelector('#npName'); setTimeout(function () { i.focus(); }, 50); }
    });
  }
  function createProjectFromModal(el) {
    var name = VP.trim(el.querySelector('#npName').value), code = VP.trim(el.querySelector('#npCode').value) || VP.suggestCode(data);
    if (!name) { setFieldError(el.querySelector('#npName'), 'Nama project wajib diisi, misalnya “Video Produk Toko X”.'); return; }
    if (data.projects.some(function (p) { return p.code === code; })) code = VP.suggestCode(data);
    var p = VP.createProject({ name: name, code: code, activeTemplateId: data.library.templates[0] ? data.library.templates[0].id : null, steps: VP.defaultFlowSteps(data) }); // alur bawaan tiga langkah; character & produk dipilih pengguna
    data.projects.push(p);
    data.activeProjectId = p.id;
    ui.page = 'generator'; ui.result = null; ui.charDrafts = {};
    persist(); closeTopModal(); render();
    toast('Project “' + name + '” dibuat dengan alur tiga langkah. Pilih character dan produk di bagian Bahan project.');
  }
  function openProjectSettings() {
    var p = activeProject();
    var prod = VP.getActiveProduct(data, p), chs = VP.getCharacters(data, p);
    openModal({
      title: 'Pengaturan project',
      body: '<div class="form"><label class="field"><span>Nama project</span><input id="pjName" value="' + esc(p.name) + '"></label><label class="field"><span>Kode project</span><input id="pjCode" value="' + esc(p.code) + '"></label>' +
        (p.isSample ? '<div class="status warn">Project ini berisi <b>DATA CONTOH</b>: periksa dan sesuaikan sebelum digunakan. Anda dapat mengubah atau menghapusnya.</div>' : '') +
        '<ul class="kv small"><li><span>Produk</span> ' + esc(prod ? prod.name : 'Belum dipilih') + '</li><li><span>Character</span> ' + esc(chs.length ? chs.map(charName).join(', ') : 'Belum dipilih') + '</li><li><span>Langkah</span> ' + p.steps.map(function (s) { return esc(s.nama); }).join(' \u2192 ') + '</li><li><span>Riwayat</span> ' + p.history.length + '</li><li><span>ID project</span> <code>' + esc(p.id) + '</code></li></ul>' +
        '<div class="row-actions"><button class="btn" data-action="backup-export" data-kind="project">' + icon('download') + 'Ekspor project ini</button></div></div>',
      footer: '<button class="btn icon-only ghost danger kiri" data-action="pj-delete" aria-label="Hapus project" title="Hapus project">' + icon('trash-2') + '</button><button class="btn" data-action="pj-duplicate">' + icon('copy') + 'Duplikat</button><button class="btn primary" data-action="pj-save">' + icon('save') + 'Simpan</button>'
    });
  }
  function projectSave(el) {
    var p = activeProject();
    var name = VP.trim(el.querySelector('#pjName').value), code = VP.trim(el.querySelector('#pjCode').value);
    if (!name) { setFieldError(el.querySelector('#pjName'), 'Nama project wajib diisi.'); return; }
    if (!code) { setFieldError(el.querySelector('#pjCode'), 'Kode project wajib diisi, misalnya TOKO-X.'); return; }
    p.name = name; p.code = code; touch(p); persist(); closeTopModal(); render();
    toast('Nama dan kode project disimpan.');
  }
  function projectDuplicate() {
    var p = activeProject();
    var copy = VP.duplicateProject(data, p);
    data.projects.push(copy);
    data.activeProjectId = copy.id;
    ui.result = null; ui.charDrafts = {};
    persist(); closeTopModal(); render();
    toast('Project diduplikat sebagai “' + copy.name + '” (ID baru; character, produk, dan template tetap merujuk bank yang sama; riwayat tidak disalin).');
  }
  function projectDelete() {
    var p = activeProject();
    closeTopModal();
    confirmDialog({
      title: 'Hapus project?',
      message: 'Hapus project “' + p.name + '” (' + p.code + ')?',
      detail: 'Riwayat prompt dan draf project ini akan dihapus. Character, produk, dan template di bank TIDAK dihapus (tetap bisa dipakai project lain). Buat backup terlebih dahulu jika masih diperlukan (menu Backup & Pengaturan).',
      confirmLabel: 'Hapus project', danger: true
    }).then(function (ok) {
      if (!ok) return;
      VP.deleteProject(data, p.id);
      ui.result = null; ui.charDrafts = {}; ui.page = 'generator';
      persist(); render();
      toast('Project “' + p.name + '” dihapus. Isi bank tetap ada.');
    });
  }
  function switchProject(id) {
    if (!VP.getProject(data, id)) return;
    if (drafCharacterKotor()) {
      konfirmasiBuangDraf(function () { switchProject(id); });
      return;
    }
    data.activeProjectId = id;
    ui.result = null; ui.charDrafts = {}; ui.charId = null; ui.page = 'generator';
    ui.drawer = false; syncDrawer();
    persist(); render();
  }

  /* -------------------------------------------------------------- events */
  var actions = {
    'open-drawer': function () { openDrawer(); },
    'close-drawer': function () { closeDrawer(); },
    'switch-project': function (id) { switchProject(id); },
    'new-project': function () { closeDrawer(); openNewProject(); },
    'project-settings': function () { openProjectSettings(); },
    'np-create': function (id, btn) { createProjectFromModal(btn.closest('.modal-layer')); },
    'pj-save': function (id, btn) { projectSave(btn.closest('.modal-layer')); },
    'pj-duplicate': function () { projectDuplicate(); },
    'back-project': function () { navigate(ui.lastProjectPage || 'generator'); },
    'pj-delete': function () { projectDelete(); },
    'modal-close': function () { closeTopModal(); },
    'modal-scrim': function () {
      if (pointerMulaiDiModal) { pointerMulaiDiModal = false; return; } // ketukan di dalam modal: hanya menutup keyboard
      closeTopModal();
    },
    'generate': function (id) { generate(id); },
    'bahan-toggle': function () { ui.bahanCollapsed = !ui.bahanCollapsed; render(); },
    'copy-full': function (id, btn) { copyResult(ui.results[btn.getAttribute('data-step')] || ui.result, 'full'); },
    'copy-content': function (id, btn) { copyResult(ui.results[btn.getAttribute('data-step')] || ui.result, 'content'); },
    'step-add': function () { stepAdd(); },
    'step-rename': function (id) { stepRename(id); },
    'st-save': function (id, btn) { stepSaveName(id, btn.closest('.modal-layer')); },
    'step-remove': function (id) { stepRemove(id); },
    'step-up': function (id) { stepMove(id, -1); },
    'step-down': function (id) { stepMove(id, 1); },
    'ai-susun': function (id) { aiSusun(id); },
    'ai-key-save': function (id, btn) { aiKeySave(btn.closest('.modal-layer') || document); },
    'ai-key-clear': function () { aiKeyClear(); },
    'bank-tab': function (id) {
      if (id !== ui.bankTab && drafCharacterKotor()) {
        konfirmasiBuangDraf(function () { ui.bankTab = id; ui.charDrafts = {}; render(); });
        return;
      }
      ui.bankTab = id; ui.charDrafts = {}; render();
    },
    'character-new': function () { charBaruUntukProject = false; openNewCharacter(); },
    'char-row-remove': function (id) {
      var p = activeProject();
      var i = parseInt(id, 10);
      if (i < 0 || i >= p.characterIds.length) return;
      p.characterIds.splice(i, 1);
      p.characterId = p.characterIds[0] || null;
      touch(p); persist(); render();
    },
    'cn-create': function (id, btn) { createCharacterFromModal(btn.closest('.modal-layer')); },
    'character-select': function (id) { characterSelect(id); },
    'character-delete': function (id) { characterDelete(id); },
    'char-unlock': function () { charUnlock(); },
    'char-save': function () { charSave(); },
    'char-cancel': function () { charCancel(); },
    'char-marker': function (id, btn) {
      var key = btn.getAttribute('data-key');
      var ta = document.querySelector('[data-char="' + key + '"]');
      if (!ta) return;
      ta.value = btn.getAttribute('data-marker');
      if (ui.charDrafts[ui.charId]) ui.charDrafts[ui.charId][key] = ta.value;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    },
    'product-new': function () { openProductEditor(null); },
    'product-edit': function (id) { openProductEditor(id); },
    'product-delete': function (id) { productDelete(id); },
    'product-csv': function () { openCsvImport(); },
    'pf-marker': function (id, btn) {
      var ta = btn.closest('.field').querySelector('[data-pf]');
      if (ta) { ta.value = btn.getAttribute('data-marker'); ta.dispatchEvent(new Event('input', { bubbles: true })); }
    },
    'pf-photo-remove': function (id, btn) {
      var el = btn.closest('.modal-layer');
      el.__draft.referencePhoto = null;
      var pv = el.querySelector('#photoPreview'); pv.classList.add('hidden'); pv.removeAttribute('src');
      var f = el.querySelector('#productPhoto'); if (f) f.value = '';
    },
    'pf-save': function (id, btn) { productSave(btn.closest('.modal-layer')); },
    'csv-example': function () { exportTextFile('vidprompt-contoh-produk.csv', 'text/csv', VP.csvExample()); },
    'csv-preview': function (id, btn) { csvPreview(btn.closest('.modal-layer')); },
    'csv-save': function (id, btn) { csvSave(btn.closest('.modal-layer')); },
    'template-new': function () { openTemplateEditor(null); },
    'template-edit': function (id) { openTemplateEditor(id); },
    'template-duplicate': function (id) { templateDuplicate(id); },
    'template-delete': function (id) { templateDelete(id); },
    'template-restore': function () { templateRestore(); },
    'tpl-input-add': function (id, btn) { var el = btn.closest('.modal-layer'); syncTplInputs(el); el.__tplDraft.extraInputs.push({ id: '', label: '', placeholder: '', required: true }); renderTplInputs(el); },
    'tpl-input-remove': function (id, btn) { var el = btn.closest('.modal-layer'); syncTplInputs(el); el.__tplDraft.extraInputs.splice(parseInt(btn.getAttribute('data-idx'), 10), 1); renderTplInputs(el); },
    'tpl-var': function (id, btn) {
      var el = btn.closest('.modal-layer');
      var ta = el.querySelector('#tplInstr');
      var v = btn.getAttribute('data-var');
      var start = ta.selectionStart === null ? ta.value.length : ta.selectionStart, end = ta.selectionEnd === null ? ta.value.length : ta.selectionEnd;
      ta.value = ta.value.slice(0, start) + v + ta.value.slice(end);
      ta.focus(); ta.selectionStart = ta.selectionEnd = start + v.length;
    },
    'tpl-save': function (id, btn) { templateSave(btn.closest('.modal-layer')); },
    'history-open': function (id) { historyOpen(id); },
    'history-copy': function (id) { var p = activeProject(); var h = findHistory(p, id); if (h) copyResult(VP.resultFromHistory(h), 'content'); },
    'history-copy-open': function (id, btn) { var el = btn.closest('.modal-layer'); if (el.__result) copyResult(el.__result, 'content'); },
    'history-copy-full': function (id, btn) { var el = btn.closest('.modal-layer'); if (el.__result) copyResult(el.__result, 'full'); },
    'history-delete': function (id) { historyDelete(id); },
    'backup-export': function (id, btn) { exportBackup(btn.getAttribute('data-kind')); },
    'backup-import': function (id, btn) { startBackupImport(btn.getAttribute('data-kind')); },
    'backup-do-import': function (id, btn) { doBackupImport(btn.closest('.modal-layer')); },
    'backup-sample': function () { addSample(); },
    'cek-pembaruan': function () { cekPembaruan(); },
    'unduh-pembaruan': function () {
      // Kontrak S-2: URL tidak lagi dikirim dari JS; sisi Android memakai hasil ceknya
      // sendiri dan memverifikasi ukuran + SHA-256 sebelum memasang.
      if (native && native.unduhDanPasang) {
        statusPembaruan('<p class="muted small">Mengunduh pembaruan…</p>');
        native.unduhDanPasang();
      } else {
        statusPembaruan('<p class="status warn">Pemasangan otomatis hanya tersedia di aplikasi Android.</p>');
      }
    },
    'setelan-izin': function () { if (native && native.bukaSetelanIzin) native.bukaSetelanIzin(); }
  };

  document.addEventListener('click', function (e) {
    var nav = e.target.closest('[data-nav]');
    if (nav) {
      e.preventDefault();
      var tab = nav.getAttribute('data-bank-tab'); if (tab) ui.bankTab = tab;
      navigate(nav.getAttribute('data-nav')); return;
    }
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    var fn = actions[action];
    if (!fn) return;
    e.preventDefault();
    try { fn(btn.getAttribute('data-id'), btn, e); } catch (err) { toast('Terjadi kesalahan: ' + (err && err.message ? err.message : err), 'error', 7000); if (window.console) console.error(err); }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches('[data-char-row]')) {
      var p = activeProject();
      var v = t.value;
      if (v === '__baru__') { charBaruUntukProject = true; openNewCharacter(); return; }
      if (!v || !VP.getCharacter(data, v)) return;
      var i = parseInt(t.getAttribute('data-char-row'), 10);
      if (i < 0 || i >= p.characterIds.length) return;
      p.characterIds[i] = v;
      p.characterId = p.characterIds[0] || null;
      touch(p); persist(); render();
    } else if (t.matches('[data-char-add]')) {
      var p4 = activeProject();
      var v4 = t.value;
      if (v4 === '__baru__') { charBaruUntukProject = true; openNewCharacter(); return; }
      if (!v4 || !VP.getCharacter(data, v4)) return;
      if (p4.characterIds.indexOf(v4) === -1) {
        p4.characterIds.push(v4);
        p4.characterId = p4.characterIds[0] || null;
        touch(p4); persist(); render();
      }
    } else if (t.matches('[data-gen-product]')) {
      if (!t.value) return;
      var p1 = activeProject();
      if (!VP.getProduct(data, t.value)) return;
      p1.activeProductId = t.value; touch(p1); persist(); render();
      toast('Produk dipilih untuk project ini. Character tidak berubah.');
    } else if (t.matches('[data-gen-template]')) {
      if (!t.value) return;
      var p2 = activeProject();
      if (!VP.getTemplate(data, t.value)) return;
      var st2 = VP.getStep(p2, t.getAttribute('data-step'));
      if (!st2) return;
      st2.templateId = t.value; touch(p2); persist(); render();
    }
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.getAttribute('aria-invalid') && !t.matches('[data-input]')) setFieldError(t, null); // error hilang saat pengguna mengetik ulang (input template: dikelola refreshGenStatus)
    if (t.matches('[data-input]')) {
      var p = activeProject();
      var st = VP.getStep(p, t.getAttribute('data-step'));
      if (!st) return;
      st.inputs[t.getAttribute('data-input')] = t.value;
      touch(p); schedulePersist(); refreshGenStatus(st.id);
    } else if (t.matches('[data-hasil]')) {
      var p3 = activeProject();
      var st3 = VP.getStep(p3, t.getAttribute('data-hasil'));
      if (!st3) return;
      st3.hasil = t.value;
      touch(p3); schedulePersist();
    } else if (t.matches('[data-char]')) {
      var dChar = ui.charDrafts[ui.charId];
      if (!dChar) return;
      dChar[t.getAttribute('data-char')] = t.value;
      var lab = t.closest('.field'); if (lab) lab.classList.toggle('missing', VP.isBlank(t.value));
    }
  });
  document.addEventListener('keydown', function (e) {
    if (ui.modals.length) {
      if (e.key === 'Escape') { e.preventDefault(); closeTopModal(); return; }
      if (e.key === 'Tab') { var layer = document.getElementById(ui.modals[ui.modals.length - 1].id); if (layer) trapTab(e, layer); }
      return;
    }
    if (ui.drawer) {
      if (e.key === 'Escape') { e.preventDefault(); closeDrawer(); return; }
      if (e.key === 'Tab' && isMobileLayout()) { var sb = $('#sidebar'); if (sb) trapTab(e, sb); }
    }
  });
  /* dropdown buatan: klik, keyboard (capture agar Escape menutup daftar sebelum modal), dan klik di luar */
  document.addEventListener('click', function (e) {
    var wrap = e.target.closest ? e.target.closest('.cselect') : null;
    if (!wrap) { cselectCloseAll(); return; }
    var li = e.target.closest('.cselect-list li');
    if (li && wrap.contains(li)) { cselectPick(wrap, li); return; }
    if (e.target.closest('[data-cselect-trigger]')) {
      if (wrap.hasAttribute('data-open')) { cselectCloseAll(); wrap.querySelector('.cselect-trigger').focus(); }
      else cselectOpen(wrap);
    }
  });
  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (!t.closest) return;
    var wrap = t.closest('.cselect');
    if (!wrap) return;
    var list = wrap.querySelector('.cselect-list');
    var items = [].slice.call(list.querySelectorAll('li'));
    var idx = items.indexOf(t);
    if (t.matches('[data-cselect-trigger]')) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault(); e.stopPropagation(); cselectOpen(wrap);
      }
      return;
    }
    if (!wrap.hasAttribute('data-open') || idx < 0) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cselectCloseAll(); wrap.querySelector('.cselect-trigger').focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); if (items[idx + 1]) items[idx + 1].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); if (items[idx - 1]) items[idx - 1].focus(); }
    else if (e.key === 'Home') { e.preventDefault(); e.stopPropagation(); items[0].focus(); }
    else if (e.key === 'End') { e.preventDefault(); e.stopPropagation(); items[items.length - 1].focus(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); cselectPick(wrap, items[idx]); }
    else if (e.key.length === 1 && /\S/.test(e.key)) {
      var q = e.key.toLowerCase();
      for (var i = idx + 1; i < items.length; i++) { if (items[i].textContent.toLowerCase().indexOf(q) === 0) { e.preventDefault(); items[i].focus(); return; } }
      for (var j = 0; j < idx; j++) { if (items[j].textContent.toLowerCase().indexOf(q) === 0) { e.preventDefault(); items[j].focus(); return; } }
    }
  }, true);

  document.addEventListener('submit', function (e) { e.preventDefault(); });
  window.addEventListener('online', updateOnline);
  window.addEventListener('offline', updateOnline);
  window.addEventListener('pagehide', function () { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; persist(); } });

  function init() {
    if (native && native.getAppInfo) { try { appInfo = JSON.parse(native.getAppInfo()); } catch (e) { appInfo = null; } }
    load();
    render();
    syncDrawer();
    updateOnline();
    if (window.matchMedia) {
      var mq = window.matchMedia('(max-width: 1023px)');
      var onChange = function () { syncDrawer(); };
      if (mq.addEventListener) mq.addEventListener('change', onChange); else if (mq.addListener) mq.addListener(onChange);
    }
    if (migrationReport) showMigrationSummary();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  // untuk pengujian otomatis
  window.__vidprompt = { getData: function () { return data; }, getUi: function () { return ui; }, setData: function (d) { data = d; ui.result = null; ui.charDrafts = {}; render(); } };
}());
