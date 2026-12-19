package dev.xiaofan.pet

import android.app.Activity
import android.app.Application
import android.content.SharedPreferences
import android.os.Bundle
import java.util.concurrent.CopyOnWriteArrayList

object AppVisibility {
    private val listeners = CopyOnWriteArrayList<() -> Unit>()
    private var startedActivities = 0

    val isForeground: Boolean
        get() = startedActivities > 0

    fun addListener(listener: () -> Unit) {
        if (!listeners.contains(listener)) listeners.add(listener)
    }

    fun removeListener(listener: () -> Unit) {
        listeners.remove(listener)
    }

    internal fun onActivityStarted() {
        startedActivities++
        if (startedActivities == 1) notifyListeners()
    }

    internal fun onActivityStopped() {
        if (startedActivities == 0) return
        startedActivities--
        if (startedActivities == 0) notifyListeners()
    }

    private fun notifyListeners() {
        for (listener in listeners) {
            runCatching { listener() }
        }
    }
}

class PetApplication : Application(), Application.ActivityLifecycleCallbacks {
    // SharedPreferences 只弱引用监听器，由 Application 持有，避免两个服务分别抢占窗口。
    private lateinit var prefs: PetPrefs
    private val prefListener = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
        when (key) {
            PetPrefs.KEY_PET_ENABLED, PetPrefs.KEY_ALWAYS_ON_TOP, PetPrefs.KEY_USE_ACCESSIBILITY,
            PetPrefs.KEY_FIRST_RUN_DONE, null -> PetMode.refresh(this, prefs)
        }
    }

    override fun onCreate() {
        super.onCreate()
        prefs = PetPrefs(this)
        prefs.register(prefListener)
        AppVisibility.addListener { PetMode.refresh(this, prefs) }
        registerActivityLifecycleCallbacks(this)
    }

    override fun onActivityStarted(activity: Activity) {
        AppVisibility.onActivityStarted()
    }

    override fun onActivityStopped(activity: Activity) {
        AppVisibility.onActivityStopped()
    }

    override fun onActivityCreated(activity: Activity, savedInstanceState: Bundle?) = Unit

    override fun onActivityResumed(activity: Activity) = Unit

    override fun onActivityPaused(activity: Activity) = Unit

    override fun onActivitySaveInstanceState(activity: Activity, outState: Bundle) = Unit

    override fun onActivityDestroyed(activity: Activity) = Unit
}
