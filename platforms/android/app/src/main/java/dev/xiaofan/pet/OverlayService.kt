package dev.xiaofan.pet

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.ServiceInfo
import android.content.res.Configuration
import android.os.Build
import android.os.IBinder
import android.view.WindowManager

class OverlayService : Service() {
    private lateinit var prefs: PetPrefs
    private var controller: PetOverlayController? = null
    private var registered = false
    private val prefListener = SharedPreferences.OnSharedPreferenceChangeListener { _, _ ->
        updateVisibility()
    }
    private val visibilityListener: () -> Unit = { updateVisibility() }

    override fun onCreate() {
        super.onCreate()
        prefs = PetPrefs(this)
        createChannel()
        startForegroundCompat(buildNotification())
        prefs.register(prefListener)
        AppVisibility.addListener(visibilityListener)
        registered = true
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (!prefs.petEnabled || !prefs.alwaysOnTop || PetMode.resolve(this, prefs) != PetMode.OVERLAY) {
            stopSelf()
            return START_NOT_STICKY
        }
        updateVisibility()
        return START_STICKY
    }

    private fun updateVisibility() {
        if (!prefs.petEnabled || !prefs.alwaysOnTop || PetMode.resolve(this, prefs) != PetMode.OVERLAY) {
            controller?.hide()
            stopSelf()
            return
        }
        if (AppVisibility.isForeground) {
            controller?.hide()
        } else {
            showOverlay()
        }
    }

    private fun showOverlay() {
        val current = controller ?: run {
            val next = PetOverlayController(
                service = this,
                windowType = WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                windowAlpha = WindowInsetsUtils.overlayAlphaForTouch(this),
            )
            controller = next
            next
        }
        current.show()
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = getSystemService(NotificationManager::class.java) ?: return
        val channel = NotificationChannel(
            CHANNEL_ID,
            "桌宠悬浮",
            NotificationManager.IMPORTANCE_LOW,
        )
        channel.description = "桌宠悬浮服务运行提示"
        channel.setShowBadge(false)
        manager.createNotificationChannel(channel)
    }

    private fun buildNotification(): Notification {
        val launch = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pending = PendingIntent.getActivity(
            this,
            0,
            launch,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        return Notification.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_notify_chat)
            .setContentTitle("小梵桌宠")
            .setContentText("桌宠悬浮服务运行中")
            .setContentIntent(pending)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .build()
    }

    private fun startForegroundCompat(notification: Notification) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE,
            )
        } else {
            startForeground(NOTIFICATION_ID, notification, 0)
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        controller?.onConfigurationChanged(newConfig)
    }

    override fun onDestroy() {
        if (registered) {
            prefs.unregister(prefListener)
            AppVisibility.removeListener(visibilityListener)
            registered = false
        }
        controller?.destroy()
        controller = null
        stopForeground(STOP_FOREGROUND_REMOVE)
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        private const val CHANNEL_ID = "pet_overlay"
        private const val NOTIFICATION_ID = 7321

        fun start(context: Context) {
            val intent = Intent(context, OverlayService::class.java)
            context.startForegroundService(intent)
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, OverlayService::class.java))
        }
    }
}
