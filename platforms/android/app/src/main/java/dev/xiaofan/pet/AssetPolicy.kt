package dev.xiaofan.pet

import java.net.URLDecoder
import java.util.Locale

/**
 * Pure Kotlin asset allowlist, URI path decoding, MIME resolution, and HTTP Range parser.
 * Zero android.* dependencies so it can be verified directly on JVM via tools/AssetPathCheck.kt.
 */
object AssetPolicy {
    val allowedRoots = setOf(
        "android.html",
        "android.css",
        "android-app.js",
        "player.js",
        "icon.png",
    )

    val songFilePattern = Regex("^[A-Za-z0-9_ .-]+\\.(?:mp3|ogg)$", RegexOption.IGNORE_CASE)
    val voicePathPattern = Regex("^voices/[A-Za-z0-9_]+\\.wav$")
    val uiPathPattern = Regex("^ui/[A-Za-z0-9_-]+\\.png$")
    val skinPathPattern =
        Regex("^skins/[a-z0-9_-]+/(?:skin\\.json|hit-masks\\.json|gallery\\.webp|clips/[A-Za-z0-9_-]+\\.webm)$")
    val importedPathPattern =
        Regex("^imported/[a-f0-9-]+\\.(?:mp3|wav|ogg|m4a|aac|flac|opus|webm)$")

    private val songEntryFileRegex = Regex("\"file\"\\s*:\\s*\"([^\"]+)\"")

    fun decodeRelativePath(rawPath: String?): String {
        if (rawPath.isNullOrEmpty()) return ""
        val decoded = try {
            URLDecoder.decode(rawPath.replace("+", "%2B"), "UTF-8")
        } catch (_: Exception) {
            return ""
        }
        return decoded.trimStart('/')
    }

    fun parseAllowedSongFiles(jsonText: String): Set<String> {
        val out = LinkedHashSet<String>()
        for (match in songEntryFileRegex.findAll(jsonText)) {
            val file = match.groupValues[1].trim()
            if (file.isNotEmpty() && !file.contains("..") && !file.contains('/') && !file.contains('\\') && songFilePattern.matches(file)) {
                out.add(file)
            }
        }
        return out
    }

    fun isAllowedRelativePath(
        path: String,
        allowedSongs: Set<String>,
        hasImported: (String) -> Boolean,
    ): Boolean {
        if (path.isEmpty() || path.contains("..") || path.contains('\\') || path.contains('\u0000')) return false
        if (path in allowedRoots) return true
        if (path == "songs/songs.json") return true
        if (path.startsWith("songs/")) {
            val file = path.removePrefix("songs/")
            return file in allowedSongs
        }
        if (path.startsWith("imported/")) {
            return importedPathPattern.matches(path) && hasImported(path.removePrefix("imported/"))
        }
        if (path.startsWith("voices/")) return voicePathPattern.matches(path)
        if (path.startsWith("ui/")) return uiPathPattern.matches(path)
        if (path.startsWith("skins/")) return skinPathPattern.matches(path)
        if (!path.startsWith("clips/")) return false
        return path.endsWith(".webm", true) || path.endsWith(".webp", true)
    }

    fun mimeForPath(path: String): String {
        return when (path.substringAfterLast('.', "").lowercase(Locale.ROOT)) {
            "html" -> "text/html"
            "css" -> "text/css"
            "js" -> "application/javascript"
            "json" -> "application/json"
            "png" -> "image/png"
            "wav" -> "audio/wav"
            "mp3" -> "audio/mpeg"
            "ogg" -> "audio/ogg"
            "m4a" -> "audio/mp4"
            "aac" -> "audio/aac"
            "flac" -> "audio/flac"
            "opus" -> "audio/opus"
            "webp" -> "image/webp"
            "svg" -> "image/svg+xml"
            "webm" -> "video/webm"
            else -> "application/octet-stream"
        }
    }

    fun hasByteRangeHeader(header: String?): Boolean {
        return !header.isNullOrBlank() && header.trim().startsWith("bytes=", ignoreCase = true)
    }

    fun parseRange(header: String?, length: Long): Pair<Long, Long>? {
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
}
