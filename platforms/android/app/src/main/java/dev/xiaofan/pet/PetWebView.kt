package dev.xiaofan.pet

import android.annotation.SuppressLint
import android.content.Context
import android.content.res.AssetFileDescriptor
import android.graphics.Color
import android.net.Uri
import android.view.ContextThemeWrapper
import android.view.View
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import java.io.ByteArrayInputStream
import java.io.FileNotFoundException
import java.io.IOException
import java.io.InputStream
import java.util.Locale

object PetWebViewFactory {
    const val ASSET_HOST = "appassets.androidplatform.net"
    internal val allowedRoots = setOf(
        "android.html",
        "android.css",
        "android-app.js",
        "player.js",
        "icon.png",
    )

    @SuppressLint("SetJavaScriptEnabled")
    fun create(context: Context, host: PetHost, overlay: Boolean): WebView {
        val themed = ContextThemeWrapper(context, android.R.style.Theme_DeviceDefault_NoActionBar)
        val webView = WebView(themed)
        webView.settings.apply {
            javaScriptEnabled = true
            blockNetworkLoads = true
            domStorageEnabled = false
            databaseEnabled = false
            allowFileAccess = false
            allowContentAccess = false
            allowFileAccessFromFileURLs = false
            allowUniversalAccessFromFileURLs = false
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(false)
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            loadsImagesAutomatically = true
            mediaPlaybackRequiresUserGesture = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }
        webView.isVerticalScrollBarEnabled = false
        webView.isHorizontalScrollBarEnabled = false
        webView.overScrollMode = View.OVER_SCROLL_NEVER
        webView.setBackgroundColor(Color.TRANSPARENT)
        webView.webViewClient = LocalAssetWebViewClient(context.applicationContext)
        webView.addJavascriptInterface(PetBridge(host), "xiaofan")
        webView.setOnLongClickListener { true }
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null)
        val page = if (overlay) "android.html?overlay=1" else "android.html?overlay=0"
        webView.loadUrl("https://$ASSET_HOST/$page")
        return webView
    }

    fun syncPage(webView: WebView) {
        webView.evaluateJavascript(
            "window.__xiaofanSync && window.__xiaofanSync()",
            null,
        )
    }
}

