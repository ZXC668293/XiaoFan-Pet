package dev.xiaofan.pet

import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.net.URL
import java.security.cert.Certificate
import javax.net.ssl.HttpsURLConnection
import org.json.JSONObject

private class FakeServer(url: URL, val code: Int, val response: String) : HttpsURLConnection(url) {
    val body = ByteArrayOutputStream()
    var closed = false
    override fun getInputStream() = ByteArrayInputStream(response.toByteArray())
    override fun getOutputStream() = body
    override fun getResponseCode() = code
    override fun disconnect() { closed = true }
    override fun usingProxy() = false
    override fun connect() {}
    override fun getCipherSuite() = "offline"
    override fun getServerCertificates() = emptyArray<Certificate>()
    override fun getLocalCertificates() = emptyArray<Certificate>()
}

fun main() {
    val dest = "https://provider.example/v1/chat/completions"
    for (s in listOf("https://PROVIDER.example", "https://provider.example/v1/", dest)) {
        check(ChatApi.endpoint(s) == dest)
    }
    check(ChatApi.endpoint("https://provider.example:8844/custom") == "https://provider.example:8844/custom/chat/completions")
    for (s in listOf("", "http://provider.example", "https://a.example@b.example", "https://host.example?a=b",
        "https://host.example/#x", "https://host.example:0","https://host.example/../a", "file:///video", "https://one.example\\@two.example")) {
        check(ChatApi.endpoint(s) == null) { s }
    }
    check(!ChatApi.validKey("wrong\nkey") && !ChatApi.validModel("model name") && ChatApi.validModel("local/model-1"))
    val turns = (0..8).map { ChatApi.Turn("user-$it", "answer-$it") }
    val text = "今天好吗？"
    val success = """{"choices":[{"message":{"content":"好呀！"}}]}"""
    val server = FakeServer(URL(dest), 200, success)
    val reply = ChatApi.request(dest, "demo-model", "SAMPLE", turns, text, {}, { server })
    check(reply == "好呀！" && server.closed && !server.instanceFollowRedirects)
    check(server.getRequestProperty("Authorization") == "Bearer SAMPLE")
    val req = JSONObject(server.body.toString("UTF-8"))
    val list = req.getJSONArray("messages")
    check(req.getString("model") == "demo-model" && !req.getBoolean("stream"))
    check(list.length() == 14 && list.getJSONObject(1).getString("content") == "user-3")
    check(list.getJSONObject(13).getString("content") == text && "SAMPLE" !in req.toString())
    for (status in listOf(302, 401, 403, 404, 429, 502, 200)) {
        val fail = FakeServer(URL(dest), status, "do-not-display")
        val err = runCatching { ChatApi.request(dest, "test", "", emptyList(), text, {}, { fail }) }.exceptionOrNull()
        check(err is ChatApi.ApiError && !err.reason.contains("do-not-display"))
        check(fail.closed && fail.getRequestProperty("Authorization") == null && !fail.instanceFollowRedirects)
    }
    val cancelled = FakeServer(URL(dest), 200, success)
    check(runCatching { ChatApi.request(dest,"test","",emptyList(),text,{ error("cancel") },{ cancelled }) }.isFailure)
    check(cancelled.closed && cancelled.body.size() == 0)
    check(runCatching { ChatApi.readReply(ByteArrayInputStream(ByteArray(262145))) }.isFailure)
    println("Android chat PASS: HTTPS validation, payload, 6 turns, reply, redirects, cancellation, error privacy and size")
}
