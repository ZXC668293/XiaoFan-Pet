package dev.xiaofan.pet

import java.io.File
import org.json.JSONArray
import org.json.JSONObject

// Run with the JVM, kotlin-stdlib and org.json. Optional argument is a saved
// array of public Release metadata from the 0.2.8 snapshot, never an API token.
fun main(args: Array<String>) {
    val now = 100000000L
    check(!PetReleases.isDue(false, 0L, now))
    check(PetReleases.isDue(true, 0L, now))
    check(PetReleases.isDue(true, now + 1L, now))
    check(!PetReleases.isDue(true, now - 86399999, now))
    check(PetReleases.isDue(true, now - 86400000, now))
    fun release(code: Long): JSONObject {
        val name = "XiaoFan-0.2.10-android.$code.apk"
        val apk = JSONObject().put("name", name).put("state", "uploaded")
            .put("digest", "sha256:" + "a".repeat(64))
            .put("browser_download_url", "https://github.com/ZXC668293/XiaoFan-Pet/releases/download/v0.2.10/$name")
        return JSONObject().put("tag_name", "v0.2.10").put("draft", false)
            .put("prerelease", false).put("assets", JSONArray().put(apk))
    }
    fun choose(vararg r: JSONObject) = PetReleases.choose(JSONArray(r.toList()), 5L)
    check(choose(release(4), release(5)) == null)
    check(PetReleases.choose(JSONArray(listOf(release(6))), 6L) == null)
    check(PetReleases.choose(JSONArray(listOf(release(7))), 6L)?.first == "XiaoFan-0.2.10-android.7.apk")
    check(choose(release(8), release(6))?.first == "XiaoFan-0.2.10-android.8.apk")
    check(choose(release(2100000001L)) == null)
    check(choose(release(6).put("draft", true), release(8).put("prerelease", true)) == null)
    check(choose(release(8).put("tag_name", "v0.2.10-beta")) == null)
    for (field in listOf("name", "digest", "state", "browser_download_url")) {
        val r = release(6)
        r.getJSONArray("assets").getJSONObject(0).put(field, "invalid")
        check(choose(r) == null)
    }
    if (args.isNotEmpty()) {
        val real = JSONArray(File(args[0]).readText().removePrefix("\uFEFF"))
        check(PetReleases.choose(real, 3L)?.first == "XiaoFan-0.2.8-android.4.apk")
        check(PetReleases.choose(real, 5L) == null)
        check(PetReleases.choose(real, 6L) == null)
        println("Android release 0.2.8 snapshot OK")
    }
    println("Android version selection and interval checks PASS")
}
