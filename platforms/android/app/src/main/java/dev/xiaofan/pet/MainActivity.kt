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
    @Volatile
    private var safe = PetSafeArea()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = PetPrefs(this)
        prefs.petEnabled = true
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
            .setTitle("小梵桌宠")
            .setMessage("为了优化着桌宠体验，需要开启无障碍服务，是否设置？")
            .setPositiveButton("是") { _, _ ->
                prefs.firstRunDone = true
                prefs.useAccessibility = true
                prefs.awaitingAccessibility = true
                Toast.makeText(this, "请在无障碍设置中开启“小梵桌宠悬浮服务”", Toast.LENGTH_LONG).show()
                PermissionUtils.openAccessibilitySettings(this)
            }
            .setNegativeButton("否") { _, _ ->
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
            .setTitle("小梵桌宠")
            .setMessage("为了优化着桌宠体验，需要开启“显示在其他应用上层”权限，是否设置？")
            .setPositiveButton("是") { _, _ ->
                PermissionUtils.openOverlaySettings(this)
            }
            .setNegativeButton("否", null)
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
        if (!prefs.firstRunDone) {
            OverlayService.stop(this)
            return
        }
        val mode = PetMode.resolve(this, prefs)
        if (mode == PetMode.OVERLAY) {
            try {
                OverlayService.start(this)
            } catch (_: RuntimeException) {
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
        webView.onResume()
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

    override fun setDialogues(enabled: Boolean) {
        prefs.dialogues = enabled
    }

    override fun setMenuY(value: Float) {
        prefs.menuY = value
    }

    override fun requestAccessibility() {
        runOnUiThread {
            if (isDestroyed) return@runOnUiThread
            prefs.useAccessibility = true
            prefs.alwaysOnTop = true
            if (!PetAccessibilityService.connected) {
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
