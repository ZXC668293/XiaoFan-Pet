package dev.xiaofan.pet

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.content.res.Configuration
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent

class PetAccessibilityService : AccessibilityService() {
    private var controller: PetOverlayController? = null
    private val host = OverlayHandoff.Host(::showOverlay, { controller?.hide() }, ::clearOverlay)

    private fun clearOverlay() {
        controller?.destroy()
        controller = null
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        PetMode.windows.attachAccessibility(host)
        PetMode.refresh(this)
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

    private fun disconnect() {
        PetMode.windows.detach(host)
        PetMode.refresh(this)
    }

    override fun onUnbind(intent: Intent?): Boolean {
        disconnect()
        return super.onUnbind(intent)
    }

    override fun onDestroy() {
        disconnect()
        super.onDestroy()
    }

    companion object {
        val connected: Boolean get() = PetMode.windows.connected
    }
}
