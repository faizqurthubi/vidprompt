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
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * VidPrompt – activity tunggal yang memuat antarmuka (HTML/CSS/JS di assets/www)
 * melalui WebViewAssetLoader (origin https://appassets.androidplatform.net).
 *
 * Keamanan:
 *  - Hanya aset aplikasi yang boleh dimuat; request ke host lain diblokir.
 *  - Bridge JS (NativeBridge) hanya untuk halaman aplikasi ini; tidak ada izin INTERNET
 *    di manifest sehingga tidak ada data yang bisa keluar dari perangkat.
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
    }
}
