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
) : PetHost {
    private val prefs = PetPrefs(service)
    private val density = service.resources.displayMetrics.density
    private val mainHandler = Handler(Looper.getMainLooper())
    private val windowManager = service.getSystemService(WindowManager::class.java)
    private val supportsTouchRegion = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
    private val bounded = supportsTouchRegion && windowType == WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    private var viewport: PetViewport? = null
    private var webView: WebView? = null
    private var params: WindowManager.LayoutParams? = null
    private var attached = false
    private var visible = false
    private var touchApplyScheduled = false
    private var lastSafe = PetSafeArea()
    private var compactX = -1
    private var compactY = -1
    private var compactFull = false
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
                manager.addView(viewport?.container ?: view, layout)
                attached = true
            } catch (_: RuntimeException) {
                return
            }
        }
        try {
            viewport?.show(safe)
        } catch (_: RuntimeException) {
            destroy()
            return
        }
        (viewport?.container ?: view).visibility = View.VISIBLE
        view.onResume()
        visible = true
        applyTouchRegion()
        syncPage()
    }

    fun hide() {
        if (!visible) return
        visible = false
        webView?.onPause()
        viewport?.hide()
        (viewport?.container ?: webView)?.visibility = View.GONE
        if (viewport == null) clearTouchRegion()
    }

    fun destroy() {
        visible = false
        val view = webView
        if (view != null) {
            try {
                view.onPause()
            } catch (_: RuntimeException) {
            }
            (viewport?.container ?: view).visibility = View.GONE
            runCatching { view.removeJavascriptInterface("xiaofan") }
            if (attached) {
                runCatching { windowManager?.removeViewImmediate(viewport?.container ?: view) }
                attached = false
            }
            viewport?.destroy()
            viewport = null
            runCatching { view.destroy() }
        }
        webView = null
        params = null
    }

    fun onConfigurationChanged(@Suppress("UNUSED_PARAMETER") configuration: Configuration) {
        val next = WindowInsetsUtils.fromWindowMetrics(service, maximum = true)
        updateSafeArea(next)
        viewport?.resize(next)
        if (!supportsTouchRegion) applyCompactBounds(force = true)
        if (visible) syncPage()
    }

    private fun ensureView() {
        if (webView != null) return
        safe = WindowInsetsUtils.fromWindowMetrics(service, maximum = true)
        lastSafe = safe
        val view = PetWebViewFactory.create(service, this, overlay = true)
        webView = view
        params = createLayoutParams()
        if (bounded) {
            val manager = requireNotNull(windowManager)
            viewport = PetViewport(service, manager, view, prefs, requireNotNull(params), createLayoutParams())
            return
        }
        view.setOnApplyWindowInsetsListener { _, insets ->
            updateSafeArea(WindowInsetsUtils.fromInsets(service, insets))
            insets
        }
    }

    private fun compactSizePx(): Pair<Int, Int> {
        val dm = service.resources.displayMetrics
        val minDim = minOf(dm.widthPixels, dm.heightPixels)
        val basePet = (minDim * 0.42f).coerceAtMost(320f * density)
        val petPx = (basePet * prefs.scale).coerceIn(96f * density, minDim * 0.72f)
        val w = (petPx + 36f * density).toInt()
        val h = (petPx + 128f * density).toInt()
        return w to h
    }

    private fun createLayoutParams(): WindowManager.LayoutParams {
        val flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
            WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED or
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
            WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS
        val width: Int
        val height: Int
        if (supportsTouchRegion) {
            width = WindowManager.LayoutParams.MATCH_PARENT
            height = WindowManager.LayoutParams.MATCH_PARENT
        } else {
            val (cw, ch) = compactSizePx()
            width = cw
            height = ch
        }
        val layout = WindowManager.LayoutParams(
            width,
            height,
            windowType,
            flags,
            PixelFormat.TRANSLUCENT,
        )
        layout.gravity = Gravity.TOP or Gravity.START
        if (!supportsTouchRegion) {
            val dm = service.resources.displayMetrics
            if (compactX < 0 || compactY < 0) {
                compactX = ((dm.widthPixels - width) * 0.5f).toInt().coerceAtLeast(0)
                compactY = (dm.heightPixels - height - (safe.bottom * density).toInt()).coerceAtLeast(0)
            }
            layout.x = compactX
            layout.y = compactY
        }
        // Only #fan fades. The menu, button and dialogues stay fully legible.
        layout.alpha = 1f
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

    // Android 8.0-12 (API 26-32) public-API compact overlay fallback:
    // No hidden reflection, keeps targetSdk=35 intact. Expands to MATCH_PARENT only while menus/dialogs are open.
    private fun applyCompactBounds(force: Boolean = false) {
        if (supportsTouchRegion) return
        val view = webView ?: return
        val layout = params ?: return
        if (!attached || !view.isAttachedToWindow) return
        val wantFull = fullScreenTouch
        val dm = service.resources.displayMetrics
        if (wantFull) {
            if (!force && compactFull) return
            compactFull = true
            layout.width = WindowManager.LayoutParams.MATCH_PARENT
            layout.height = WindowManager.LayoutParams.MATCH_PARENT
            layout.x = 0
            layout.y = 0
        } else {
            val (cw, ch) = compactSizePx()
            val clampedX = compactX.coerceIn(0, (dm.widthPixels - cw).coerceAtLeast(0))
            val clampedY = compactY.coerceIn(0, (dm.heightPixels - ch).coerceAtLeast(0))
            if (!force && !compactFull && layout.width == cw && layout.height == ch && layout.x == clampedX && layout.y == clampedY) {
                return
            }
            compactFull = false
            compactX = clampedX
            compactY = clampedY
            layout.width = cw
            layout.height = ch
            layout.x = compactX
            layout.y = compactY
        }
        runCatching { windowManager?.updateViewLayout(view, layout) }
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
            if (!current.isAttachedToWindow || !visible) return@post
            if (bounded) {
                viewport?.update(uiRegion.bounds, fullScreenTouch)
                return@post
            }
            if (!supportsTouchRegion) {
                applyCompactBounds()
                return@post
            }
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

    // Performance optimization: coalesce 4-row vertical bands to cut JNI Region.op calls by ~75%
    // while keeping tight touch accuracy around the sprite silhouette.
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
        val step = 4
        var row = 0
        while (row < rows) {
            val endRow = minOf(rows, row + step)
            var minCol = 64
            var maxCol = -1
            for (r in row until endRow) {
                for (col in 0 until 64) {
                    if (maskBit(bytes, r, col)) {
                        if (col < minCol) minCol = col
                        if (col > maxCol) maxCol = col
                    }
                }
            }
            if (maxCol >= minCol) {
                val left = kotlin.math.floor(left0 + minCol * cell).toInt()
                val top = kotlin.math.floor(top0 + row * cell).toInt()
                val right = kotlin.math.ceil(left0 + (maxCol + 1) * cell).toInt()
                val bottom = kotlin.math.ceil(top0 + endRow * cell).toInt()
                region.op(Rect(left, top, right, bottom), Region.Op.UNION)
            }
            row += step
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

    override fun stateJson(): String = PetState.stateJson(service, prefs, isOverlay = true, boundedOverlay = bounded)

    override fun safeAreaJson(): String = PetState.safeAreaJson(safe)

    override fun setPetTransparency(percent: Int) {
        prefs.petTransparency = percent
    }

    override fun setScale(scale: Float) {
        prefs.scale = scale
        if (!supportsTouchRegion) mainHandler.post { applyCompactBounds(force = true) }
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

    override fun setSkin(id: String) {
        prefs.skin = id
    }

    override fun setShortIdle(enabled: Boolean) {
        prefs.shortIdle = enabled
    }

    override fun setDrinkPrompt(enabled: Boolean) {
        prefs.drinkPrompt = enabled
    }

    override fun moveOverlayBy(dx: Float, dy: Float) {
        if (supportsTouchRegion) return
        mainHandler.post {
            compactX += Math.round(dx * density)
            compactY += Math.round(dy * density)
            applyCompactBounds()
        }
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
                        flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                            Intent.FLAG_ACTIVITY_CLEAR_TOP or
                            Intent.FLAG_ACTIVITY_SINGLE_TOP
                    }
                    runCatching { service.startActivity(intent) }
                }
            }
        }
    }

    override fun openOverlaySettings() {
        mainHandler.post { PermissionUtils.openOverlaySettings(service) }
    }

    override fun pickLocalAudio() {
        mainHandler.post {
            val view = webView ?: return@post
            view.evaluateJavascript(
                """window.__xiaofanImportResult && window.__xiaofanImportResult({"ok":false,"overlayNeedsApp":true})""",
                null,
            )
        }
    }

    override fun openAppForImport() = openMainTab("jukebox")

    override fun openChat(settings: Boolean) = openMainTab(if (settings) "chatSettings" else "chat")

    private fun openMainTab(tab: String) {
        mainHandler.post {
            if (!visible) return@post
            val intent = Intent(service, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP
                putExtra(MainActivity.EXTRA_OPEN_TAB, tab)
            }
            runCatching { service.startActivity(intent) }
        }
    }

    override fun stopPet() {
        mainHandler.post {
            ImportedAudioStore.clearAll(service)
            prefs.petEnabled = false
        }
    }

    override fun onPetTouch(maskFrame: String, originX: Float, originY: Float, size: Float) {
        if (!supportsTouchRegion || bounded) return
        petRegion = buildMaskRegion(maskFrame, originX, originY, size)
        applyTouchRegion()
    }

    override fun onUiTouch(rectsJson: String, fullScreen: Boolean) {
        fullScreenTouch = fullScreen
        uiRegion = if (fullScreen || !supportsTouchRegion) Region() else buildUiRegion(rectsJson)
        applyTouchRegion()
    }
}
