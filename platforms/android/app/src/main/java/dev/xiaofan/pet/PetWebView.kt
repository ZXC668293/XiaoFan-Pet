package dev.xiaofan.pet

import android.annotation.SuppressLint
import android.content.Context
import android.content.res.AssetFileDescriptor
import android.graphics.Color
import android.net.Uri
import android.provider.OpenableColumns
import android.view.ContextThemeWrapper
import android.view.View
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileNotFoundException
import java.io.FileOutputStream
import java.io.IOException
import java.io.InputStream
import java.util.Locale
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

object ImportedAudioStore {
    private const val DIR_NAME = "imported_audio"
    private const val MAX_FILE_BYTES = 50L * 1024L * 1024L // 50 MiB per file
    private const val MAX_TOTAL_BYTES = 150L * 1024L * 1024L // 150 MiB per session
    private const val MAX_FILES_PER_PICK = 12

    private val allowedExt = setOf("mp3", "wav", "ogg", "m4a", "aac", "flac", "opus", "webm")
    private val mimeToExt = mapOf(
        "audio/mpeg" to "mp3",
        "audio/mp3" to "mp3",
        "audio/wav" to "wav",
        "audio/x-wav" to "wav",
        "audio/wave" to "wav",
        "audio/ogg" to "ogg",
        "application/ogg" to "ogg",
        "audio/mp4" to "m4a",
        "audio/x-m4a" to "m4a",
        "audio/aac" to "aac",
        "audio/flac" to "flac",
        "audio/x-flac" to "flac",
        "audio/opus" to "opus",
        "audio/webm" to "webm",
    )
    private val tokenPattern = Regex("^[a-f0-9-]+\\.(?:mp3|wav|ogg|m4a|aac|flac|opus|webm)$")
    private val files = ConcurrentHashMap<String, File>()

    fun getFile(token: String): File? {
        if (!tokenPattern.matches(token)) return null
        val f = files[token] ?: return null
        return if (f.isFile && f.canRead()) f else null
    }

    fun clearAll(context: Context) {
        files.clear()
        val dir = File(context.applicationContext.cacheDir, DIR_NAME)
        runCatching {
            if (dir.exists()) dir.deleteRecursively()
        }
    }

    fun importUris(context: Context, uris: List<Uri>): String {
        val appCtx = context.applicationContext
        val dir = File(appCtx.cacheDir, DIR_NAME)
        if (!dir.exists()) dir.mkdirs()

        var totalBytes = files.values.sumOf { if (it.isFile) it.length() else 0L }
        val added = JSONArray()
        val errors = mutableListOf<String>()

        for (uri in uris.take(MAX_FILES_PER_PICK)) {
            var displayName = ""
            var reportedSize = -1L
            runCatching {
                appCtx.contentResolver.query(
                    uri,
                    arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE),
                    null,
                    null,
                    null,
                )?.use { cursor ->
                    if (cursor.moveToFirst()) {
                        val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                        val sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE)
                        if (nameIdx >= 0 && !cursor.isNull(nameIdx)) displayName = cursor.getString(nameIdx) ?: ""
                        if (sizeIdx >= 0 && !cursor.isNull(sizeIdx)) reportedSize = cursor.getLong(sizeIdx)
                    }
                }
            }
            val mime = runCatching { appCtx.contentResolver.getType(uri) }.getOrNull()?.lowercase(Locale.ROOT) ?: ""
            val nameExt = displayName.substringAfterLast('.', "").lowercase(Locale.ROOT)
            val ext = when {
                nameExt in allowedExt -> nameExt
                mime in mimeToExt -> mimeToExt.getValue(mime)
                else -> ""
            }
            if (ext.isEmpty()) {
                errors.add("不支持的格式：${displayName.ifEmpty { "所选文件" }}（仅支持 MP3/WAV/OGG/M4A/AAC/FLAC）")
                continue
            }
            if (reportedSize == 0L || reportedSize > MAX_FILE_BYTES) {
                errors.add("文件大小异常：${displayName.ifEmpty { "所选音频" }}（须大于 0 且不超过 50 MB）")
                continue
            }
            if (reportedSize > 0 && totalBytes + reportedSize > MAX_TOTAL_BYTES) {
                errors.add("本次导入缓存已达 150 MB 上限，请停止或重新打开应用后再导入")
                break
            }

