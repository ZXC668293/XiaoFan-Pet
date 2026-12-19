package dev.xiaofan.pet

import android.content.Context

object PetMode {
    internal val windows = OverlayHandoff()

    private fun plan(context: Context, prefs: PetPrefs) = windows.plan(
        prefs.firstRunDone && prefs.petEnabled && prefs.alwaysOnTop,
        prefs.useAccessibility,
        PermissionUtils.canDrawOverlays(context),
    )

    fun resolve(context: Context, prefs: PetPrefs = PetPrefs(context)): String =
        plan(context, prefs).mode.id

    internal fun refresh(context: Context, prefs: PetPrefs = PetPrefs(context)): Boolean {
        val next = plan(context, prefs)
        windows.refresh(next, AppVisibility.isForeground)
        return next.keepOrdinary
    }
}
