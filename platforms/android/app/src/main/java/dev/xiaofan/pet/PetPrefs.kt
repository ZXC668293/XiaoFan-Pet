package dev.xiaofan.pet

import android.content.Context
import android.content.SharedPreferences

class PetPrefs(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences(FILE_NAME, Context.MODE_PRIVATE)

    var scale: Float
        get() = prefs.getFloat(KEY_SCALE, 1f).coerceIn(0.6f, 1.8f)
        set(value) = prefs.edit().putFloat(KEY_SCALE, value.coerceIn(0.6f, 1.8f)).apply()

    var petTransparency: Int
        get() = prefs.getInt(KEY_PET_TRANSPARENCY, 0).takeIf { it in 0..80 } ?: 0
        set(value) {
            if (value in 0..80) prefs.edit().putInt(KEY_PET_TRANSPARENCY, value).apply()
        }

    var alwaysOnTop: Boolean
        get() = prefs.getBoolean(KEY_ALWAYS_ON_TOP, true)
        set(value) = prefs.edit().putBoolean(KEY_ALWAYS_ON_TOP, value).apply()

    var petEnabled: Boolean
        get() = prefs.getBoolean(KEY_PET_ENABLED, true)
        set(value) = prefs.edit().putBoolean(KEY_PET_ENABLED, value).apply()

    var useAccessibility: Boolean
        get() = prefs.getBoolean(KEY_USE_ACCESSIBILITY, false)
        set(value) = prefs.edit().putBoolean(KEY_USE_ACCESSIBILITY, value).apply()

    var voiceEnabled: Boolean
        get() = prefs.getBoolean(KEY_VOICE_ENABLED, false)
        set(value) = prefs.edit().putBoolean(KEY_VOICE_ENABLED, value).apply()

    var dialogues: Boolean
        get() = prefs.getBoolean(KEY_DIALOGUES, true)
        set(value) = prefs.edit().putBoolean(KEY_DIALOGUES, value).apply()

    var menuY: Float
        get() = prefs.getFloat(KEY_MENU_Y, 0.35f).coerceIn(0f, 1f)
        set(value) = prefs.edit().putFloat(KEY_MENU_Y, value.coerceIn(0f, 1f)).apply()

    var firstRunDone: Boolean
        get() = prefs.getBoolean(KEY_FIRST_RUN_DONE, false)
        set(value) = prefs.edit().putBoolean(KEY_FIRST_RUN_DONE, value).apply()

    var awaitingAccessibility: Boolean
        get() = prefs.getBoolean(KEY_AWAITING_ACCESSIBILITY, false)
        set(value) = prefs.edit().putBoolean(KEY_AWAITING_ACCESSIBILITY, value).apply()

    var overlayPrompted: Boolean
        get() = prefs.getBoolean(KEY_OVERLAY_PROMPTED, false)
        set(value) = prefs.edit().putBoolean(KEY_OVERLAY_PROMPTED, value).apply()

    var skin: String
        get() = prefs.getString(KEY_SKIN, "fan") ?: "fan"
        set(value) = prefs.edit().putString(KEY_SKIN, value).apply()

    var shortIdle: Boolean
        get() = prefs.getBoolean(KEY_SHORT_IDLE, true)
        set(value) = prefs.edit().putBoolean(KEY_SHORT_IDLE, value).apply()

    var drinkPrompt: Boolean
        get() = prefs.getBoolean(KEY_DRINK_PROMPT, true)
        set(value) = prefs.edit().putBoolean(KEY_DRINK_PROMPT, value).apply()

    fun register(listener: SharedPreferences.OnSharedPreferenceChangeListener) {
        prefs.registerOnSharedPreferenceChangeListener(listener)
    }

    fun unregister(listener: SharedPreferences.OnSharedPreferenceChangeListener) {
        prefs.unregisterOnSharedPreferenceChangeListener(listener)
    }

    companion object {
        const val FILE_NAME = "xiaofan-pet"
        const val KEY_SCALE = "scale"
        private const val KEY_PET_TRANSPARENCY = "pet_transparency"
        const val KEY_ALWAYS_ON_TOP = "always_on_top"
        const val KEY_PET_ENABLED = "pet_enabled"
        const val KEY_USE_ACCESSIBILITY = "use_accessibility"
        const val KEY_VOICE_ENABLED = "voice_enabled"
        const val KEY_DIALOGUES = "dialogues"
        const val KEY_MENU_Y = "menu_y"
        const val KEY_FIRST_RUN_DONE = "first_run_done"
        const val KEY_AWAITING_ACCESSIBILITY = "awaiting_accessibility"
        const val KEY_OVERLAY_PROMPTED = "overlay_prompted"
        const val KEY_SKIN = "skin"
        const val KEY_SHORT_IDLE = "short_idle"
        const val KEY_DRINK_PROMPT = "drink_prompt"
    }
}
