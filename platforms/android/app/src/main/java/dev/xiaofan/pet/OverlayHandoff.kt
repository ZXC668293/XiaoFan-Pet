package dev.xiaofan.pet

// Android 生命周期和偏好回调在主线程串行执行。只有实际连接的实例可以交还窗口。
internal class OverlayHandoff {
    class Host(
        val show: () -> Unit,
        val hide: () -> Unit,
        val clear: () -> Unit,
        val stop: () -> Unit = {},
    )

    enum class Mode(val id: String) {
        IN_APP("inapp"), ACCESSIBILITY("accessibility"), OVERLAY("overlay")
    }

    data class Plan(val mode: Mode, val keepOrdinary: Boolean)

    private var ordinary: Host? = null
    @Volatile private var accessibility: Host? = null
    val connected: Boolean get() = accessibility != null

    val ordinaryReady: Boolean get() = ordinary != null

    fun plan(enabled: Boolean, preferAccessibility: Boolean, allowed: Boolean): Plan {
        val mode = when {
            !enabled -> Mode.IN_APP
            preferAccessibility && connected -> Mode.ACCESSIBILITY
            allowed -> Mode.OVERLAY
            else -> Mode.IN_APP
        }
        return Plan(mode, enabled && allowed)
    }

    fun attachOrdinary(host: Host) {
        if (ordinary !== host) ordinary?.clear()
        ordinary = host
    }

    fun attachAccessibility(host: Host) {
        if (accessibility !== host) accessibility?.clear()
        accessibility = host
    }

    fun detach(host: Host) {
        if (ordinary === host) ordinary = null
        if (accessibility === host) accessibility = null
        host.clear()
    }

    // 服务待命和窗口可见是两件事。先移除旧窗口，再显示新窗口。
    fun refresh(plan: Plan, foreground: Boolean) {
        val target = when (plan.mode) {
            Mode.ACCESSIBILITY -> accessibility
            Mode.OVERLAY -> ordinary
            Mode.IN_APP -> null
        }
        if (accessibility !== target) accessibility?.clear()
        if (ordinary !== target) ordinary?.clear()
        if (!plan.keepOrdinary) {
            val previous = ordinary
            ordinary = null
            previous?.stop()
        }
        if (foreground) target?.hide() else target?.show()
    }
}
