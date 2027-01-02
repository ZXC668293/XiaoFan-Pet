package dev.xiaofan.pet

import java.io.File

// Standalone JVM verification for Android LocalAssetWebViewClient allowlist, MIME, URI decoding & Range parsing.
fun main(args: Array<String>) {
    val sampleJson = if (args.isNotEmpty() && File(args[0]).isFile) {
        File(args[0]).readText(Charsets.UTF_8)
    } else {
        """
        [
          {"id":"s1","title":"星空干杯夜","file":"01_Hoshizora_Kanpai.mp3"},
          {"id":"s2","title":"白玫瑰与金麦穗","file":"02_Shiroi_Bara_Hymn.mp3"},
          {"id":"s3","title":"午夜桌面小步舞","file":"03_Mayonaka_Step.mp3"},
          {"id":"bad1","title":"traversal","file":"../secret.mp3"},
          {"id":"bad2","title":"exe","file":"evil.apk"}
        ]
        """.trimIndent()
    }

    val allowedSongs = AssetPolicy.parseAllowedSongFiles(sampleJson)
    check(allowedSongs.size >= 3) { "Expected >= 3 valid built-in songs, got $allowedSongs" }
    check("01_Hoshizora_Kanpai.mp3" in allowedSongs)
    check("02_Shiroi_Bara_Hymn.mp3" in allowedSongs)
    check("03_Mayonaka_Step.mp3" in allowedSongs)
    check("../secret.mp3" !in allowedSongs)
    check("evil.apk" !in allowedSongs)

    val importedTokens = setOf("12345678-abcd-ef01-2345-6789abcdef01.wav")
    val hasImported: (String) -> Boolean = { it in importedTokens }

    // Allowed built-in paths
    check(AssetPolicy.isAllowedRelativePath("songs/songs.json", allowedSongs, hasImported))
    check(AssetPolicy.isAllowedRelativePath("songs/01_Hoshizora_Kanpai.mp3", allowedSongs, hasImported))
    check(AssetPolicy.isAllowedRelativePath("skins/goddess/gallery.webp", allowedSongs, hasImported))
    check(AssetPolicy.isAllowedRelativePath("skins/original/gallery.webp", allowedSongs, hasImported))
    check(AssetPolicy.isAllowedRelativePath("imported/12345678-abcd-ef01-2345-6789abcdef01.wav", allowedSongs, hasImported))

    // Encoded URI decoding (+ sign preserved, %20 decoded, %2e%2e rejected)
    val encodedSongs = setOf("My Song+1.mp3")
    val decodedSpace = AssetPolicy.decodeRelativePath("/songs/My%20Song+1.mp3")
    check(decodedSpace == "songs/My Song+1.mp3") { "Unexpected decoded path: $decodedSpace" }
    check(AssetPolicy.isAllowedRelativePath(decodedSpace, encodedSongs, hasImported))
    val decodedTrav = AssetPolicy.decodeRelativePath("/songs/%2e%2e/AndroidManifest.xml")
    check(!AssetPolicy.isAllowedRelativePath(decodedTrav, allowedSongs, hasImported))

    // Strictly blocked paths
    check(!AssetPolicy.isAllowedRelativePath("songs/undeclared.mp3", allowedSongs, hasImported))
    check(!AssetPolicy.isAllowedRelativePath("songs/../android.html", allowedSongs, hasImported))
    check(!AssetPolicy.isAllowedRelativePath("imported/00000000-0000-0000-0000-000000000000.mp3", allowedSongs, hasImported))
    check(!AssetPolicy.isAllowedRelativePath("imported/../songs/01_Hoshizora_Kanpai.mp3", allowedSongs, hasImported))
    check(!AssetPolicy.isAllowedRelativePath("private-songs/secret.mp3", allowedSongs, hasImported))
    check(!AssetPolicy.isAllowedRelativePath("skins/goddess/secret.txt", allowedSongs, hasImported))

    // MIME types
    check(AssetPolicy.mimeForPath("songs/01_Hoshizora_Kanpai.mp3") == "audio/mpeg")
    check(AssetPolicy.mimeForPath("songs/a.ogg") == "audio/ogg")
    check(AssetPolicy.mimeForPath("imported/x.wav") == "audio/wav")
    check(AssetPolicy.mimeForPath("imported/x.m4a") == "audio/mp4")
    check(AssetPolicy.mimeForPath("imported/x.flac") == "audio/flac")
    check(AssetPolicy.mimeForPath("skins/goddess/gallery.webp") == "image/webp")

    // HTTP Range parsing (206 Partial Content & 416 detection)
    check(AssetPolicy.hasByteRangeHeader("bytes=0-1023"))
    check(AssetPolicy.hasByteRangeHeader("BYTES=5000-"))
    check(!AssetPolicy.hasByteRangeHeader(null))
    check(!AssetPolicy.hasByteRangeHeader(""))
    check(AssetPolicy.parseRange("bytes=0-1023", 4096) == (0L to 1023L))
    check(AssetPolicy.parseRange("bytes=1024-", 4096) == (1024L to 4095L))
    check(AssetPolicy.parseRange("bytes=-512", 4096) == (3584L to 4095L))
    check(AssetPolicy.parseRange("bytes=0-99999", 4096) == (0L to 4095L))
    check(AssetPolicy.parseRange("bytes=5000-6000", 4096) == null)
    check(AssetPolicy.parseRange("bytes=0-10, 20-30", 4096) == null)

    println("AssetPolicy PASS (${allowedSongs.size} songs validated)")
}
