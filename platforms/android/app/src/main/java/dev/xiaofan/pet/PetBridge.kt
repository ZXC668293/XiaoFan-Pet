package dev.xiaofan.pet

import android.webkit.JavascriptInterface

interface PetHost {
    fun stateJson(): String
    fun safeAreaJson(): String
    fun setScale(scale: Float)
    fun setPetTransparency(percent: Int)
    fun setAlwaysOnTop(enabled: Boolean)
    fun setDialogues(enabled: Boolean)
    fun setVoiceEnabled(enabled: Boolean)
    fun setMenuY(value: Float)
    fun setSkin(id: String)
    fun setShortIdle(enabled: Boolean)
    fun setDrinkPrompt(enabled: Boolean)
    fun moveOverlayBy(dx: Float, dy: Float)
    fun requestAccessibility()
    fun useOverlayMode()
    fun openOverlaySettings()
    fun pickLocalAudio()
    fun openAppForImport()
    fun openChat(settings: Boolean)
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
    fun setPetTransparency(percent: Int) {
        if (percent in 0..80) host.setPetTransparency(percent)
    }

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
    fun setSkin(id: String) {
        if (Regex("^[a-z0-9_-]{1,32}$").matches(id)) host.setSkin(id)
    }

    @JavascriptInterface
    fun setShortIdle(enabled: Boolean) {
        host.setShortIdle(enabled)
    }

    @JavascriptInterface
    fun setDrinkPrompt(enabled: Boolean) {
        host.setDrinkPrompt(enabled)
    }

    @JavascriptInterface
    fun moveOverlayBy(dx: Float, dy: Float) {
        if (dx.isFinite() && dy.isFinite()) host.moveOverlayBy(dx, dy)
    }

    @JavascriptInterface
    fun requestAccessibility() = host.requestAccessibility()

    @JavascriptInterface
    fun useOverlayMode() = host.useOverlayMode()

    @JavascriptInterface
    fun openOverlaySettings() = host.openOverlaySettings()

    @JavascriptInterface
    fun pickLocalAudio() = host.pickLocalAudio()

    @JavascriptInterface
    fun openAppForImport() = host.openAppForImport()

    @JavascriptInterface
    fun openChat(settings: Boolean) = host.openChat(settings)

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
