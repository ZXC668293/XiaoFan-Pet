package dev.xiaofan.pet

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.Rect
import android.graphics.drawable.GradientDrawable
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.TextView
import kotlin.math.roundToInt

/**
 * Android 13+ ordinary overlays. A full-display application overlay dims the pet
 * or interferes with touches behind it, even with a custom touchable region.
 * Give the pet and the edge button their own small, touchable windows. Only
 * expand the pet window for an explicit modal UI. No touch forwarding.
 */
internal class PetViewport(
    private val context: Context,
    private val manager: WindowManager,
    private val page: WebView,
    private val prefs: PetPrefs,
    private val layout: WindowManager.LayoutParams,
    private val buttonLayout: WindowManager.LayoutParams,
) {
    private val density = context.resources.displayMetrics.density
    private fun px(value: Float) = (value * density).roundToInt()
    private var screen = manager.maximumWindowMetrics.bounds
    private var insets = PetSafeArea()
    private var dragging = false
    private var buttonAttached = false
    private var lastBounds = Rect()
    val container = FrameLayout(context)
    private val button = TextView(context)

    init {
        // Keep JS coordinates stable while walking, dragging or expanding the menu.
        container.addView(page, FrameLayout.LayoutParams(screen.width(), screen.height(), Gravity.LEFT or Gravity.TOP))
        layout.width = 1
        layout.height = 1
        layout.gravity = Gravity.TOP or Gravity.LEFT
        buttonLayout.width = px(38f)
        buttonLayout.height = px(86f)
        buttonLayout.gravity = Gravity.TOP or Gravity.LEFT
        buttonLayout.title = "XiaoFanMenu"
        button.text = "≡\n菜\n单\n↕"
        button.contentDescription = "打开小梵操作菜单"
        button.gravity = Gravity.CENTER
        button.includeFontPadding = false
        button.setTextSize(TypedValue.COMPLEX_UNIT_DIP, 13f)
        button.setTextColor(Color.parseColor("#ffe9f2"))
        val radius = px(19f).toFloat()
        button.background = GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            intArrayOf(Color.parseColor("#452c60"), Color.parseColor("#2a193d")),
        ).apply {
            cornerRadii = floatArrayOf(radius, radius, 0f, 0f, 0f, 0f, radius, radius)
            setStroke(px(1f), Color.parseColor("#e9a8c2"))
        }
        button.setOnClickListener {
            if (container.isShown) page.evaluateJavascript("window.__xiaofanOpenTab?.('interact')", null)
        }
        enableButtonDrag()
    }

    private fun top() = px(insets.top + 8f)
    private fun bottom() = maxOf(top(), screen.height() - px(insets.bottom + 8f) - buttonLayout.height)

    @SuppressLint("ClickableViewAccessibility")
    private fun enableButtonDrag() {
        var start = 0f
        var y0 = 0
        button.setOnTouchListener { view, event ->
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    dragging = false
                    start = event.rawY
                    y0 = buttonLayout.y
                }
                MotionEvent.ACTION_MOVE -> {
                    val dy = (event.rawY - start).roundToInt()
                    if (kotlin.math.abs(dy) > px(8f)) dragging = true
                    if (dragging && buttonAttached) {
                        buttonLayout.y = (y0 + dy).coerceIn(top(), bottom())
                        runCatching { manager.updateViewLayout(button, buttonLayout) }
                    }
                }
                MotionEvent.ACTION_UP -> {
                    if (dragging) {
                        prefs.menuY = (buttonLayout.y - top()).toFloat() / maxOf(1, bottom() - top())
                    } else view.performClick()
                    dragging = false
                }
                MotionEvent.ACTION_CANCEL -> dragging = false
            }
            true
        }
    }

    fun resize(safe: PetSafeArea) {
        insets = safe
        screen = manager.maximumWindowMetrics.bounds
        val child = page.layoutParams
        if (child.width != screen.width() || child.height != screen.height()) {
            child.width = screen.width()
            child.height = screen.height()
            page.layoutParams = child
        }
        buttonLayout.x = maxOf(0, screen.width() - buttonLayout.width - px(safe.right + 3f))
        buttonLayout.y = top() + ((bottom() - top()) * prefs.menuY).roundToInt()
        if (buttonAttached) runCatching { manager.updateViewLayout(button, buttonLayout) }
    }

    fun show(safe: PetSafeArea) {
        resize(safe)
        if (!buttonAttached) {
            manager.addView(button, buttonLayout)
            buttonAttached = true
        }
        button.visibility = View.VISIBLE
    }

    fun hide() {
        dragging = false
        button.visibility = View.GONE
    }

    fun destroy() {
        hide()
        if (buttonAttached) runCatching { manager.removeViewImmediate(button) }
        buttonAttached = false
        container.removeView(page)
    }

    fun update(bounds: Rect, modal: Boolean) {
        val next = if (modal) Rect(0, 0, screen.width(), screen.height()) else Rect(bounds)
        if (!next.intersect(0, 0, screen.width(), screen.height())) next.set(0, 0, 1, 1)
        if (next != lastBounds) {
            layout.width = next.width()
            layout.height = next.height()
            layout.x = next.left
            layout.y = next.top
            if (runCatching { manager.updateViewLayout(container, layout) }.isFailure) return
            page.translationX = -next.left.toFloat()
            page.translationY = -next.top.toFloat()
            lastBounds = next
        }
        button.visibility = if (modal) View.GONE else View.VISIBLE
    }
}
