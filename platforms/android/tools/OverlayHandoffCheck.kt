package dev.xiaofan.pet

// 直接运行生产交接逻辑，用窗口计数和调用顺序检查中断、重叠及清理。
fun main() {
    val windows = OverlayHandoff()
    var shown: String? = null
    val attached = mutableSetOf<String>()
    var stops = 0
    var removals = 0

    fun host(name: String) = OverlayHandoff.Host(
        show = {
            check(shown == null || shown == name) { "两个悬浮窗同时可见" }
            shown = name
            attached.add(name)
        },
        hide = { if (shown == name) shown = null },
        clear = {
            if (shown == name) shown = null
            if (attached.remove(name)) removals++
        },
        stop = { check(name == "ordinary"); stops++ },
    )

    val ordinary = host("ordinary")
    val first = host("first")
    val next = host("next")
    fun refresh(prefer: Boolean, enabled: Boolean = true, allowed: Boolean = true, foreground: Boolean = false) {
        windows.refresh(windows.plan(enabled, prefer, allowed), foreground)
    }

    windows.attachOrdinary(ordinary)
    refresh(false)
    repeat(5) {
        windows.attachAccessibility(first)
        refresh(false)
        check(shown == "ordinary")
        windows.detach(first)
        refresh(false)
        check(shown == "ordinary" && removals == 0 && stops == 0)
    }

    windows.attachAccessibility(first)
    refresh(true)
    check(shown == "first" && windows.ordinaryReady)
    windows.detach(first)
    refresh(true)
    check(shown == "ordinary")
    windows.attachAccessibility(next)
    refresh(true)
    windows.detach(first) // 上一实例延迟销毁
    refresh(true)
    check(shown == "next" && stops == 0)
    refresh(true, foreground = true)
    windows.detach(next)
    refresh(true, foreground = true)
    check(shown == null)
    refresh(true)
    check(shown == "ordinary")

    for (prefer in listOf(false, true)) {
        windows.attachOrdinary(ordinary)
        windows.attachAccessibility(first)
        refresh(prefer)
        refresh(prefer, enabled = false)
        check(shown == null && attached.isEmpty() && !windows.ordinaryReady)
        windows.detach(first)
        refresh(prefer, enabled = false)
        check(attached.isEmpty())
    }
    check(stops == 2)
    refresh(true)
    check(shown == null) // 无待命服务时不自行启动
    windows.attachOrdinary(ordinary)
    refresh(true)
    refresh(true, allowed = false)
    check(shown == null && attached.isEmpty() && stops == 3)
    println("Overlay handoff PASS")
}
