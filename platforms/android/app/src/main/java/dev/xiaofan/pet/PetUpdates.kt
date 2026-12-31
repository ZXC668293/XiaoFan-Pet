package dev.xiaofan.pet

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.widget.Toast
import org.json.JSONArray
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.net.URL
import javax.net.ssl.HttpsURLConnection
import kotlin.concurrent.thread

// Only the foreground Activity can opt in. No URLs or scripts come from the renderer.
internal class PetUpdates(private val activity: Activity) {
    private val prefs = activity.getSharedPreferences("version", 0)
    private val repo = PetReleases.REPO
    private val installed = run {
        val info = activity.packageManager.getPackageInfo(activity.packageName, 0)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.longVersionCode
        else @Suppress("DEPRECATION") info.versionCode.toLong()
    }
    private var busy = false
    private val visible get() = !activity.isFinishing && !activity.isDestroyed &&
        !activity.isChangingConfigurations && activity.hasWindowFocus()

    fun options() {
        if (!visible) return
        val on = prefs.getBoolean("daily", false)
        AlertDialog.Builder(activity)
            .setTitle("版本更新 · 构建 " + installed)
            .setMessage("自动检查目前" + (if (on) "已开启" else "已关闭") +
                "。开启后每天打开应用时最多访问一次 GitHub 获取正式版信息。下载与安装由你确认。")
            .setPositiveButton("立即检查") { _, _ -> check(false) }
            .setNeutralButton(if (on) "关闭自动检查" else "开启自动检查") { _, _ ->
                prefs.edit().putBoolean("daily", !on).apply()
                if (!on) check(true)
            }
            .setNegativeButton("返回", null).show()
    }

    fun check(auto: Boolean) {
        val now = System.currentTimeMillis()
        if (busy || (auto && !PetReleases.isDue(prefs.getBoolean("daily", false), prefs.getLong("last", 0L), now))) return
        busy = true
        prefs.edit().putLong("last", now).apply()
        thread(isDaemon = true, name = "PetVersion") {
            val result = runCatching { findNewer() }
            activity.runOnUiThread {
                busy = false
                if (!visible || (auto && !prefs.getBoolean("daily", false))) return@runOnUiThread
                val file = result.getOrNull()
                if (file == null) {
                    if (!auto) Toast.makeText(activity, if (result.isFailure) "暂时无法检查，请稍后再试" else
                        "没有可用的安卓新版", Toast.LENGTH_LONG).show()
                } else {
                    AlertDialog.Builder(activity)
                        .setTitle("发现新版小梵桌宠")
                        .setMessage("打开 GitHub 下载 " + file.first + "？请核对文件名，安装时由系统验证签名。")
                        .setPositiveButton("打开发行页") { _, _ ->
                            runCatching {
                                activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(
                                    "https://github.com/" + repo + "/releases/tag/" + file.second)))
                            }.onFailure { Toast.makeText(activity, "请先安装浏览器", Toast.LENGTH_SHORT).show() }
                        }.setNegativeButton("稍后", null).show()
                }
            }
        }
    }

    private fun findNewer(): Pair<String, String>? {
        val conn = URL("https://api.github.com/repos/" + repo + "/releases?per_page=50")
            .openConnection() as HttpsURLConnection
        conn.connectTimeout = 10000
        conn.readTimeout = 15000
        conn.instanceFollowRedirects = false
        conn.setRequestProperty("User-Agent", "XiaoFan-Pet")
        val releases = try {
            kotlin.check(conn.responseCode == 200)
            val bytes = conn.inputStream.use { readAtMost(it, 4194305) }
            kotlin.check(bytes.size <= 4194304)
            JSONArray(String(bytes, Charsets.UTF_8))
        } finally { conn.disconnect() }
        return PetReleases.choose(releases, installed)
    }

    // API 26 compatible bounded stream reader (avoids Java 11 / API 33 InputStream.readNBytes).
    private fun readAtMost(input: InputStream, max: Int): ByteArray {
        val out = ByteArrayOutputStream()
        val buf = ByteArray(8192)
        while (out.size() < max) {
            val n = input.read(buf, 0, minOf(buf.size, max - out.size()))
            if (n < 0) break
            out.write(buf, 0, n)
        }
        return out.toByteArray()
    }
}
