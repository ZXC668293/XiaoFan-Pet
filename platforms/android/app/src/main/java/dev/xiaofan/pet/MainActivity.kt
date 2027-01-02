package dev.xiaofan.pet

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowInsets
import android.view.WindowManager
import android.webkit.WebView
import android.widget.Toast

class MainActivity : Activity(), PetHost {
    companion object {
        const val EXTRA_OPEN_TAB = "open_tab"
        private const val REQ_PICK_AUDIO = 4103
        internal val launchGuard = MainActivityLaunchGuard()
    }

    private lateinit var prefs: PetPrefs
    private lateinit var webView: WebView
    private val updates by lazy { PetUpdates(this) }
    fun showVersionOptions() = updates.options()
    private val instanceId = launchGuard.allocateInstanceId()
    private var firstResume = true
    private var pickingAudio = false
    private var earlyDuplicateFinish = false
    private var pendingTab: String? = null
    private var chat: PetChatDialog? = null
    @Volatile
    private var safe = PetSafeArea()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val isLauncherIntent =
            intent?.action == Intent.ACTION_MAIN &&
                intent?.hasCategory(Intent.CATEGORY_LAUNCHER) == true
        if (launchGuard.shouldFinishAsDuplicate(
                instanceId = instanceId,
                hasSavedState = savedInstanceState != null,
                isTaskRoot = isTaskRoot,
                isLauncherIntent = isLauncherIntent,
            )
        ) {
            earlyDuplicateFinish = true
            finish()
            return
        }
        if (launchGuard.shouldClearSessionOnCreate(hasSavedState = savedInstanceState != null)) {
            ImportedAudioStore.clearAll(this)
        }
        launchGuard.onAccepted(instanceId)
        prefs = PetPrefs(this)
        setupWindow()
        pendingTab = intent?.getStringExtra(EXTRA_OPEN_TAB)

        safe = WindowInsetsUtils.fromWindowMetrics(this, maximum = false)
        webView = PetWebViewFactory.create(this, this, overlay = false)
        setContentView(webView)
        installInsetsListener()
        webView.post { showOnboardingIfNeeded() }

