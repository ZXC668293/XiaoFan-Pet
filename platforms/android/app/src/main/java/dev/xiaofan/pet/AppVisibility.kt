package dev.xiaofan.pet

import android.app.Activity
import android.app.Application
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
    override fun onCreate() {
        super.onCreate()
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
