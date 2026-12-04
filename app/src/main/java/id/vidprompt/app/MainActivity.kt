package id.vidprompt.app

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.OpenableColumns
import android.util.Log
import android.view.View
import android.webkit.ConsoleMessage
import android.webkit.MimeTypeMap
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import androidx.webkit.WebViewAssetLoader
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * VidPrompt – activity tunggal yang memuat antarmuka (HTML/CSS/JS di assets/www)
 * melalui WebViewAssetLoader (origin https://appassets.androidplatform.net).
 *
 * Keamanan:
 *  - Hanya aset aplikasi yang boleh dimuat; request ke host lain diblokir.
 *  - Bridge JS (NativeBridge) hanya untuk halaman aplikasi ini.
 *  - Izin INTERNET hanya dipakai kode pembaruan (cek rilis GitHub + unduh APK); WebView
 *    tetap diblokir ke host lain dan tidak ada data pengguna yang dikirim.
 *  - Akses file & content:// dari WebView dinonaktifkan; impor/ekspor memakai
 *    Storage Access Framework (pemilih file Android).
 */
class MainActivity : ComponentActivity() {

    private lateinit var web: WebView
    private lateinit var assetLoader: WebViewAssetLoader
    private var pendingExport: String? = null
    private var pendingExportName: String = "vidprompt.json"
    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null

    private val exportJsonLauncher = registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri -> onExportPicked(uri) }
    private val exportCsvLauncher = registerForActivityResult(ActivityResultContracts.CreateDocument("text/csv")) { uri -> onExportPicked(uri) }
    private val importLauncher = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri -> onImportPicked(uri) }
    private val photoLauncher = registerForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        fileChooserCallback?.onReceiveValue(if (uri != null) arrayOf(uri) else null)
        fileChooserCallback = null
    }
    // <input type="file"> non-gambar (mis. impor CSV produk): pemilih dokumen Android (SAF) dengan filter MIME dari atribut accept.
    private val fileChooserLauncher = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        fileChooserCallback?.onReceiveValue(if (uri != null) arrayOf(uri) else null)
        fileChooserCallback = null
    }

    private val backCallback = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() {
            // JS menutup modal/drawer; flag dikembalikan false oleh JS setelah tertutup.
            web.evaluateJavascript(
                "(function(){try{return !!(window.VPApp&&window.VPApp.handleBack&&window.VPApp.handleBack());}catch(e){return false;}})()",
                null
            )
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setupWebView()
        setContentView(web)
        onBackPressedDispatcher.addCallback(this, backCallback)
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        if (savedInstanceState == null) {
            web.loadUrl(START_URL)
        } else {
            web.restoreState(savedInstanceState)
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    /* ------------------------------------------------------------ WebView */
    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        assetLoader = WebViewAssetLoader.Builder()
            .setDomain(ASSET_HOST)
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web = WebView(this)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            cacheMode = WebSettings.LOAD_NO_CACHE
            mediaPlaybackRequiresUserGesture = true
            setSupportMultipleWindows(false)
            javaScriptCanOpenWindowsAutomatically = false
            setGeolocationEnabled(false)
            textZoom = 100
        }
        web.isVerticalScrollBarEnabled = true
        web.overScrollMode = View.OVER_SCROLL_NEVER
        web.addJavascriptInterface(NativeBridge(this), "VidPromptNative")

        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val url = request.url
                if (url.host == ASSET_HOST) return assetLoader.shouldInterceptRequest(url)
                // Blokir semua request lain (hanya aset aplikasi yang tepercaya).
                return WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url
                if (url.host == ASSET_HOST) return false
                val scheme = url.scheme
                if (scheme == "http" || scheme == "https") openExternal(url)
                return true
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) showErrorPage(error.description?.toString() ?: "kesalahan tidak dikenal")
            }
        }

        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView,
                filePathCallback: ValueCallback<Array<Uri>>,
                fileChooserParams: FileChooserParams
            ): Boolean {
                // mode multiple/capture tidak dipakai aplikasi; selalu pilih satu file.
                fileChooserCallback?.onReceiveValue(null)
                fileChooserCallback = filePathCallback
                val mimes = acceptMimeTypes(fileChooserParams.acceptTypes)
                return try {
                    if (mimes.contentEquals(arrayOf("image/*"))) photoLauncher.launch("image/*")
                    else fileChooserLauncher.launch(mimes)
                    true
                } catch (e: ActivityNotFoundException) {
                    fileChooserCallback = null
                    false
                }
            }

            override fun onConsoleMessage(consoleMessage: ConsoleMessage): Boolean {
                Log.d("VidPrompt", "${consoleMessage.message()} @${consoleMessage.lineNumber()}")
                return true
            }
        }
    }

    /**
     * Terjemahkan atribut accept <input type="file"> (MIME atau ekstensi seperti ".csv") menjadi daftar MIME untuk SAF.
     * Hanya gambar -> ["image/*"] (pemilih foto). Ada token yang tak dikenal -> ["*/*"] agar file tetap bisa dipilih.
     */
    private fun acceptMimeTypes(raw: Array<String>?): Array<String> {
        val tokens = raw.orEmpty().flatMap { it.split(',') }.map { it.trim().lowercase() }.filter { it.isNotEmpty() }
        if (tokens.isEmpty()) return arrayOf("*/*")
        val resolved = LinkedHashSet<String>()
        for (t in tokens) {
            when {
                t == "*/*" -> return arrayOf("*/*")
                t.startsWith(".") -> {
                    val m = MimeTypeMap.getSingleton().getMimeTypeFromExtension(t.substring(1))
                        ?: return arrayOf("*/*")
                    resolved.add(m.lowercase())
                }
                t.startsWith("image/") -> resolved.add("image/*")
                t.contains('/') -> resolved.add(t)
                else -> return arrayOf("*/*")
            }
        }
        return resolved.toTypedArray().ifEmpty { arrayOf("*/*") }
    }

    private fun showErrorPage(message: String) {
        val html = """<!DOCTYPE html><html lang="id"><head><meta charset="utf-8">
            <meta name="viewport" content="width=device-width,initial-scale=1">
            <title>VidPrompt</title>
            <style>body{font-family:system-ui,sans-serif;margin:0;padding:24px;background:#F6F4EF;color:#14181F}
            h1{font-size:22px}p{line-height:1.5}a{display:inline-block;margin-top:12px;padding:12px 20px;background:#0F5C5A;color:#fff;border-radius:10px;text-decoration:none;font-weight:500}</style>
            </head><body><h1>Halaman aplikasi gagal dimuat</h1><p>${escapeHtml(message)}</p>
            <p>Data Anda tetap tersimpan di storage aplikasi.</p>
            <a href="$START_URL">Muat ulang</a></body></html>"""
        web.loadDataWithBaseURL(START_URL, html, "text/html", "utf-8", null)
    }

    private fun escapeHtml(s: String): String =
        s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;")

    private fun openExternal(url: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, url).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: ActivityNotFoundException) {
            Log.w("VidPrompt", "Tidak ada browser untuk membuka tautan", e)
        }
    }

    /* ------------------------------------------------------- bridge: data */
    internal fun saveData(json: String): String {
        return try {
            val dir = filesDir
            val target = File(dir, DATA_FILE)
            val tmp = File(dir, "$DATA_FILE.tmp")
            FileOutputStream(tmp).use { out ->
                out.write(json.toByteArray(Charsets.UTF_8))
                out.fd.sync()
            }
            if (!tmp.renameTo(target)) {
                // fallback: tulis langsung
                FileOutputStream(target).use { out -> out.write(json.toByteArray(Charsets.UTF_8)) }
                tmp.delete()
            }
            "ok"
        } catch (e: Exception) {
            Log.e("VidPrompt", "saveData gagal", e)
            e.message ?: e.javaClass.simpleName
        }
    }

    internal fun loadData(): String {
        return try {
            val f = File(filesDir, DATA_FILE)
            if (f.exists()) FileInputStream(f).bufferedReader(Charsets.UTF_8).use { it.readText() } else ""
        } catch (e: Exception) {
            Log.e("VidPrompt", "loadData gagal", e)
            ""
        }
    }

    internal fun saveCorrupt(raw: String) {
        try {
            File(filesDir, "vidprompt-corrupt-${System.currentTimeMillis()}.json").writeText(raw, Charsets.UTF_8)
        } catch (e: Exception) {
            Log.w("VidPrompt", "saveCorrupt gagal", e)
        }
    }

    /** Menyimpan salinan data skema lama (v1) sebelum dipindahkan ke bank universal (v2). Mengembalikan nama file atau null. */
    internal fun savePreV2(raw: String): String? {
        return try {
            val name = "vidprompt-pre-v2-${System.currentTimeMillis()}.json"
            File(filesDir, name).writeText(raw, Charsets.UTF_8)
            name
        } catch (e: Exception) {
            Log.w("VidPrompt", "savePreV2 gagal", e)
            null
        }
    }

    /* ---------------------------------------------------- bridge: clipboard */
    internal fun copyText(text: String): Boolean {
        val latch = CountDownLatch(1)
        var ok = false
        runOnUiThread {
            try {
                val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("VidPrompt", text))
                ok = true
            } catch (e: Exception) {
                Log.w("VidPrompt", "copyText gagal", e)
            } finally {
                latch.countDown()
            }
        }
        try { latch.await(3, TimeUnit.SECONDS) } catch (_: InterruptedException) { /* abaikan */ }
        return ok
    }

    /* --------------------------------------------------- bridge: file I/O */
    internal fun exportFile(name: String, mime: String, content: String) {
        val safeName = name.replace(Regex("[\\\\/:*?\"<>|\\x00-\\x1F]"), "_").ifBlank { "vidprompt-export.json" }
        runOnUiThread {
            pendingExport = content
            pendingExportName = safeName
            try {
                if (mime.contains("csv")) exportCsvLauncher.launch(safeName) else exportJsonLauncher.launch(safeName)
            } catch (e: ActivityNotFoundException) {
                pendingExport = null
                runJs("window.__vpNative&&window.__vpNative.onExportResult(false,${JSONObject.quote("Pemilih file tidak tersedia di perangkat ini.")})")
            }
        }
    }

    private fun onExportPicked(uri: Uri?) {
        val content = pendingExport
        val name = pendingExportName
        pendingExport = null
        if (uri == null || content == null) return // dibatalkan pengguna
        val result = runCatching {
            val out = contentResolver.openOutputStream(uri, "wt") ?: error("Tidak bisa membuka file tujuan.")
            out.use { it.write(content.toByteArray(Charsets.UTF_8)) }
        }
        val msg = if (result.isSuccess) name else (result.exceptionOrNull()?.message ?: "kesalahan tidak dikenal")
        runJs("window.__vpNative&&window.__vpNative.onExportResult(${result.isSuccess},${JSONObject.quote(msg)})")
    }

    internal fun importFile(mimes: String) {
        val types = mimes.split(",").map { it.trim() }.filter { it.isNotEmpty() }.toTypedArray()
        runOnUiThread {
            try {
                importLauncher.launch(types)
            } catch (e: ActivityNotFoundException) {
                runJs("window.__vpNative&&window.__vpNative.onImportResult('', '', ${JSONObject.quote("Pemilih file tidak tersedia di perangkat ini.")})")
            }
        }
    }

    private fun onImportPicked(uri: Uri?) {
        if (uri == null) return // dibatalkan pengguna
        val name = displayName(uri)
        val result = runCatching {
            val input = contentResolver.openInputStream(uri) ?: error("Tidak bisa membuka file.")
            val buf = ByteArrayOutputStream()
            input.use { stream ->
                val tmp = ByteArray(65536)
                var total = 0L
                while (true) {
                    val n = stream.read(tmp)
                    if (n < 0) break
                    total += n
                    require(total <= MAX_IMPORT_BYTES) { "File terlalu besar (maks ${MAX_IMPORT_BYTES / (1024 * 1024)} MB)." }
                    buf.write(tmp, 0, n)
                }
            }
            String(buf.toByteArray(), Charsets.UTF_8)
        }
        result.fold(
            { text -> runJs("window.__vpNative&&window.__vpNative.onImportResult(${JSONObject.quote(name)},${JSONObject.quote(text)},'')") },
            { e -> runJs("window.__vpNative&&window.__vpNative.onImportResult(${JSONObject.quote(name)},'',${JSONObject.quote(e.message ?: "gagal membaca file")})") }
        )
    }

    private fun displayName(uri: Uri): String {
        return try {
            contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) c.getString(0) else null
            } ?: "file-import"
        } catch (_: Exception) { "file-import" }
    }

    /* ------------------------------------------------------ bridge: pembaruan */
    /** Mengecek rilis terbaru di GitHub; hasil dikirim ke window.__vpNative.onCekPembaruan. */
    /* ------------------------------------------------------------- Asisten AI */
    /* Setelan AI (provider, model) disimpan di SharedPreferences pribadi; KUNCI API
       disimpan terenkripsi memakai kunci AES di Android Keystore (tanpa dependensi
       tambahan). JavaScript TIDAK PERNAH menerima kunci utuh — hanya status terisi.
       Kunci dikirim ke penyedia AI lewat header (x-goog-api-key untuk Gemini,
       Authorization Bearer untuk OpenAI), bukan lewat URL. */
    private fun prefsAi() = getSharedPreferences("vp_ai", MODE_PRIVATE)

    private fun secretKeyAi(): SecretKey {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (ks.getEntry("vp_ai_key", null) as? KeyStore.SecretKeyEntry)?.let { return it.secretKey }
        val kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        kg.init(
            KeyGenParameterSpec.Builder("vp_ai_key", KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .build()
        )
        return kg.generateKey()
    }

    /** Menyimpan kunci API terenkripsi (IV 12 byte digabung di depan isi). */
    private fun enkripsiKunci(teks: String): String {
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.ENCRYPT_MODE, secretKeyAi())
        val gabung = c.iv + c.doFinal(teks.toByteArray(Charsets.UTF_8))
        return Base64.encodeToString(gabung, Base64.NO_WRAP)
    }

    private fun dekripsiKunci(data: String): String {
        val raw = Base64.decode(data, Base64.NO_WRAP)
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.DECRYPT_MODE, secretKeyAi(), GCMParameterSpec(128, raw.copyOfRange(0, 12)))
        return String(c.doFinal(raw.copyOfRange(12, raw.size)), Charsets.UTF_8)
    }

    /** Dari JS: {provider, model, apiKey}. apiKey kosong berarti "kunci tidak diubah". */
    internal fun simpanKunciAi(json: String) {
        try {
            val o = JSONObject(json)
            val ed = prefsAi().edit()
                .putString("provider", o.optString("provider", "gemini"))
                .putString("model", o.optString("model"))
            val kunci = o.optString("apiKey")
            if (kunci.isNotBlank()) ed.putString("kunci", enkripsiKunci(kunci))
            ed.apply()
        } catch (e: Exception) {
            Log.w("VidPrompt", "simpanKunciAi gagal", e)
        }
    }

    /** Ke JS: HANYA status — provider, model, ketersediaan, dan 4 karakter terakhir kunci. */
    internal fun kunciAi(): String {
        val p = prefsAi()
        val tersimpan = p.getString("kunci", "") ?: ""
        var ekor = ""
        if (tersimpan.isNotBlank()) {
            runCatching {
                val asli = dekripsiKunci(tersimpan)
                ekor = if (asli.length <= 4) "****" else asli.takeLast(4)
            }.onFailure { ekor = "****" }
        }
        return JSONObject()
            .put("provider", p.getString("provider", "gemini") ?: "gemini")
            .put("model", p.getString("model", "") ?: "")
            .put("apiKeyTersedia", tersimpan.isNotBlank())
            .put("apiKeyEkor", ekor)
            .toString()
    }

    internal fun hapusKunciAi() {
        prefsAi().edit().remove("kunci").apply()
    }

    private fun bacaKunciApi(): String {
        val tersimpan = prefsAi().getString("kunci", "") ?: ""
        if (tersimpan.isBlank()) return ""
        return runCatching { dekripsiKunci(tersimpan) }.getOrDefault("")
    }

    internal fun aiSusun(payloadJson: String) {
        Thread {
            try {
                val payload = JSONObject(payloadJson)
                val provider = payload.optString("provider", "gemini")
                val model = payload.optString("model")
                val system = payload.optString("system")
                val user = payload.optString("user")
                // Kunci dibaca dari penyimpanan terenkripsi di sisi native; JS tidak mengirimnya.
                val apiKey = bacaKunciApi()
                if (apiKey.isBlank()) throw IllegalArgumentException("kunci API belum diisi di Setelan")
                val openai = provider == "openai"
                val url: String
                val body: JSONObject
                if (openai) {
                    url = "https://api.openai.com/v1/chat/completions"
                    body = JSONObject()
                        .put("model", if (model.isBlank()) "gpt-5.6-luna" else model)
                        .put("messages", JSONArray()
                            .put(JSONObject().put("role", "system").put("content", system))
                            .put(JSONObject().put("role", "user").put("content", user)))
                } else {
                    val m = if (model.isBlank()) "gemini-3.8-flash" else model
                    // Kunci dikirim lewat header (dokumen resmi: x-goog-api-key), bukan query string.
                    url = "https://generativelanguage.googleapis.com/v1beta/models/" +
                        java.net.URLEncoder.encode(m, "UTF-8") + ":generateContent"
                    body = JSONObject()
                        .put("contents", JSONArray().put(JSONObject().put("role", "user").put("parts", JSONArray().put(JSONObject().put("text", user)))))
                        .put("systemInstruction", JSONObject().put("parts", JSONArray().put(JSONObject().put("text", system))))
                }
                val conn = (URL(url).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 20000
                    readTimeout = 60000
                    requestMethod = "POST"
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("User-Agent", "VidPrompt-Android")
                    if (openai) setRequestProperty("Authorization", "Bearer $apiKey")
                    else setRequestProperty("x-goog-api-key", apiKey)
                    doOutput = true
                }
                conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
                val code = conn.responseCode
                val raw = (if (code in 200..299) conn.inputStream else (conn.errorStream ?: conn.inputStream))
                    .bufferedReader(Charsets.UTF_8).use { it.readText() }
                conn.disconnect()
                if (code !in 200..299) {
                    var msg = try { JSONObject(raw).optJSONObject("error")?.optString("message") ?: "HTTP $code" } catch (e: Exception) { "HTTP $code" }
                    // Pesan jelas bila nama model ditolak (S-3d).
                    if (code == 404 || msg.contains("model", ignoreCase = true) && (msg.contains("not found", ignoreCase = true) || msg.contains("does not exist", ignoreCase = true) || msg.contains("tidak", ignoreCase = true))) {
                        msg += " — Periksa nama model di Backup & Pengaturan (contoh: gemini-3.8-flash untuk Gemini, gpt-5.6-luna untuk OpenAI)."
                    }
                    throw IllegalStateException(msg)
                }
                val hasil = parseAiText(JSONObject(raw), openai)
                if (hasil.isBlank()) throw IllegalStateException("respons AI kosong")
                runJs("window.__vpNative&&window.__vpNative.onAiSusun(${JSONObject.quote(hasil)},'')")
            } catch (e: Exception) {
                runJs("window.__vpNative&&window.__vpNative.onAiSusun('',${JSONObject.quote(e.message ?: "gagal menghubungi API")})")
            }
        }.start()
    }

    private fun parseAiText(json: JSONObject, openai: Boolean): String {
        return try {
            if (openai) {
                json.getJSONArray("choices").getJSONObject(0).getJSONObject("message").getString("content")
            } else {
                val parts = json.getJSONArray("candidates").getJSONObject(0).getJSONObject("content").getJSONArray("parts")
                val sb = StringBuilder()
                for (i in 0 until parts.length()) sb.append(parts.getJSONObject(i).optString("text"))
                sb.toString()
            }
        } catch (e: Exception) { "" }
    }

    /* Hasil cek rilis yang disimpan di sisi native (S-2). Unduhan HANYA memakai data ini;
       URL dari JavaScript diabaikan. Sumber diterima bila https ke host GitHub resmi. */
    private val lockRilis = Any()
    private var rilisUrl = ""
    private var rilisUkuran = 0L
    private var rilisSha256 = ""

    private fun hostDiizinkan(url: String): Boolean {
        val u = runCatching { URL(url) }.getOrNull() ?: return false
        return u.protocol == "https" && (u.host == "github.com" || u.host == "objects.githubusercontent.com")
    }

    private fun hitungSha256(file: File): String {
        val md = java.security.MessageDigest.getInstance("SHA-256")
        FileInputStream(file).use { input ->
            val buf = ByteArray(65536)
            while (true) {
                val n = input.read(buf)
                if (n < 0) break
                md.update(buf, 0, n)
            }
        }
        return md.digest().joinToString("") { "%02x".format(it) }
    }

    internal fun cekPembaruan() {
        Thread {
            try {
                val conn = (URL("https://api.github.com/repos/$REPO_RILIS/releases/latest").openConnection() as HttpURLConnection).apply {
                    connectTimeout = 15000
                    readTimeout = 20000
                    setRequestProperty("Accept", "application/vnd.github+json")
                    setRequestProperty("User-Agent", "VidPrompt-Android")
                }
                val body = conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                conn.disconnect()
                val json = JSONObject(body)
                var urlApk = ""
                var ukuran = 0L
                var urlSums = ""
                val assets = json.optJSONArray("assets")
                if (assets != null) for (i in 0 until assets.length()) {
                    val a = assets.getJSONObject(i)
                    val nama = a.optString("name")
                    if (nama.endsWith("-release.apk")) {
                        urlApk = a.optString("browser_download_url")
                        ukuran = a.optLong("size")
                    } else if (nama.equals("SHA256SUMS.txt", ignoreCase = true)) {
                        urlSums = a.optString("browser_download_url")
                    }
                }
                if (urlApk.isBlank()) throw IllegalStateException("Rilis terbaru tidak memuat APK.")
                if (!hostDiizinkan(urlApk)) throw IllegalStateException("Sumber pembaruan tidak dikenal; cek dibatalkan.")
                // Cocokkan nanti dengan SHA256SUMS.txt pada rilis; ambil isinya sekarang (berkas kecil).
                var sha = ""
                if (urlSums.isNotBlank() && hostDiizinkan(urlSums)) {
                    runCatching {
                        val c2 = (URL(urlSums).openConnection() as HttpURLConnection).apply {
                            connectTimeout = 15000
                            readTimeout = 20000
                            setRequestProperty("User-Agent", "VidPrompt-Android")
                        }
                        val teks = c2.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
                        c2.disconnect()
                        val namaApk = urlApk.substringAfterLast('/')
                        teks.lines().forEach { line ->
                            val bagian = line.trim().split(Regex("\\s+"))
                            if (bagian.size >= 2 && bagian[1].removePrefix("*") == namaApk) sha = bagian[0].lowercase()
                        }
                    }
                }
                synchronized(lockRilis) { rilisUrl = urlApk; rilisUkuran = ukuran; rilisSha256 = sha }
                val payload = JSONObject()
                    .put("versi", json.optString("tag_name").removePrefix("v"))
                    .put("catatan", json.optString("body"))
                    .put("url", urlApk) // hanya untuk tautan unduh di pratinjau web; Android mengabaikannya
                    .put("ukuran", ukuran)
                    .put("checksum", if (sha.isNotBlank()) "SHA-256 cocok dengan SHA256SUMS.txt" else "SHA-256 tidak tersedia di rilis (hanya ukuran yang dicocokkan)")
                    .toString()
                runJs("window.__vpNative&&window.__vpNative.onCekPembaruan(${JSONObject.quote(payload)},'')")
            } catch (e: Exception) {
                Log.w("VidPrompt", "cekPembaruan gagal", e)
                runJs("window.__vpNative&&window.__vpNative.onCekPembaruan('',${JSONObject.quote(e.message ?: "tidak bisa menghubungi server rilis")})")
            }
        }.start()
    }

    /** Mengunduh APK pembaruan dari hasil cek tersimpan (URL JS diabaikan), memverifikasi
        ukuran + SHA-256 terhadap SHA256SUMS.txt rilis, lalu membuka pemasang sistem.
        Berkas dihapus bila verifikasi gagal. */
    internal fun unduhDanPasang() {
        Thread {
            try {
                val (urlApk, ukuranRilis, shaRilis) = synchronized(lockRilis) { Triple(rilisUrl, rilisUkuran, rilisSha256) }
                if (urlApk.isBlank()) throw IllegalStateException("Belum ada hasil cek pembaruan. Tekan \u201cCek pembaruan\u201d dulu.")
                if (!hostDiizinkan(urlApk)) throw IllegalStateException("Sumber unduhan tidak dikenal; pembaruan dibatalkan.")
                val dir = File(cacheDir, "pembaruan").apply { mkdirs() }
                val target = File(dir, "vidprompt-update.apk")
                val conn = (URL(urlApk).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 20000
                    readTimeout = 60000
                    setRequestProperty("User-Agent", "VidPrompt-Android")
                }
                val total = conn.contentLengthLong
                conn.inputStream.use { input ->
                    FileOutputStream(target).use { out ->
                        val buf = ByteArray(65536)
                        var done = 0L
                        var terakhir = -1
                        while (true) {
                            val n = input.read(buf)
                            if (n < 0) break
                            out.write(buf, 0, n)
                            done += n
                            if (total > 0) {
                                val pct = (done * 100 / total).toInt()
                                if (pct >= terakhir + 10) { terakhir = pct; runJs("window.__vpNative&&window.__vpNative.onUnduhPembaruan('progres',$pct)") }
                            }
                        }
                    }
                }
                conn.disconnect()
                // Verifikasi integritas (S-2): ukuran harus sama dengan aset rilis; bila
                // SHA256SUMS.txt tersedia, hash berkas harus cocok. Gagal = berkas dibuang.
                if (ukuranRilis > 0 && target.length() != ukuranRilis) {
                    target.delete()
                    throw IllegalStateException("Ukuran berkas tidak cocok dengan rilis; unduhan dibuang.")
                }
                if (shaRilis.isNotBlank()) {
                    val hitung = hitungSha256(target)
                    if (hitung != shaRilis) {
                        target.delete()
                        throw IllegalStateException("Checksum SHA-256 tidak cocok dengan SHA256SUMS.txt; unduhan dibuang.")
                    }
                }
                pasangApk(target)
            } catch (e: Exception) {
                Log.w("VidPrompt", "unduhDanPasang gagal", e)
                runJs("window.__vpNative&&window.__vpNative.onUnduhPembaruan('gagal',${JSONObject.quote(e.message ?: "gagal mengunduh pembaruan")})")
            }
        }.start()
    }

    private fun pasangApk(file: File) {
        runOnUiThread {
            try {
                val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
                val intent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(uri, "application/vnd.android.package-archive")
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                startActivity(intent)
                runJs("window.__vpNative&&window.__vpNative.onUnduhPembaruan('memasang','')")
            } catch (e: Exception) {
                Log.w("VidPrompt", "pasangApk gagal", e)
                runJs("window.__vpNative&&window.__vpNative.onUnduhPembaruan('izin',${JSONObject.quote(e.message ?: "izin pemasangan diperlukan")})")
            }
        }
    }

    /** Membuka setelan Android untuk mengizinkan pemasangan aplikasi dari sumber ini. */
    internal fun bukaSetelanIzin() {
        runOnUiThread {
            try {
                val intent = Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName"))
                startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            } catch (e: Exception) {
                runJs("window.__vpNative&&window.__vpNative.onUnduhPembaruan('gagal',${JSONObject.quote("Tidak bisa membuka setelan izin")})")
            }
        }
    }

    /* --------------------------------------------------------- bridge: misc */
    internal fun appInfo(): String {
        return JSONObject()
            .put("packageName", packageName)
            .put("versionName", BuildConfig.VERSION_NAME)
            .put("versionCode", BuildConfig.VERSION_CODE)
            .put("platform", "android")
            .toString()
    }

    internal fun setBackFlag(flag: Boolean) {
        runOnUiThread { backCallback.isEnabled = flag }
    }

    private fun runJs(js: String) {
        runOnUiThread { if (::web.isInitialized) web.evaluateJavascript(js, null) }
    }

    companion object {
        private const val ASSET_HOST = "appassets.androidplatform.net"
        private const val START_URL = "https://$ASSET_HOST/assets/www/index.html"
        private const val DATA_FILE = "vidprompt-data.json"
        private const val MAX_IMPORT_BYTES = 30L * 1024 * 1024
        private const val REPO_RILIS = "faizqurthubi/vidprompt"
    }
}
