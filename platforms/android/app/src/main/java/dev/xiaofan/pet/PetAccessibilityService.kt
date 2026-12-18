package dev.xiaofan.pet

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.content.SharedPreferences
import android.content.res.Configuration
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent

class PetAccessibilityService : AccessibilityService() {
    private lateinit var prefs: PetPrefs
    private var controller: PetOverlayController? = null
    private var registered = false
    private val prefListener = SharedPreferences.OnSharedPreferenceChangeListener { _, _ ->
        updateVisibility()
    }
    private val visibilityListener: () -> Unit = { updateVisibility() }

    override fun onServiceConnected() {
        super.onServiceConnected()
        connected = true
        if (!registered) {
            prefs = PetPrefs(this)
            prefs.register(prefListener)
            AppVisibility.addListener(visibilityListener)
            registered = true
        }
        OverlayService.stop(this)
        updateVisibility()
    }

    private fun updateVisibility() {
        if (!::prefs.isInitialized) return
        val shouldShow = prefs.petEnabled &&
            prefs.alwaysOnTop &&
            prefs.useAccessibility &&
            !AppVisibility.isForeground
        if (shouldShow) showOverlay() else controller?.hide()
    }

    private fun showOverlay() {
        val current = controller ?: run {
            val next = PetOverlayController(
                service = this,
                windowType = WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                windowAlpha = 1f,
            )
            controller = next
            next
        }
        current.show()
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) = Unit

    override fun onInterrupt() = Unit

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        controller?.onConfigurationChanged(newConfig)
    }

    override fun onUnbind(intent: Intent?): Boolean {
        connected = false
        controller?.hide()
        return super.onUnbind(intent)
    }

    override fun onDestroy() {
        connected = false
        if (registered) {
            prefs.unregister(prefListener)
            AppVisibility.removeListener(visibilityListener)
            registered = false
        }
        controller?.destroy()
        controller = null
        super.onDestroy()
    }

    companion object {
        // 只反映系统是否真的把无障碍服务连到了本进程；不能用系统允许列表来代替，
        // 因为 One UI 在应用被回收/强制停止后会把服务标记为 crashed，允许列表仍保留。
        @Volatile
        var connected: Boolean = false
    }
}
