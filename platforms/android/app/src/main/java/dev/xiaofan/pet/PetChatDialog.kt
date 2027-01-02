package dev.xiaofan.pet

import android.app.Activity
import android.app.Dialog
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.text.Editable
import android.text.InputFilter
import android.text.InputType
import android.text.TextWatcher
import android.text.method.PasswordTransformationMethod
import android.view.Gravity
import android.view.View
import android.view.WindowInsets
import android.view.WindowManager
import android.view.inputmethod.InputMethodManager
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.net.URL
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import javax.net.ssl.HttpsURLConnection

/** Native UI keeps message composition and credentials outside the WebView bridge. */
internal class PetChatDialog(
    private val activity: Activity,
    private val say: (String) -> Unit,
) : Dialog(activity, android.R.style.Theme_Material_NoActionBar) {
    private val store = ChatPreferences(activity)
    private val density = activity.resources.displayMetrics.density
    private fun dp(v: Int) = (density * v).toInt()
    private val pink = Color.parseColor("#ffc2dc")
    private val white = Color.parseColor("#fff4f9")
    private val muted = Color.parseColor("#d7c8e2")
    private val wrap = LinearLayout.LayoutParams.WRAP_CONTENT
    private val history = mutableListOf<ChatApi.Turn>()
    private var target = store.url
    private var model = store.model
    private var memoryKey = ""
    private var active: Request? = null
    private val executor = Executors.newSingleThreadExecutor()
    private val column = stack()
    private val head = stack(true)
    private val title = label("和小梵聊天", 21, white, true)
    private val notice = label("", 13, pink)
    private val content = stack()
    private val scroller = ScrollView(activity)
    private val footer = stack()
    private val settings = button("API 设置")
    private val close = button("关闭")
    private var config = false

    private class Request {
        val cancelled = AtomicBoolean(false)
        @Volatile var socket: HttpsURLConnection? = null
        fun stop() {
            cancelled.set(true)
            socket?.let { connection ->
                kotlin.concurrent.thread(isDaemon = true) { runCatching { connection.disconnect() } }
            }
        }
    }

    private fun rounded(fill: String, edge: String? = null, radius: Int = 14) = GradientDrawable().apply {
        setColor(Color.parseColor(fill))
        cornerRadius = dp(radius).toFloat()
        if (edge != null) setStroke(dp(1).coerceAtLeast(1), Color.parseColor(edge))
    }
    private fun stack(row: Boolean = false) = LinearLayout(activity).apply {
        orientation = if (row) LinearLayout.HORIZONTAL else LinearLayout.VERTICAL
        if (row) gravity = Gravity.CENTER_VERTICAL
    }
    // The receiver's measured width is zero before the first layout pass.
    private fun LinearLayout.put(
        v: View,
        w: Int = LinearLayout.LayoutParams.MATCH_PARENT,
        h: Int = wrap,
        weight: Float = 0f,
        gap: Int = 0,
    ) {
        addView(v, LinearLayout.LayoutParams(w, h, weight).apply { topMargin = dp(gap) })
    }
    private fun label(s: String, size: Int = 15, color: Int = muted, bold: Boolean = false) =
        TextView(activity).apply {
            text = s
            textSize = size.toFloat()
            setTextColor(color)
            if (bold) setTypeface(typeface, Typeface.BOLD)
            setLineSpacing(dp(3).toFloat(), 1f)
        }
    private fun button(s: String, primary: Boolean = false) = Button(activity).apply {
        text = s
        isAllCaps = false
        textSize = 14f
        setTextColor(if (primary) Color.parseColor("#271329") else white)
        minWidth = 0
        minimumWidth = 0
        minHeight = dp(43)
        minimumHeight = dp(43)
        setPadding(dp(12), dp(7), dp(12), dp(7))
        background = if (primary) rounded("#ffc2dc") else rounded("#382743", "#594065")
        filterTouchesWhenObscured = true
    }
    private fun field(hintText: String, limit: Int, password: Boolean = false, multi: Boolean = false) =
        EditText(activity).apply {
            hint = hintText
            setTextColor(white)
            setHintTextColor(Color.parseColor("#b7a6c1"))
            textSize = 15f
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS or
                (if (password) InputType.TYPE_TEXT_VARIATION_PASSWORD else if (multi)
                    InputType.TYPE_TEXT_FLAG_MULTI_LINE else InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD)
            setSingleLine(!multi)
            // setSingleLine replaces the transformation installed by inputType.
            if (password) transformationMethod = PasswordTransformationMethod.getInstance()
            if (multi) maxLines = 3
            filters = arrayOf(InputFilter.LengthFilter(limit))
            isSaveEnabled = false
            importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS
            imeOptions = imeOptions or android.view.inputmethod.EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING
            background = rounded("#1e152c", "#674e77")
            setPadding(dp(13), dp(12), dp(13), dp(12))
            filterTouchesWhenObscured = true
        }

    fun open(editSettings: Boolean) {
        window?.apply {
            // Protect the native form and the conversation from screen capture.
            addFlags(WindowManager.LayoutParams.FLAG_SECURE)
            setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        }
        column.background = GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            intArrayOf(Color.parseColor("#301d3e"), Color.parseColor("#150f21")),
        )
        column.setOnApplyWindowInsetsListener { v, ins ->
            if (Build.VERSION.SDK_INT >= 30) {
                val b = ins.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.ime() or WindowInsets.Type.displayCutout())
                v.setPadding(dp(16) + b.left, dp(10) + b.top, dp(12) + b.right, dp(12) + b.bottom)
            } else {
                v.setPadding(dp(16), dp(10), dp(12), dp(12))
            }
            ins
        }
        head.put(title, 0, wrap, 1f)
        head.put(settings, wrap)
        head.put(View(activity), dp(8), 1)
        head.put(close, wrap)
        column.put(head)
        column.put(notice, gap = 8)
        scroller.addView(content)
        content.setPadding(0, dp(4), dp(4), dp(16))
        column.put(scroller, h = 0, weight = 1f, gap = 8)
        column.put(footer, gap = 6)
        close.setOnClickListener { dismiss() }
        settings.setOnClickListener {
            if (config) {
                if (target.isNotBlank()) showChat() else dismiss()
            } else showSettings()
        }
        setContentView(column)
        setOnDismissListener {
            cancelRequest()
            executor.shutdownNow()
            memoryKey = ""
            history.clear()
            content.removeAllViews()
            footer.removeAllViews()
        }
        if (editSettings || target.isEmpty()) showSettings() else showChat()
        show()
    }

    private fun cancelRequest() {
        active?.stop()
        active = null
    }

    private fun reset(form: Boolean) {
        cancelRequest()
        config = form
        activity.getSystemService(InputMethodManager::class.java)?.hideSoftInputFromWindow(column.windowToken, 0)
        content.removeAllViews()
        footer.removeAllViews()
        notice.text = ""
        title.text = if (form) "AI 接口设置" else "和小梵聊天"
        settings.text = if (form) "返回" else "API 设置"
        scroller.scrollTo(0, 0)
    }

    private fun showSettings() {
        reset(true)
        val url = field("https://你的服务地址/v1", 512).apply { setText(target) }
        val name = field("填写服务商提供的模型名称", 128).apply { setText(model) }
        var reuse = target.isNotEmpty() && (memoryKey.isNotEmpty() || store.remembered)
        val secret = field(if (reuse) "已有密钥，留空沿用" else "服务无需密钥时可留空", 2048, true)
        val remember = CheckBox(activity).apply {
            text = "在本机加密记住密钥"
            textSize = 14f
            setTextColor(white)
            isChecked = store.remembered
        }
        content.put(label("兼容 OpenAI Chat Completions 的 HTTPS 接口。保存不会联网，服务商可能按使用量收费。", 14))
        fun row(text: String, input: EditText) {
            content.put(label(text, 14, white, true), gap = 15)
            content.put(input, gap = 5)
        }
        row("接口地址", url)
        content.put(label("可填基础地址或完整的 /chat/completions 地址。", 12), gap = 5)
        row("模型名称", name)
        row("API 密钥", secret)
        content.put(remember, gap = 9)
        content.put(label("默认只在本次聊天使用密钥。更换地址后不能沿用旧密钥。请只使用你信任的服务。", 13), gap = 4)
        val remove = button("清除本机接口、密钥和对话")
        content.put(remove, gap = 16)
        val save = button("保存并进入聊天", true)
        footer.put(save)
        fun describe() {
            val dest = ChatApi.endpoint(url.text.toString())
            notice.text = when {
                url.text.isBlank() -> "尚未配置 · 默认离线"
                dest == null -> "请填写 HTTPS 地址，不带密钥、参数或片段。"
                else -> "接收方  " + URL(dest).authority
            }
        }
        describe()
        url.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
            override fun afterTextChanged(s: Editable?) {
                reuse = false
                secret.text.clear()
                secret.hint = "请为这个地址单独填写密钥"
                remember.isChecked = false
                describe()
            }
        })
        remove.setOnClickListener {
            store.clear()
            target = ""
            model = ""
            memoryKey = ""
            history.clear()
            showSettings()
            notice.text = "已清除本机设置与本次对话"
        }
        save.setOnClickListener {
            val dest = ChatApi.endpoint(url.text.toString())
            val nextModel = name.text.toString().trim()
            if (dest == null) { notice.text = "请检查 HTTPS 接口地址"; return@setOnClickListener }
            if (!ChatApi.validModel(nextModel)) { notice.text = "请填写正确的模型名称"; return@setOnClickListener }
            val typed = secret.text.toString().trim()
            if (!ChatApi.validKey(typed)) { notice.text = "密钥不能包含空格或换行"; return@setOnClickListener }
            val key = runCatching {
                if (typed.isNotEmpty() || !reuse || dest != target) typed
                else memoryKey.ifEmpty { store.readKey(dest) }
            }.getOrElse {
                notice.text = "无法读取旧密钥，请重新填写。"
                return@setOnClickListener
            }
            try {
                store.save(dest, nextModel, key, remember.isChecked)
            } catch (_: Exception) {
                notice.text = "无法安全保存，请检查系统或取消记住密钥。"
                return@setOnClickListener
            }
            if (target != dest || model != nextModel || typed.isNotEmpty() || !reuse) history.clear()
            target = dest
            model = nextModel
            memoryKey = if (remember.isChecked) "" else key
            secret.text.clear()
            showChat()
        }
    }

    private fun message(text: String, mine: Boolean) {
        val view = label(text, 16, white).apply {
            background = rounded(if (mine) "#643755" else "#382b4a")
            setPadding(dp(14), dp(10), dp(14), dp(10))
        }
        val row = stack(true)
        row.gravity = if (mine) Gravity.END else Gravity.START
        row.setPadding(if (mine) dp(32) else 0, 0, if (mine) 0 else dp(32), 0)
        row.put(view, wrap)
        content.put(row, gap = 10)
    }

    private fun showChat() {
        reset(false)
        notice.text = URL(target).authority + "  ·  " + model
        content.put(label("发送时，会将本条消息、小梵的角色说明和最近 6 轮对话发给上方服务。关闭聊天后清空本次记录。", 13))
        if (!store.remembered && memoryKey.isEmpty()) {
            content.put(label("当前未配置密钥。如服务需要，请打开 API 设置。", 13, pink), gap = 6)
        }
        val actions = stack(true)
        val clear = button("清空对话")
        val bubble = button("用气泡显示上一句")
        actions.put(clear, wrap)
        actions.put(View(activity), dp(8), 1)
        actions.put(bubble, wrap)
        content.put(actions, gap = 10)
        clear.setOnClickListener { history.clear(); showChat() }
        bubble.isEnabled = history.isNotEmpty()
        bubble.alpha = if (bubble.isEnabled) 1f else 0.55f
        bubble.setOnClickListener {
            val line = history.lastOrNull()?.reply ?: return@setOnClickListener
            dismiss()
            say(line.take(100))
        }
        for (turn in history) {
            message(turn.user, true)
            message(turn.reply, false)
        }
        val status = label("按发送才联网", 13, muted)
        footer.put(status)
        val compose = stack(true)
        val input = field("想对小梵说什么？", 1000, multi = true)
        val send = button("发送", true)
        compose.put(input, 0, wrap, 1f)
        compose.put(View(activity), dp(8), 1)
        compose.put(send, wrap)
        footer.put(compose, gap = 6)
        fun bottom() = scroller.post { scroller.fullScroll(View.FOCUS_DOWN) }
        bottom()
        send.setOnClickListener {
            if (active != null) {
                cancelRequest()
                status.text = "已停止等待，服务可能已收到消息。"
                send.text = "发送"
                input.isEnabled = true
                return@setOnClickListener
            }
            val text = input.text.toString().trim()
            if (text.isBlank()) { status.text = "先写一句想说的话吧"; return@setOnClickListener }
            val request = Request()
            active = request
            val url = target
            val modelId = model
            val key = memoryKey
            val prior = history.toList()
            input.isEnabled = false
            send.text = "取消"
            status.text = "小梵在想怎么回答…"
            executor.execute {
                val result = runCatching {
                    val secret = key.ifEmpty { store.readKey(url) }
                    if (request.cancelled.get()) return@execute
                    ChatApi.request(url, modelId, secret, prior, text, onOpen = {
                        request.socket = it
                        check(!request.cancelled.get())
                    })
                }
                activity.runOnUiThread {
                    if (request !== active || !isShowing || activity.isDestroyed || activity.isFinishing || target != url) return@runOnUiThread
                    active = null
                    input.isEnabled = true
                    send.text = "发送"
                    result.onSuccess { answer ->
                        history.add(ChatApi.Turn(text, answer))
                        if (history.size > 16) history.removeAt(0)
                        input.text.clear()
                        showChat()
                    }.onFailure { error ->
                        status.text = (error as? ChatApi.ApiError)?.reason ?: "连接失败，请检查网络、证书和 API 设置。"
                    }
                }
            }
        }
    }
}