class LocalAssetWebViewClient(private val context: Context) : WebViewClient() {
    override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
        val url = request?.url ?: return true
        return !(url.scheme.equals("https", true) && url.host == PetWebViewFactory.ASSET_HOST && isAllowedPath(url))
    }

    override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
        val url = request?.url ?: return blocked()
        if (url.host != PetWebViewFactory.ASSET_HOST) {
            return if (url.scheme.equals("http", true) || url.scheme.equals("https", true)) blocked() else null
        }
        val path = Uri.decode(url.path ?: "").trimStart('/')
        if (!isAllowedPath(url)) return notFound()
        return serve(path, request.requestHeaders["Range"] ?: request.requestHeaders.entries
            .firstOrNull { it.key.equals("Range", ignoreCase = true) }?.value)
    }

    private fun isAllowedPath(url: android.net.Uri): Boolean {
        val path = Uri.decode(url.path ?: "").trimStart('/')
        if (path.isEmpty() || path.contains("..") || path.contains('\\')) return false
        if (path in PetWebViewFactory.allowedRoots) return true
        if (path.startsWith("voices/")) return Regex("voices/[A-Za-z0-9_]+[.]wav").matches(path)
        if (path.startsWith("ui/")) return Regex("ui/[A-Za-z0-9_-]+[.]png").matches(path)
        if (path.startsWith("skins/")) {
            return Regex("skins/[a-z0-9_-]+/(?:skin[.]json|hit-masks[.]json|clips/[A-Za-z0-9_-]+[.]webm)").matches(path)
        }
        if (!path.startsWith("clips/")) return false
        return path.endsWith(".webm", true) || path.endsWith(".webp", true)
    }

    private fun serve(path: String, rangeHeader: String?): WebResourceResponse {
        val mime = when (path.substringAfterLast('.', "").lowercase(Locale.ROOT)) {
            "html" -> "text/html"
            "css" -> "text/css"
            "js" -> "application/javascript"
            "json" -> "application/json"
            "png" -> "image/png"
            "wav" -> "audio/wav"
            "webp" -> "image/webp"
            "svg" -> "image/svg+xml"
            "webm" -> "video/webm"
            else -> "application/octet-stream"
        }
        val assets = context.assets
        try {
            val afd = assets.openFd(path)
            return serveDescriptor(afd, mime, rangeHeader)
        } catch (_: FileNotFoundException) {
            // Compressed assets cannot be opened through a file descriptor; serve them as a stream.
        } catch (_: IOException) {
        }
        return try {
            val stream = assets.open(path)
            WebResourceResponse(
                mime,
                null,
                200,
                "OK",
                hashMapOf("Cache-Control" to "no-store"),
                stream,
            )
        } catch (_: FileNotFoundException) {
            notFound()
        } catch (_: IOException) {
            notFound()
        }
    }

    private fun serveDescriptor(
        afd: AssetFileDescriptor,
        mime: String,
        rangeHeader: String?,
    ): WebResourceResponse {
        val total = afd.length
        val range = parseRange(rangeHeader, total)
        val input = afd.createInputStream()
        val start = range?.first ?: 0L
        val end = range?.second ?: (total - 1)
        if (total <= 0 || end < start) {
            input.close()
            afd.close()
            return WebResourceResponse(
                "text/plain",
                "utf-8",
                416,
                "Range Not Satisfiable",
                hashMapOf("Content-Range" to "bytes */$total"),
                ByteArrayInputStream(ByteArray(0)),
            )
        }
        val length = end - start + 1
        val stream = BoundedAssetInputStream(input, start, length, afd)
        val headers = hashMapOf(
            "Cache-Control" to "no-store",
            "Accept-Ranges" to "bytes",
            "Content-Length" to length.toString(),
        )
        if (range != null) {
            headers["Content-Range"] = "bytes $start-$end/$total"
            return WebResourceResponse(mime, null, 206, "Partial Content", headers, stream)
        }
        return WebResourceResponse(mime, null, 200, "OK", headers, stream)
    }

    private fun parseRange(header: String?, length: Long): Pair<Long, Long>? {
        if (header == null || length <= 0) return null
        val value = header.trim()
        if (!value.startsWith("bytes=", ignoreCase = true)) return null
        val spec = value.substringAfter('=').trim()
        if (spec.isEmpty() || spec.contains(',')) return null
        val dash = spec.indexOf('-')
        if (dash < 0) return null
        val startText = spec.substring(0, dash)
        val endText = spec.substring(dash + 1)
        if (startText.isEmpty()) {
            val suffix = endText.toLongOrNull() ?: return null
            if (suffix <= 0) return null
            val start = (length - suffix).coerceAtLeast(0)
            return start to length - 1
        }
        val start = startText.toLongOrNull() ?: return null
        if (start < 0 || start >= length) return null
        val end = if (endText.isEmpty()) length - 1 else {
            val requested = endText.toLongOrNull() ?: return null
            requested.coerceAtMost(length - 1)
        }
        if (end < start) return null
        return start to end
    }

    private fun blocked(): WebResourceResponse {
        return WebResourceResponse(
            "text/plain",
            "utf-8",
            403,
            "Forbidden",
            hashMapOf("Cache-Control" to "no-store"),
            ByteArrayInputStream(ByteArray(0)),
        )
    }

    private fun notFound(): WebResourceResponse {
        return WebResourceResponse(
            "text/plain",
            "utf-8",
            404,
            "Not Found",
            hashMapOf("Cache-Control" to "no-store"),
            ByteArrayInputStream(ByteArray(0)),
        )
    }
}

private class BoundedAssetInputStream(
    private val source: InputStream,
    start: Long,
    private var remaining: Long,
    private val descriptor: AssetFileDescriptor,
) : InputStream() {
    init {
        var skipped = 0L
        while (skipped < start) {
            val count = source.skip(start - skipped)
            if (count <= 0) break
            skipped += count
        }
    }

    override fun read(): Int {
        if (remaining <= 0) return -1
        val value = source.read()
        if (value >= 0) remaining--
        return value
    }

    override fun read(buffer: ByteArray, offset: Int, length: Int): Int {
        if (remaining <= 0) return -1
        val count = source.read(buffer, offset, minOf(length.toLong(), remaining).toInt())
        if (count > 0) remaining -= count
        return count
    }

    override fun skip(count: Long): Long {
        if (remaining <= 0) return 0
        val skipped = source.skip(minOf(count, remaining))
        remaining -= skipped
        return skipped
    }

    override fun available(): Int = minOf(remaining, source.available().toLong()).toInt()

    override fun close() {
        try {
            source.close()
        } finally {
            descriptor.close()
        }
    }
}
