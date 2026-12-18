package dev.xiaofan.pet

import android.content.Context

object PetMode {
    const val IN_APP = "inapp"
    const val ACCESSIBILITY = "accessibility"
    const val OVERLAY = "overlay"

    fun resolve(context: Context, prefs: PetPrefs = PetPrefs(context)): String {
        if (!prefs.petEnabled || !prefs.alwaysOnTop) return IN_APP
        if (prefs.useAccessibility && PermissionUtils.isAccessibilityEnabled(context)) {
            return ACCESSIBILITY
        }
        if (PermissionUtils.canDrawOverlays(context)) return OVERLAY
        return IN_APP
    }
}
