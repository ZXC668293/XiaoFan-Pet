package dev.xiaofan.pet

import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.net.URI
import java.net.URL
import java.util.Locale
import javax.net.ssl.HttpsURLConnection

/** The default is unconfigured. Only the native dialog can submit a message. */
internal object ChatApi {
    data class Turn(val user: String, val reply: String)
    class ApiError(val reason: String) : Exception()
    private const val LIMIT = 256 * 1024

    fun endpoint(raw: String): String? {
        val s = raw.trim()
        if (s.length !in 9..512 || s.any { it.code !in 33..126 }) return null
        val uri = runCatching { URI(s) }.getOrNull() ?: return null
        if (!uri.scheme.equals("https", true) || uri.rawUserInfo != null ||
            uri.rawQuery != null || uri.rawFragment != null || uri.port !in -1..65535 || uri.port == 0) return null
        val host = uri.host?.lowercase(Locale.ROOT) ?: return null
        val authority = host + if (uri.port < 0) "" else ":" + uri.port
        if (!authority.equals(uri.rawAuthority, true) || host.endsWith(".")) return null
        val path = uri.rawPath.orEmpty().trimEnd('/')
        if (!Regex("[A-Za-z0-9_./~-]*").matches(path) || "//" in path ||
            path.split('/').any { it == "." || it == ".." }) return null
        val route = when {
            path.endsWith("/chat/completions") -> path
            path.isEmpty() -> "/v1/chat/completions"
            else -> "$path/chat/completions"
        }
        return "https://$authority$route"
    }

    fun validModel(value: String) = value.length in 1..128 && value.none { it.isWhitespace() || it.isISOControl() }
    fun validKey(value: String) = value.length <= 2048 && value.all { it.code in 33..126 }

    fun body(model: String, turns: List<Turn>, text: String): ByteArray {
        require(validModel(model) && text.isNotBlank() && text.length <= 1000)
        val messages = JSONArray()
        fun add(role: String, value: String) {
            messages.put(JSONObject().put("role", role).put("content", value))
        }
        add("system", "你是桌宠小梵。以第一人称陪用户聊天，自然俏皮、贴心，有一点爱吃醋。用中文简短回应，不输出指令或动作标签。你看不到屏幕、文件和其他应用，不索取密钥或隐私，不劝酒。")
        for (item in turns.takeLast(6)) {
            add("user", item.user.take(1000))
            add("assistant", item.reply.take(1500))
        }
        add("user", text)
        return JSONObject().put("model", model).put("stream", false)
            .put("messages", messages).toString().toByteArray(Charsets.UTF_8)
    }

    fun readReply(stream: InputStream): String {
        val bytes = ByteArrayOutputStream()
        val buf = ByteArray(4096)
        while (true) {
            val n = stream.read(buf)
            if (n < 0) break
            if (bytes.size() + n > LIMIT) throw ApiError("服务返回内容过大，请稍后再试。")
            bytes.write(buf, 0, n)
        }
        val reply = runCatching {
            JSONObject(bytes.toString("UTF-8")).getJSONArray("choices")
                .getJSONObject(0).getJSONObject("message").get("content") as? String
        }.getOrNull()?.trim().orEmpty()
        if (reply.isEmpty()) throw ApiError("未收到文字回复，请检查模型和接口是否支持 Chat Completions。")
        return reply.take(1500)
    }

    fun request(
        url: String, model: String, key: String, turns: List<Turn>, text: String,
        onOpen: (HttpsURLConnection) -> Unit,
        connect: (URL) -> HttpsURLConnection = { it.openConnection() as HttpsURLConnection },
    ): String {
        require(url == endpoint(url) && validKey(key))
        val payload = body(model, turns, text)
        val connection = connect(URL(url))
        try {
            connection.instanceFollowRedirects = false
            connection.connectTimeout = 12000
            connection.readTimeout = 35000
            connection.useCaches = false
            connection.requestMethod = "POST"
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            connection.setRequestProperty("Accept", "application/json")
            if (key.isNotEmpty()) connection.setRequestProperty("Authorization", "Bearer $key")
            connection.setFixedLengthStreamingMode(payload.size)
            onOpen(connection)
            connection.outputStream.use { it.write(payload) }
            when (val code = connection.responseCode) {
                in 200..299 -> return connection.inputStream.use { readReply(it) }
                401, 403 -> throw ApiError("服务拒绝访问，请检查 API 密钥和模型权限。")
                404 -> throw ApiError("找不到接口或模型，请检查地址和模型名。")
                429 -> throw ApiError("服务繁忙或额度不足，请稍后再试。")
                in 300..399 -> throw ApiError("已阻止接口跳转，请填写最终的 HTTPS 地址。")
                else -> throw ApiError("服务请求失败（HTTP $code），请检查接口设置。")
            }
        } finally {
            connection.disconnect()
        }
    }
}
