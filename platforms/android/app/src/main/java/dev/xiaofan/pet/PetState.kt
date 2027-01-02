package dev.xiaofan.pet

import android.content.Context
import android.hardware.input.InputManager
import android.os.Build
import android.view.WindowInsets
import android.view.WindowManager
import org.json.JSONObject

data class PetSafeArea(
    val top: Float = 0f,
    val right: Float = 0f,
    val bottom: Float = 0f,
    val left: Float = 0f,
)

object PetState {
    fun stateJson(context: Context, prefs: PetPrefs, isOverlay: Boolean): String {
        return JSONObject()
            .put("mode", PetMode.resolve(context, prefs))
            .put("isOverlay", isOverlay)
            .put("compactOverlay", isOverlay && Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU)
            .put("scale", prefs.scale.toDouble())
            .put("petTransparency", prefs.petTransparency)
            .put("alwaysOnTop", prefs.alwaysOnTop)
            .put("dialogues", prefs.dialogues)
            .put("voiceEnabled", prefs.voiceEnabled)
            .put("skin", prefs.skin)
            .put("shortIdle", prefs.shortIdle)
            .put("drinkPrompt", prefs.drinkPrompt)
            .put("menuY", prefs.menuY.toDouble())
            .put("accessibilityEnabled", PermissionUtils.isAccessibilityEnabled(context))
            .put("useAccessibility", prefs.useAccessibility)
            .put("overlayAllowed", PermissionUtils.canDrawOverlays(context))
            .put("petEnabled", prefs.petEnabled)
            .toString()
    }

    fun safeAreaJson(safe: PetSafeArea): String {
        return JSONObject()
            .put("top", safe.top.toDouble())
            .put("right", safe.right.toDouble())
            .put("bottom", safe.bottom.toDouble())
            .put("left", safe.left.toDouble())
            .toString()
    }
}

object WindowInsetsUtils {
    fun fromInsets(context: Context, insets: WindowInsets): PetSafeArea {
        val density = context.resources.displayMetrics.density.coerceAtLeast(1f)
        var top = 0
        var right = 0
        var bottom = 0
        var left = 0
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val bars = insets.getInsets(
                WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout(),
            )
            top = bars.top
            right = bars.right
            bottom = bars.bottom
            left = bars.left
        } else {
            top = insets.systemWindowInsetTop
            right = insets.systemWindowInsetRight
            bottom = insets.systemWindowInsetBottom
            left = insets.systemWindowInsetLeft
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                val cutout = insets.displayCutout
                if (cutout != null) {
                    top = maxOf(top, cutout.safeInsetTop)
                    right = maxOf(right, cutout.safeInsetRight)
                    bottom = maxOf(bottom, cutout.safeInsetBottom)
                    left = maxOf(left, cutout.safeInsetLeft)
                }
            }
        }
        return PetSafeArea(
            top = top / density,
            right = right / density,
            bottom = bottom / density,
            left = left / density,
        )
    }

    fun fromWindowMetrics(context: Context, maximum: Boolean): PetSafeArea {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return PetSafeArea()
        val manager = context.getSystemService(WindowManager::class.java) ?: return PetSafeArea()
        val metrics = if (maximum) manager.maximumWindowMetrics else manager.currentWindowMetrics
        return fromInsets(context, metrics.windowInsets)
    }

    fun overlayAlphaForTouch(context: Context): Float {
        var limit = 0.8f
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val input = context.getSystemService(Context.INPUT_SERVICE) as? InputManager
            if (input != null) {
                limit = input.maximumObscuringOpacityForTouch
            }
        }
        limit = limit.coerceIn(0.1f, 1f)
        return if (limit >= 1f) 1f else (limit - 0.01f).coerceAtLeast(0.1f)
    }
}