            val token = "${UUID.randomUUID()}.$ext"
            val dst = File(dir, token)
            var copied = 0L
            var tooLarge = false
            val ok = try {
                appCtx.contentResolver.openInputStream(uri)?.use { input ->
                    FileOutputStream(dst).use { output ->
                        val buf = ByteArray(32768)
                        while (true) {
                            val n = input.read(buf)
                            if (n <= 0) break
                            copied += n
                            if (copied > MAX_FILE_BYTES || totalBytes + copied > MAX_TOTAL_BYTES) {
                                tooLarge = true
                                break
                            }
                            output.write(buf, 0, n)
                        }
                    }
                } != null
            } catch (_: Exception) {
                false
            }

            if (!ok || tooLarge || copied <= 0L) {
                runCatching { dst.delete() }
                errors.add(
                    if (tooLarge) "文件超过大小上限：${displayName.ifEmpty { "所选音频" }}"
                    else "无法读取音频：${displayName.ifEmpty { "所选音频" }}",
                )
                continue
            }

            totalBytes += copied
            files[token] = dst
            val cleanTitle = displayName
                .ifEmpty { "本地歌曲" }
                .replace(Regex("\\.[^.]+$"), "")
                .take(80)
            added.put(
                JSONObject()
                    .put("name", cleanTitle)
                    .put("url", "./imported/$token")
                    .put("tag", "本地"),
            )
        }

        if (uris.size > MAX_FILES_PER_PICK) {
            errors.add("单次最多导入 $MAX_FILES_PER_PICK 首，其余已跳过")
        }

        return JSONObject()
            .put("ok", added.length() > 0)
            .put("tracks", added)
            .put("error", errors.firstOrNull() ?: "")
            .toString()
    }
}

object PetWebViewFactory {
    const val ASSET_HOST = "appassets.androidplatform.net"
    internal val allowedRoots = AssetPolicy.allowedRoots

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
        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                view: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?,
            ): Boolean {
                // Delegate to the bounded SAF audio picker (keeps allowContentAccess=false)
                // and immediately release the WebView callback so <input type="file"> never locks.
                filePathCallback?.onReceiveValue(null)
                host.pickLocalAudio()
                return true
            }
        }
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
    private val allowedSongFiles: Set<String> by lazy {
        try {
            context.assets.open("songs/songs.json").bufferedReader(Charsets.UTF_8).use {
                AssetPolicy.parseAllowedSongFiles(it.readText())
            }
        } catch (_: Exception) {
            emptySet()
        }
    }

    override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
        val url = request?.url ?: return true
        return !(url.scheme.equals("https", true) && url.host == PetWebViewFactory.ASSET_HOST && isAllowedPath(url))
    }

    override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
        val url = request?.url ?: return blocked()
        if (url.host != PetWebViewFactory.ASSET_HOST) {
            return if (url.scheme.equals("http", true) || url.scheme.equals("https", true)) blocked() else null
        }
        val path = AssetPolicy.decodeRelativePath(url.encodedPath ?: url.path)
        if (!AssetPolicy.isAllowedRelativePath(path, allowedSongFiles) { ImportedAudioStore.getFile(it) != null }) {
            return notFound()
        }
        val range = request.requestHeaders["Range"] ?: request.requestHeaders.entries
            .firstOrNull { it.key.equals("Range", ignoreCase = true) }?.value
        if (path.startsWith("imported/")) {
            val file = ImportedAudioStore.getFile(path.removePrefix("imported/")) ?: return notFound()
            return serveFile(file, AssetPolicy.mimeForPath(path), range)
        }
        return serve(path, range)
    }

    private fun isAllowedPath(url: Uri): Boolean {
        val path = AssetPolicy.decodeRelativePath(url.encodedPath ?: url.path)
        return AssetPolicy.isAllowedRelativePath(path, allowedSongFiles) { token ->
            ImportedAudioStore.getFile(token) != null
        }
    }

    private fun serve(path: String, rangeHeader: String?): WebResourceResponse {
        val mime = AssetPolicy.mimeForPath(path)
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
                if (mime == "application/json" || mime.startsWith("text/")) "utf-8" else null,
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

    private fun serveFile(file: File, mime: String, rangeHeader: String?): WebResourceResponse {
        val total = file.length()
        if (total <= 0L) return notFound()
        val range = parseRange(rangeHeader, total)
        val start = range?.first ?: 0L
        val end = range?.second ?: (total - 1)
        if (end < start) {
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
        val input = try {
            FileInputStream(file)
        } catch (_: IOException) {
            return notFound()
        }
        val stream = BoundedAssetInputStream(input, start, length, null)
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

    private fun parseRange(header: String?, length: Long): Pair<Long, Long>? =
        AssetPolicy.parseRange(header, length)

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
    private val descriptor: AssetFileDescriptor?,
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
            descriptor?.close()
        }
    }
}
