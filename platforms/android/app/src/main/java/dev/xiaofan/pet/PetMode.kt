package dev.xiaofan.pet

import android.content.Context

object PetMode {
    const val IN_APP = "inapp"
    const val ACCESSIBILITY = "accessibility"
    const val OVERLAY = "overlay"

    fun resolve(context: Context, prefs: PetPrefs = PetPrefs(context)): String {
        if (!prefs.petEnabled || !prefs.alwaysOnTop) return IN_APP
        // 只有等系统真的连上了无障碍服务才用无障碍悬浮。允许列表里仍然有条目，
        // 不代表服务还能用；此时自动回退到只需要一次授权、可跨重开使用的普通悬浮。
        if (prefs.useAccessibility && PetAccessibilityService.connected) {
            return ACCESSIBILITY
        }
        if (PermissionUtils.canDrawOverlays(context)) return OVERLAY
        return IN_APP
    }
}