        if (!prefs.firstRunDone && PermissionUtils.isAccessibilityEnabled(this)) {
            prefs.useAccessibility = true
            prefs.firstRunDone = true
        }
    }

    override fun onNewIntent(intent: Intent?) {
        super.onNewIntent(intent)
        if (intent != null) setIntent(intent)
        val tab = intent?.getStringExtra(EXTRA_OPEN_TAB)
        if (!tab.isNullOrEmpty()) {
            pendingTab = tab
            flushPendingTab()
        }
    }

    private fun flushPendingTab() {
        val tab = pendingTab ?: return
        if (tab == "chat" || tab == "chatSettings") {
            pendingTab = null
            openChat(tab == "chatSettings")
            return
        }
        if (tab != "jukebox") {
            pendingTab = null
            return
        }
        pendingTab = null
        webView.postDelayed({
            if (!isDestroyed) {
                webView.evaluateJavascript("window.__xiaofanOpenTab && window.__xiaofanOpenTab('jukebox')", null)
            }
        }, 250)
    }

    private fun setupWindow() {
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS)
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
        } else {
            window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
                View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = window.decorView.systemUiVisibility and
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR.inv()
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            @Suppress("DEPRECATION")
            window.isNavigationBarContrastEnforced = false
        }
    }

    private fun installInsetsListener() {
        webView.setOnApplyWindowInsetsListener { _, insets: WindowInsets ->
            val next = WindowInsetsUtils.fromInsets(this, insets)
            if (next != safe) {
                safe = next
                syncPage()
            }
            insets
        }
        webView.requestApplyInsets()
    }

    private fun showOnboardingIfNeeded() {
        if (prefs.firstRunDone || isFinishing || isDestroyed) return
        if (PermissionUtils.isAccessibilityEnabled(this)) {
            prefs.useAccessibility = true
            prefs.firstRunDone = true
            syncMode()
            syncPage()
            return
        }
        AlertDialog.Builder(this)
            .setTitle("小梵桌宠·剧场")
            .setMessage("要让小梵悬浮在其他应用上吗？无障碍悬浮可保持角色不透明，不读取屏幕内容。也可以选普通悬浮或只在应用内使用。")
            .setPositiveButton("去设置") { _, _ ->
                prefs.firstRunDone = true
                prefs.useAccessibility = true
                prefs.awaitingAccessibility = true
                syncMode()
                Toast.makeText(this, "请在无障碍设置中开启“小梵桌宠·剧场悬浮服务”", Toast.LENGTH_LONG).show()
                PermissionUtils.openAccessibilitySettings(this)
            }
            .setNegativeButton("其他方式") { _, _ ->
                prefs.firstRunDone = true
                prefs.useAccessibility = false
                prefs.awaitingAccessibility = false
                maybePromptOverlayPermission()
                syncMode()
                syncPage()
            }
            .setCancelable(false)
            .show()
    }

    private fun maybePromptOverlayPermission() {
        if (PermissionUtils.canDrawOverlays(this) || prefs.overlayPrompted) return
        prefs.overlayPrompted = true
        AlertDialog.Builder(this)
            .setTitle("小梵桌宠·剧场")
            .setMessage("普通悬浮需要“显示在其他应用上层”权限。可在设置里调整小梵透明度。也可以只在应用内使用。")
            .setPositiveButton("去设置") { _, _ ->
                PermissionUtils.openOverlaySettings(this)
            }
            .setNegativeButton("仅在应用内") { _, _ ->
                prefs.alwaysOnTop = false
                syncPage()
            }
            .show()
    }

    private fun handleReturningFromSettings() {
        if (!prefs.awaitingAccessibility) return
        prefs.awaitingAccessibility = false
        if (PetAccessibilityService.connected) {
            prefs.useAccessibility = true
            Toast.makeText(this, "无障碍悬浮已就绪", Toast.LENGTH_SHORT).show()
        } else {
            Toast.makeText(this, "无障碍服务尚未连接，当前会使用普通悬浮或应用内模式", Toast.LENGTH_LONG).show()
        }
    }

    private fun syncMode() {
        // 趁应用可见时准备普通服务。无障碍断开时只切换窗口，不从后台启动服务。
        if (PetMode.refresh(this, prefs)) {
            if (PetMode.windows.ordinaryReady) return
            try {
                OverlayService.start(this)
            } catch (_: RuntimeException) {
                Toast.makeText(this, "普通悬浮服务未能启动，请重新打开应用后再试", Toast.LENGTH_LONG).show()
            }
        } else {
            OverlayService.stop(this)
        }
    }

    private fun syncPage() {
        val view = webView
        view.post { PetWebViewFactory.syncPage(view) }
    }

    override fun onResume() {
        super.onResume()
        // Activity 已进入前台后再恢复，避免退出后重新打开时短暂弹出悬浮窗。
        if (firstResume) {
            firstResume = false
            prefs.petEnabled = true
        }
        webView.onResume()
        if (pickingAudio) {
            // Android always invokes onActivityResult before onResume; if still true, recover gracefully.
            pickingAudio = false
            deliverImportJson("""{"ok":false,"cancelled":true}""")
        }
        if (prefs.firstRunDone) updates.check(true)
        handleReturningFromSettings()
        syncMode()
        syncPage()
        flushPendingTab()
    }

    override fun onPause() {
        webView.onPause()
        super.onPause()
    }

    override fun openChat(settings: Boolean) {
        runOnUiThread {
            if (isFinishing || isDestroyed || chat?.isShowing == true) return@runOnUiThread
            chat = PetChatDialog(this) { reply ->
                if (!isDestroyed && !isFinishing) {
                    val text = org.json.JSONObject.quote(reply)
                    webView.evaluateJavascript("window.__xiaofanChatLine?.($text)", null)
                }
            }.also { it.open(settings) }
        }
    }

    override fun onDestroy() {
        chat?.dismiss()
        chat = null
        val clearSession = launchGuard.shouldClearSessionOnDestroy(
            instanceId = instanceId,
            isFinishing = isFinishing,
            earlyDuplicateFinish = earlyDuplicateFinish,
        )
        launchGuard.onDestroyed(instanceId)
        if (clearSession) ImportedAudioStore.clearAll(this)
        super.onDestroy()
        if (::webView.isInitialized) webView.destroy()
    }

    private fun deliverImportJson(json: String) {
        runOnUiThread {
            if (!isDestroyed) {
                webView.evaluateJavascript(
                    "window.__xiaofanImportResult && window.__xiaofanImportResult($json)",
                    null,
                )
            }
        }
    }

    @Suppress("DEPRECATION")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQ_PICK_AUDIO) return
        pickingAudio = false
        if (resultCode != RESULT_OK || data == null) {
            deliverImportJson("""{"ok":false,"cancelled":true}""")
            return
        }
        val uris = mutableListOf<Uri>()
        val clip = data.clipData
        if (clip != null) {
            for (i in 0 until clip.itemCount) {
                clip.getItemAt(i)?.uri?.let { uris.add(it) }
            }
        } else {
            data.data?.let { uris.add(it) }
        }
        if (uris.isEmpty()) {
            deliverImportJson("""{"ok":false,"cancelled":true}""")
            return
        }
        val appCtx = applicationContext
        Thread {
            val resultJson = ImportedAudioStore.importUris(appCtx, uris)
            deliverImportJson(resultJson)
        }.start()
    }

    override fun stateJson(): String = PetState.stateJson(this, prefs, isOverlay = false)

    override fun safeAreaJson(): String = PetState.safeAreaJson(safe)

    override fun setPetTransparency(percent: Int) {
        prefs.petTransparency = percent
    }

    override fun setScale(scale: Float) {
        prefs.scale = scale
    }

    override fun setAlwaysOnTop(enabled: Boolean) {
        prefs.alwaysOnTop = enabled
        runOnUiThread {
            if (!isDestroyed) {
                syncMode()
                syncPage()
            }
        }
    }

    override fun setVoiceEnabled(enabled: Boolean) {
        prefs.voiceEnabled = enabled
    }

    override fun setDialogues(enabled: Boolean) {
        prefs.dialogues = enabled
    }

    override fun setMenuY(value: Float) {
        prefs.menuY = value
    }

    override fun setSkin(id: String) {
        prefs.skin = id
    }

    override fun setShortIdle(enabled: Boolean) {
        prefs.shortIdle = enabled
    }

    override fun setDrinkPrompt(enabled: Boolean) {
        prefs.drinkPrompt = enabled
    }

    override fun moveOverlayBy(dx: Float, dy: Float) = Unit

    override fun requestAccessibility() {
        runOnUiThread {
            if (isDestroyed) return@runOnUiThread
            prefs.useAccessibility = true
            prefs.alwaysOnTop = true
            if (!PetAccessibilityService.connected) {
                syncMode()
                prefs.awaitingAccessibility = true
                PermissionUtils.openAccessibilitySettings(this)
            } else {
                syncMode()
                syncPage()
            }
        }
    }

    override fun useOverlayMode() {
        runOnUiThread {
            if (isDestroyed) return@runOnUiThread
            prefs.awaitingAccessibility = false
            prefs.useAccessibility = false
            prefs.alwaysOnTop = true
            if (!PermissionUtils.canDrawOverlays(this)) {
                PermissionUtils.openOverlaySettings(this)
            }
            syncMode()
            syncPage()
        }
    }

    override fun openOverlaySettings() {
        runOnUiThread {
            if (!isDestroyed) PermissionUtils.openOverlaySettings(this)
        }
    }

    @Suppress("DEPRECATION")
    override fun pickLocalAudio() {
        runOnUiThread {
            if (isDestroyed || isFinishing || pickingAudio) return@runOnUiThread
            val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "audio/*"
                putExtra(
                    Intent.EXTRA_MIME_TYPES,
                    arrayOf(
                        "audio/mpeg",
                        "audio/wav",
                        "audio/x-wav",
                        "audio/ogg",
                        "audio/mp4",
                        "audio/x-m4a",
                        "audio/aac",
                        "audio/flac",
                        "audio/webm",
                    ),
                )
                putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            try {
                pickingAudio = true
                startActivityForResult(intent, REQ_PICK_AUDIO)
            } catch (_: Exception) {
                pickingAudio = false
                deliverImportJson("""{"ok":false,"error":"系统未提供可用的音频文件选择器"}""")
            }
        }
    }

    override fun openAppForImport() {
        pickLocalAudio()
    }

    override fun stopPet() {
        prefs.petEnabled = false
        ImportedAudioStore.clearAll(this)
        runOnUiThread {
            if (isDestroyed) return@runOnUiThread
            OverlayService.stop(this)
            if (launchGuard.shouldRemoveTaskOnStop(isTaskRoot)) finishAndRemoveTask()
            else finish()
        }
    }

    override fun onPetTouch(maskFrame: String, originX: Float, originY: Float, size: Float) = Unit

    override fun onUiTouch(rectsJson: String, fullScreen: Boolean) = Unit
}
