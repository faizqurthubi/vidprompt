package id.vidprompt.app

import android.webkit.JavascriptInterface

/**
 * Bridge JavaScript ↔ Kotlin. Hanya dipasang pada WebView yang memuat aset aplikasi
 * (origin appassets.androidplatform.net); request ke origin lain diblokir di MainActivity.
 * Semua method dibatasi pada fungsi yang memang dibutuhkan UI:
 * penyimpanan lokal, clipboard, ekspor/impor file lewat pemilih Android, info aplikasi,
 * dan flag tombol Kembali.
 */
class NativeBridge(private val activity: MainActivity) {

    /** Menyimpan seluruh data aplikasi (JSON) ke storage pribadi. Mengembalikan "ok" atau pesan kesalahan. */
    @JavascriptInterface
    fun saveData(json: String): String = activity.saveData(json)

    /** Membaca data tersimpan (JSON) atau "" jika belum ada. */
    @JavascriptInterface
    fun loadData(): String = activity.loadData()

    /** Menyimpan salinan data yang rusak agar tidak hilang sebelum aplikasi memulai ulang. */
    @JavascriptInterface
    fun saveCorrupt(raw: String) = activity.saveCorrupt(raw)

    /** Menyimpan salinan data skema lama (v1) sebelum migrasi ke bank universal (v2). Mengembalikan nama file atau null. */
    @JavascriptInterface
    fun savePreV2(raw: String): String? = activity.savePreV2(raw)

    /** Menyalin teks ke clipboard sistem. */
    @JavascriptInterface
    fun copyText(text: String): Boolean = activity.copyText(text)

    /** Membuka pemilih file Android (SAF) untuk menyimpan `content` sebagai file `name`. */
    @JavascriptInterface
    fun exportFile(name: String, mime: String, content: String) = activity.exportFile(name, mime, content)

    /** Membuka pemilih file Android (SAF) untuk membaca file; hasil dikirim ke window.__vpNative.onImportResult. */
    @JavascriptInterface
    fun importFile(mimes: String) = activity.importFile(mimes)

    /** Menyimpan setelan Asisten AI (JSON: provider, model, apiKey). Kunci disimpan TERENKRIPSI
        di Android Keystore; apiKey kosong berarti kunci tidak diubah. */
    @JavascriptInterface
    fun simpanKunciAi(json: String) = activity.simpanKunciAi(json)

    /** Status setelan Asisten AI (provider, model, apiKeyTersedia, apiKeyEkor) — TANPA kunci utuh. */
    @JavascriptInterface
    fun kunciAi(): String = activity.kunciAi()

    /** Menghapus kunci API yang tersimpan. */
    @JavascriptInterface
    fun hapusKunciAi() = activity.hapusKunciAi()

    /** Menyusun prompt dengan AI (payload JSON: provider, model, apiKey, system, user). Hasil/kesalahan dikirim ke window.__vpNative.onAiSusun. */
    @JavascriptInterface
    fun aiSusun(payloadJson: String) = activity.aiSusun(payloadJson)

    /** Info aplikasi (packageName, versionName, versionCode) sebagai JSON. */
    @JavascriptInterface
    fun getAppInfo(): String = activity.appInfo()

    /** Mengecek rilis terbaru; hasil dikirim ke window.__vpNative.onCekPembaruan. */
    @JavascriptInterface
    fun cekPembaruan() = activity.cekPembaruan()

    /** Mengunduh dan memasang pembaruan dari hasil cek TERSIMPAN di sisi native;
        URL dari JS diabaikan dan berkas diverifikasi ukuran + SHA-256 sebelum dipasang. */
    @JavascriptInterface
    fun unduhDanPasang() = activity.unduhDanPasang()

    /** Membuka setelan izin pemasangan aplikasi (untuk kasus izin belum diberikan). */
    @JavascriptInterface
    fun bukaSetelanIzin() = activity.bukaSetelanIzin()

    /** Memberi tahu Kotlin apakah ada modal/drawer yang harus ditutup oleh tombol Kembali. */
    @JavascriptInterface
    fun setBackFlag(flag: Boolean) = activity.setBackFlag(flag)
}
