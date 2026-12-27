package dev.xiaofan.pet

import android.webkit.JavascriptInterface

interface PetHost {
    fun stateJson(): String
    fun safeAreaJson(): String
    fun setScale(scale: Float)
    fun setAlwaysOnTop(enabled: Boolean)
    fun setDialogues(enabled: Boolean)
    fun setVoiceEnabled(enabled: Boolean)
    fun setMenuY(value: Float)
    fun requestAccessibility()
    fun useOverlayMode()
    fun openOverlaySettings()
    fun stopPet()
    fun onPetTouch(maskFrame: String, originX: Float, originY: Float, size: Float)
    fun onUiTouch(rectsJson: String, fullScreen: Boolean)
}

class PetBridge(private val host: PetHost) {
    @JavascriptInterface
    fun versionOptions() {
        val activity = host as? MainActivity ?: return
        activity.runOnUiThread { activity.showVersionOptions() }
    }

    @JavascriptInterface
    fun state(): String = host.stateJson()

    @JavascriptInterface
    fun safeArea(): String = host.safeAreaJson()

    @JavascriptInterface
    fun setScale(scale: Float) {
        if (scale.isFinite()) host.setScale(scale)
    }

    @JavascriptInterface
    fun setAlwaysOnTop(enabled: Boolean) {
        host.setAlwaysOnTop(enabled)
    }

    @JavascriptInterface
    fun setVoiceEnabled(enabled: Boolean) {
        host.setVoiceEnabled(enabled)
    }

    @JavascriptInterface
    fun setDialogues(enabled: Boolean) {
        host.setDialogues(enabled)
    }

    @JavascriptInterface
    fun setMenuY(value: Float) {
        if (value.isFinite()) host.setMenuY(value)
    }

    @JavascriptInterface
    fun requestAccessibility() = host.requestAccessibility()

    @JavascriptInterface
    fun useOverlayMode() = host.useOverlayMode()

    @JavascriptInterface
    fun openOverlaySettings() = host.openOverlaySettings()

    @JavascriptInterface
    fun stopPet() = host.stopPet()

    @JavascriptInterface
    fun setPetTouch(maskFrame: String, originX: Float, originY: Float, size: Float) {
        if (!originX.isFinite() || !originY.isFinite() || !size.isFinite() || size <= 0f) return
        host.onPetTouch(maskFrame, originX, originY, size)
    }

    @JavascriptInterface
    fun setUiTouch(rectsJson: String, fullScreen: Boolean) {
        host.onUiTouch(rectsJson, fullScreen)
    }
}
