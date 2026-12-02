# Minify dinonaktifkan untuk build release VidPrompt (fungsi WebView + bridge JS harus jelas).
-keepclassmembers class id.vidprompt.app.NativeBridge { @android.webkit.JavascriptInterface <methods>; }
