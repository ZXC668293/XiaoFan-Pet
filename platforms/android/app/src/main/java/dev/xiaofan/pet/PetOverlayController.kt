package dev.xiaofan.pet

import android.content.Intent
import android.content.res.Configuration
import android.graphics.PixelFormat
import android.graphics.Rect
import android.graphics.Region
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.webkit.WebView
import org.json.JSONArray

class PetOverlayController(
    private val service: android.app.Service,
    private val windowType: Int,
    private val windowAlpha: Float,
) : PetHost {
    private val prefs = PetPrefs(service)
    private val density = service.resources.displayMetrics.density
    private val mainHandler = Handler(Looper.getMainLooper())
    private val windowManager = service.getSystemService(WindowManager::class.java)
    private var webView: WebView? = null
    private var params: WindowManager.LayoutParams? = null
    private var attached = false
    private var visible = false
    private var touchApplyScheduled = false
    private var lastSafe = PetSafeArea()
    @Volatile private var safe = PetSafeArea()
    @Volatile private var petRegion = Region()
    @Volatile private var uiRegion = Region()
    @Volatile private var fullScreenTouch = false

    val isVisible: Boolean
        get() = visible

    fun show() {
        if (visible) return
        ensureView()
        val view = webView ?: return
        if (!attached) {
            val layout = params ?: return
            try {
                val manager = windowManager ?: return
                manager.addView(view, layout)
                attached = true
            } catch (_: RuntimeException) {
                return
            }
        }
        view.visibility = View.VISIBLE
        view.onResume()
        visible = true
        applyTouchRegion()
        syncPage()
    }

    fun hide() {
        if (!visible) return
        visible = false
        webView?.onPause()
        webView?.visibility = View.GONE
        clearTouchRegion()
    }

    fun destroy() {
        visible = false
        val view = webView
        if (view != null) {
            try {
                view.onPause()
            } catch (_: RuntimeException) {
            }
            view.visibility = View.GONE
            runCatching { view.removeJavascriptInterface("xiaofan") }
            if (attached) {
                runCatching { windowManager?.removeViewImmediate(view) }
                attached = false
            }
            runCatching { view.destroy() }
        }
        webView = null
        params = null
    }

    fun onConfigurationChanged(@Suppress("UNUSED_PARAMETER") configuration: Configuration) {
        val next = WindowInsetsUtils.fromWindowMetrics(service, maximum = true)
        updateSafeArea(next)
        if (visible) syncPage()
    }

    private fun ensureView() {
        if (webView != null) return
        safe = WindowInsetsUtils.fromWindowMetrics(service, maximum = true)
        lastSafe = safe
        val view = PetWebViewFactory.create(service, this, overlay = true)
        webView = view
        params = createLayoutParams()
        view.setOnApplyWindowInsetsListener { _, insets ->
            updateSafeArea(WindowInsetsUtils.fromInsets(service, insets))
            insets
        }
    }

    private fun createLayoutParams(): WindowManager.LayoutParams {
        val flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
            WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED or
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
            WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS
        val layout = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            windowType,
            flags,
            PixelFormat.TRANSLUCENT,
        )
        layout.gravity = Gravity.TOP or Gravity.START
        layout.alpha = windowAlpha
        layout.windowAnimations = 0
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            layout.fitInsetsTypes = 0
            layout.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            layout.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        }
        return layout
    }

    private fun updateSafeArea(next: PetSafeArea) {
        if (next == lastSafe) return
        lastSafe = next
        safe = next
        if (visible) syncPage()
    }

    private fun syncPage() {
        val view = webView ?: return
        mainHandler.post { if (webView === view) PetWebViewFactory.syncPage(view) }
    }

    private fun clearTouchRegion() {
        petRegion = Region()
        uiRegion = Region()
        fullScreenTouch = false
        applyTouchRegion()
    }

    private fun applyTouchRegion() {
        val view = webView ?: return
        if (!attached || touchApplyScheduled) return
        touchApplyScheduled = true
        mainHandler.post {
            touchApplyScheduled = false
            val current = webView ?: return@post
            if (!current.isAttachedToWindow) return@post
            val region = if (fullScreenTouch) {
                Region(0, 0, current.width, current.height)
            } else {
                val next = Region(petRegion)
                next.op(uiRegion, Region.Op.UNION)
                next
            }
            current.rootSurfaceControl?.setTouchableRegion(region)
        }
    }

    private fun buildMaskRegion(maskBase64: String, originX: Float, originY: Float, size: Float): Region {
        if (maskBase64.isBlank()) return Region()
        val bytes = try {
            Base64.decode(maskBase64, Base64.DEFAULT)
        } catch (_: IllegalArgumentException) {
            return Region()
        }
        if (bytes.isEmpty()) return Region()
        val region = Region()
        val cell = (size.coerceAtLeast(1f) * density) / 64f
        val left0 = originX * density
        val top0 = originY * density
        val rows = minOf(64, (bytes.size + 7) / 8)
        for (row in 0 until rows) {
            var col = 0
            while (col < 64) {
                if (!maskBit(bytes, row, col)) {
                    col++
                    continue
                }
                val start = col
                while (col < 64 && maskBit(bytes, row, col)) col++
                val left = kotlin.math.floor(left0 + start * cell).toInt()
                val top = kotlin.math.floor(top0 + row * cell).toInt()
                val right = kotlin.math.ceil(left0 + col * cell).toInt()
                val bottom = kotlin.math.ceil(top0 + (row + 1) * cell).toInt()
                region.op(Rect(left, top, right, bottom), Region.Op.UNION)
            }
        }
        return region
    }

    private fun maskBit(bytes: ByteArray, row: Int, col: Int): Boolean {
        val bit = row * 64 + col
        val index = bit ushr 3
        if (index >= bytes.size) return false
        return (bytes[index].toInt() and 0xff and (1 shl (bit and 7))) != 0
    }

    private fun buildUiRegion(rectsJson: String): Region {
        val region = Region()
        if (rectsJson.isBlank()) return region
        try {
            val array = JSONArray(rectsJson)
            for (index in 0 until array.length()) {
                val item = array.optJSONObject(index) ?: continue
                val x = item.optDouble("x", 0.0).toFloat() * density
                val y = item.optDouble("y", 0.0).toFloat() * density
                val width = item.optDouble("w", 0.0).toFloat() * density
                val height = item.optDouble("h", 0.0).toFloat() * density
                if (width <= 0f || height <= 0f) continue
                region.op(
                    Rect(
                        kotlin.math.floor(x).toInt(),
                        kotlin.math.floor(y).toInt(),
                        kotlin.math.ceil(x + width).toInt(),
                        kotlin.math.ceil(y + height).toInt(),
                    ),
                    Region.Op.UNION,
                )
            }
        } catch (_: RuntimeException) {
        }
        return region
    }

    override fun stateJson(): String = PetState.stateJson(service, prefs, isOverlay = true)

    override fun safeAreaJson(): String = PetState.safeAreaJson(safe)

    override fun setScale(scale: Float) {
        prefs.scale = scale
    }

    override fun setAlwaysOnTop(enabled: Boolean) {
        prefs.alwaysOnTop = enabled
    }

    override fun setVoiceEnabled(enabled: Boolean) {
        prefs.voiceEnabled = enabled
    }

    override fun setDialogues(enabled: Boolean) {
        prefs.dialogues = enabled
    }

    override fun setMenuY(value: Float) {
        prefs.menuY = value
    }

    override fun requestAccessibility() {
        mainHandler.post {
            if (!visible) return@post
            prefs.useAccessibility = true
            prefs.alwaysOnTop = true
            if (!PetAccessibilityService.connected) {
                PermissionUtils.openAccessibilitySettings(service)
            }
        }
    }

    override fun useOverlayMode() {
        mainHandler.post {
            if (!visible) return@post
            if (!PermissionUtils.canDrawOverlays(service)) {
                PermissionUtils.openOverlaySettings(service)
                return@post
            }
            val oldUseAccessibility = prefs.useAccessibility
            val oldAlwaysOnTop = prefs.alwaysOnTop
            prefs.useAccessibility = false
            prefs.alwaysOnTop = true
            if (!PetMode.windows.ordinaryReady) {
                val started = runCatching { OverlayService.start(service) }.isSuccess
                if (!started) {
                    prefs.useAccessibility = oldUseAccessibility
                    prefs.alwaysOnTop = oldAlwaysOnTop
                    val intent = Intent(service, MainActivity::class.java).apply {
                        flags = Intent.FLAG_ACTIVITY_NEW_TASK
                    }
                    runCatching { service.startActivity(intent) }
                }
            }
        }
    }

    override fun openOverlaySettings() {
        mainHandler.post { PermissionUtils.openOverlaySettings(service) }
    }

    override fun stopPet() {
        mainHandler.post { prefs.petEnabled = false }
    }

    override fun onPetTouch(maskFrame: String, originX: Float, originY: Float, size: Float) {
        petRegion = buildMaskRegion(maskFrame, originX, originY, size)
        applyTouchRegion()
    }

    override fun onUiTouch(rectsJson: String, fullScreen: Boolean) {
        fullScreenTouch = fullScreen
        uiRegion = if (fullScreen) Region() else buildUiRegion(rectsJson)
        applyTouchRegion()
    }
}
