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
        controller?.hide()
        return super.onUnbind(intent)
    }

    override fun onDestroy() {
        if (registered) {
            prefs.unregister(prefListener)
            AppVisibility.removeListener(visibilityListener)
            registered = false
        }
        controller?.destroy()
        controller = null
        super.onDestroy()
    }
}
