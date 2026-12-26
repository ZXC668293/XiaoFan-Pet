package dev.xiaofan.pet

import org.json.JSONArray

internal object PetReleases {
    const val REPO = "ZXC668293/XiaoFan-Pet"
    private val stable = Regex("""v(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})""")
    private val digest = Regex("sha256:[a-f0-9]{64}")

    fun isDue(enabled: Boolean, last: Long, now: Long): Boolean =
        enabled && (last <= 0L || last > now || now - last >= 86400000L)

    fun choose(releases: JSONArray, installed: Long): Pair<String, String>? {
        var best = installed
        var selected: Pair<String, String>? = null
        for (i in 0 until releases.length()) {
            val release = releases.getJSONObject(i)
            val tag = release.getString("tag_name")
            if (release.getBoolean("prerelease") || release.getBoolean("draft") ||
                !stable.matches(tag)) continue
            val assets = release.getJSONArray("assets")
            for (j in 0 until assets.length()) {
                val item = assets.getJSONObject(j)
                val name = item.getString("name")
                val code = name.substringAfterLast("android.").removeSuffix(".apk").toLongOrNull() ?: continue
                if (code <= best || code > 2100000000L || name != "XiaoFan-" + tag.drop(1) + "-android." + code + ".apk" ||
                    item.optString("state") != "uploaded" ||
                    !digest.matches(item.optString("digest")) ||
                    item.optString("browser_download_url") !=
                    "https://github.com/" + REPO + "/releases/download/" + tag + "/" + name) continue
                selected = name to tag
                best = code
            }
        }
        return selected
    }
}
