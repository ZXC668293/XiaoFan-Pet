package dev.xiaofan.pet

import android.app.Activity
import android.app.AlertDialog
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowInsets
import android.view.WindowManager
import android.webkit.WebView
import android.widget.Toast

class MainActivity : Activity(), PetHost {
    private lateinit var prefs: PetPrefs
    private lateinit var webView: WebView
    private val updates by lazy { PetUpdates(this) }
    fun showVersionOptions() = updates.options()
    private var firstResume = true
    @Volatile
    private var safe = PetSafeArea()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = PetPrefs(this)
        setupWindow()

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
            .setMessage("普通悬浮需要“显示在其他应用上层”权限，小梵会略微透明。也可以只在应用内使用。")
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
        if (prefs.firstRunDone) updates.check(true)
        handleReturningFromSettings()
        syncMode()
        syncPage()
    }

    override fun onPause() {
        webView.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        super.onDestroy()
        webView.destroy()
    }

    override fun stateJson(): String = PetState.stateJson(this, prefs, isOverlay = false)

    override fun safeAreaJson(): String = PetState.safeAreaJson(safe)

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

    override fun stopPet() {
        prefs.petEnabled = false
        runOnUiThread {
            if (isDestroyed) return@runOnUiThread
            OverlayService.stop(this)
            finish()
        }
    }

    override fun onPetTouch(maskFrame: String, originX: Float, originY: Float, size: Float) = Unit

    override fun onUiTouch(rectsJson: String, fullScreen: Boolean) = Unit
}
