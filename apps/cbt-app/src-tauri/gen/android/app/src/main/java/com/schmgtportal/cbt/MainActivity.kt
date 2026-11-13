package com.schmgtportal.cbt

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

class MainActivity : TauriActivity() {

  companion object {
    var isExamLocked: Boolean = false
    const val CHANNEL_ID = "cbt_system_notifications"
    const val REQ_POST_NOTIFICATIONS = 1001
  }

  private val backCallback = object : OnBackPressedCallback(true) {
    override fun handleOnBackPressed() {
      if (isExamLocked) {
        Toast.makeText(
          this@MainActivity,
          "Exam in progress: Back navigation is disabled.",
          Toast.LENGTH_SHORT
        ).show()
        // Do not call remove() or super: stay locked in exam
      } else {
        isEnabled = false
        onBackPressedDispatcher.onBackPressed()
        isEnabled = true
      }
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)

    // Keep screen active during CBT testing
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

    // Register hardware & gesture back button interceptor
    onBackPressedDispatcher.addCallback(this, backCallback)

    // Apply immersive sticky mode (hides navigation bar and status bar)
    applyImmersiveMode()

    // Initialize system notification channel & request Android 13+ permission
    createNotificationChannel()
    ensureNotificationPermission()

    // Attach JavaScript bridge to the WebView for anti-cheat & system notifications
    attachBridge()
  }

  private fun createNotificationChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val name = "CBT Assessment Notifications"
      val descriptionText = "Alerts for newly published assessments, retake resets, and graded exam scores"
      val importance = NotificationManager.IMPORTANCE_HIGH
      val channel = NotificationChannel(CHANNEL_ID, name, importance).apply {
        description = descriptionText
        enableVibration(true)
      }
      val notificationManager =
        getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      notificationManager.createNotificationChannel(channel)
    }
  }

  fun ensureNotificationPermission() {
    if (Build.VERSION.SDK_INT >= 33) {
      if (ContextCompat.checkSelfPermission(
          this,
          Manifest.permission.POST_NOTIFICATIONS
        ) != PackageManager.PERMISSION_GRANTED
      ) {
        ActivityCompat.requestPermissions(
          this,
          arrayOf(Manifest.permission.POST_NOTIFICATIONS),
          REQ_POST_NOTIFICATIONS
        )
      }
    }
  }

  fun postSystemNotification(title: String, body: String, tag: String) {
    runOnUiThread {
      try {
        if (Build.VERSION.SDK_INT >= 33 &&
          ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.POST_NOTIFICATIONS
          ) != PackageManager.PERMISSION_GRANTED
        ) {
          return@runOnUiThread
        }

        val intent = Intent(this, MainActivity::class.java).apply {
          flags = Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val pendingFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
          PendingIntent.FLAG_UPDATE_CURRENT
        }
        val pendingIntent = PendingIntent.getActivity(this, tag.hashCode(), intent, pendingFlags)

        val builder = NotificationCompat.Builder(this, CHANNEL_ID)
          .setSmallIcon(R.mipmap.ic_launcher)
          .setContentTitle(title)
          .setContentText(body)
          .setStyle(NotificationCompat.BigTextStyle().bigText(body))
          .setPriority(NotificationCompat.PRIORITY_HIGH)
          .setDefaults(NotificationCompat.DEFAULT_ALL)
          .setContentIntent(pendingIntent)
          .setAutoCancel(true)

        NotificationManagerCompat.from(this).notify(tag.hashCode(), builder.build())
      } catch (_: Exception) {}
    }
  }

  fun applyImmersiveMode() {
    try {
      val windowInsetsController = WindowCompat.getInsetsController(window, window.decorView)
      windowInsetsController.systemBarsBehavior =
        WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
      windowInsetsController.hide(WindowInsetsCompat.Type.systemBars())
    } catch (_: Exception) {}
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus || isExamLocked) {
      applyImmersiveMode()
    }
  }

  override fun onUserLeaveHint() {
    super.onUserLeaveHint()
    if (isExamLocked) {
      // If user attempts to leave or minimize, immediately bring exam back to front
      try {
        val intent = Intent(this, MainActivity::class.java).apply {
          flags = Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        startActivity(intent)
      } catch (_: Exception) {}
    }
  }

  override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
    if (isExamLocked) {
      when (keyCode) {
        KeyEvent.KEYCODE_BACK,
        KeyEvent.KEYCODE_HOME,
        KeyEvent.KEYCODE_APP_SWITCH,
        KeyEvent.KEYCODE_MENU -> {
          Toast.makeText(
            this,
            "Exam in progress: System controls are locked.",
            Toast.LENGTH_SHORT
          ).show()
          return true // Consume and block
        }
      }
    }
    return super.onKeyDown(keyCode, event)
  }

  fun setExamLockState(active: Boolean) {
    isExamLocked = active
    runOnUiThread {
      try {
        if (active) {
          // Lock down device: prevent screenshots, hide system bars, pin screen
          window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
          applyImmersiveMode()
          try {
            startLockTask()
          } catch (_: Exception) {}
        } else {
          // Release lock when assessment ends
          window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
          try {
            stopLockTask()
          } catch (_: Exception) {}
        }
      } catch (_: Exception) {}
    }
  }

  private fun findWebView(view: View): WebView? {
    if (view is WebView) return view
    if (view is ViewGroup) {
      for (i in 0 until view.childCount) {
        val child = findWebView(view.getChildAt(i))
        if (child != null) return child
      }
    }
    return null
  }

  private fun attachBridge() {
    window.decorView.post {
      try {
        val webView = findWebView(window.decorView)
        webView?.let { wv ->
          wv.addJavascriptInterface(AndroidAntiCheatBridge(this), "AndroidAntiCheat")
        }
      } catch (_: Exception) {}
    }
  }
}

class AndroidAntiCheatBridge(private val activity: MainActivity) {
  @JavascriptInterface
  fun setExamActive(active: Boolean) {
    activity.setExamLockState(active)
  }

  @JavascriptInterface
  fun isLocked(): Boolean {
    return MainActivity.isExamLocked
  }

  @JavascriptInterface
  fun requestNotificationPermission() {
    activity.runOnUiThread {
      activity.ensureNotificationPermission()
    }
  }

  @JavascriptInterface
  fun showSystemNotification(title: String, body: String, tag: String) {
    activity.postSystemNotification(title, body, tag)
  }
}
