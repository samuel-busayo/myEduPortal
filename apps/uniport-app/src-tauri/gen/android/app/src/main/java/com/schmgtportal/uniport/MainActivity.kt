package com.schmgtportal.uniport

import android.annotation.SuppressLint
import android.app.ActivityManager
import android.app.Dialog
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.Window
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.enableEdgeToEdge
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import java.io.File
import java.io.FileOutputStream

class MainActivity : TauriActivity() {
  @Volatile
  private var isExamActive = false
  @Volatile
  private var currentEcosystemOrientation: String = "portrait"
  private var appWebView: WebView? = null
  private var browserDialog: Dialog? = null
  private val notificationChannelId = "schmgt_uniport_alerts"

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      window.attributes.layoutInDisplayCutoutMode =
        WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
    }
    window.decorView.setBackgroundColor(Color.parseColor("#0F172A"))
    applyImmersiveMode()

    findViewById<View>(android.R.id.content)?.let { contentView ->
      ViewCompat.setOnApplyWindowInsetsListener(contentView) { view, insets ->
        val cutout = insets.getInsets(WindowInsetsCompat.Type.displayCutout())
        val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
        view.setPadding(cutout.left, cutout.top, cutout.right, ime.bottom)
        insets
      }
      ViewCompat.requestApplyInsets(contentView)
    }

    createNotificationChannel()
    // Mobile app boots in Portrait for Onboarding / Unified Portal / Staff / Parent
    requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
  }

  private fun applyImmersiveMode() {
    try {
      val controller = WindowCompat.getInsetsController(window, window.decorView)
      controller.systemBarsBehavior =
        WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
      controller.hide(WindowInsetsCompat.Type.systemBars())
    } catch (_: Exception) {}
  }

  override fun onResume() {
    super.onResume()
    applyImmersiveMode()
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus || isExamActive) {
      applyImmersiveMode()
    }
  }

  private fun createNotificationChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val name = "SchMgt UniPort Alerts"
      val desc = "Exam alerts, report releases, sync updates, and announcements"
      val importance = NotificationManager.IMPORTANCE_HIGH
      val channel = NotificationChannel(notificationChannelId, name, importance).apply {
        description = desc
        enableLights(true)
        enableVibration(true)
      }
      val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      manager.createNotificationChannel(channel)
    }
  }

  @SuppressLint("JavascriptInterface")
  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    appWebView = webView
    webView.addJavascriptInterface(AntiCheatBridge(), "AndroidAntiCheatBridge")
    webView.addJavascriptInterface(UniPortNativeBridge(), "SchMgtNative")
  }

  @Deprecated("Deprecated in Java")
  override fun onBackPressed() {
    if (isExamActive) {
      return
    }
    super.onBackPressed()
  }

  override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
    if (isExamActive) {
      if (keyCode == KeyEvent.KEYCODE_BACK || keyCode == KeyEvent.KEYCODE_APP_SWITCH) {
        return true
      }
    }
    return super.onKeyDown(keyCode, event)
  }

  override fun onPause() {
    super.onPause()
    if (isExamActive) {
      val am = getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
        try {
          if (am != null && am.lockTaskModeState == ActivityManager.LOCK_TASK_MODE_NONE) {
            startLockTask()
          }
        } catch (_: Exception) {}
      }
    }
  }

  private fun applyOrientationString(mode: String) {
    currentEcosystemOrientation = mode.lowercase()
    requestedOrientation = when (currentEcosystemOrientation) {
      "landscape" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
      "auto" -> ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
      else -> ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
    }
  }

  private fun dispatchNotification(title: String, body: String) {
    val launchIntent = Intent(this, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    val pendingIntentFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    } else {
      PendingIntent.FLAG_UPDATE_CURRENT
    }
    val pendingIntent = PendingIntent.getActivity(this, 0, launchIntent, pendingIntentFlags)
    val builder = NotificationCompat.Builder(this, notificationChannelId)
      .setSmallIcon(android.R.drawable.ic_dialog_info)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setDefaults(NotificationCompat.DEFAULT_ALL)
      .setAutoCancel(true)
      .setContentIntent(pendingIntent)

    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val id = (System.currentTimeMillis() % 100000).toInt()
    manager.notify(id, builder.build())
  }

  inner class AntiCheatBridge {
    @JavascriptInterface
    fun setExamActive(active: Boolean) {
      isExamActive = active
      runOnUiThread {
        try {
          if (active) {
            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            applyImmersiveMode()
            requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
              try {
                startLockTask()
              } catch (_: Exception) {}
            }
          } else {
            window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
            window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
              try {
                stopLockTask()
              } catch (_: Exception) {}
            }
            applyOrientationString(currentEcosystemOrientation)
          }
        } catch (_: Exception) {}
      }
    }

    @JavascriptInterface
    fun sendExamNotification(title: String, body: String) {
      runOnUiThread {
        dispatchNotification(title, body)
      }
    }
  }

  inner class UniPortNativeBridge {
    @JavascriptInterface
    fun setScreenOrientation(mode: String) {
      runOnUiThread {
        if (!isExamActive) {
          applyOrientationString(mode)
        }
      }
    }

    @JavascriptInterface
    fun openInAppBrowser(url: String, title: String) {
      val trimmed = url.trim()
      if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
        return
      }
      runOnUiThread {
        showPortalDialogBrowser(trimmed, title.ifBlank { "SchMgt Web Portal" })
      }
    }

    @JavascriptInterface
    fun saveBase64ToDownloads(filename: String, mimeType: String, base64Data: String): Boolean {
      return try {
        val raw = if (base64Data.contains(",")) base64Data.substringAfter(",") else base64Data
        val bytes = Base64.decode(raw.trim(), Base64.DEFAULT)
        val cleanName = filename.replace(Regex("[\\\\/:*?\"<>|]"), "_").ifBlank { "document.pdf" }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          val values = ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, cleanName)
            put(MediaStore.Downloads.MIME_TYPE, mimeType.ifBlank { "application/octet-stream" })
            put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/SchMgt UniPort")
          }
          val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
            ?: return false
          contentResolver.openOutputStream(uri)?.use { out ->
            out.write(bytes)
          } ?: return false
        } else {
          @Suppress("DEPRECATION")
          val downloads = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
          val folder = File(downloads, "SchMgt UniPort")
          folder.mkdirs()
          val file = File(folder, cleanName)
          FileOutputStream(file).use { out -> out.write(bytes) }
        }

        runOnUiThread {
          Toast.makeText(this@MainActivity, "Saved to Downloads/SchMgt UniPort/$cleanName", Toast.LENGTH_SHORT).show()
        }
        true
      } catch (e: Exception) {
        false
      }
    }

    @JavascriptInterface
    fun downloadAndInstallApk(url: String, fileName: String) {
      val intent = Intent(this@MainActivity, UpdateDownloadService::class.java).apply {
        action = UpdateDownloadService.ACTION_START
        putExtra(UpdateDownloadService.EXTRA_URL, url)
        putExtra(UpdateDownloadService.EXTRA_FILENAME, fileName)
      }
      ContextCompat.startForegroundService(this@MainActivity, intent)
    }

    @JavascriptInterface
    fun pauseApkUpdateDownload() {
      val intent = Intent(this@MainActivity, UpdateDownloadService::class.java).apply {
        action = UpdateDownloadService.ACTION_PAUSE
      }
      startService(intent)
    }

    @JavascriptInterface
    fun cancelApkUpdateDownload() {
      val intent = Intent(this@MainActivity, UpdateDownloadService::class.java).apply {
        action = UpdateDownloadService.ACTION_CANCEL
      }
      startService(intent)
    }

    @JavascriptInterface
    fun getApkUpdateStateJson(): String {
      return UpdateDownloadService.lastStateJson
    }
  }

  @SuppressLint("SetJavaScriptEnabled")
  private fun showPortalDialogBrowser(initialUrl: String, titleText: String) {
    browserDialog?.dismiss()

    val dialog = Dialog(this, android.R.style.Theme_DeviceDefault_NoActionBar_Fullscreen)
    dialog.requestWindowFeature(Window.FEATURE_NO_TITLE)
    browserDialog = dialog

    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setBackgroundColor(Color.WHITE)
      layoutParams = ViewGroup.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      )
    }

    val topBar = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setBackgroundColor(Color.parseColor("#0F172A"))
      setPadding(16, 16, 16, 16)
    }

    val closeBtn = ImageButton(this).apply {
      setImageResource(android.R.drawable.ic_menu_close_clear_cancel)
      setColorFilter(Color.WHITE)
      setBackgroundColor(Color.TRANSPARENT)
      setOnClickListener { dialog.dismiss() }
    }

    val titleView = TextView(this).apply {
      text = titleText
      setTextColor(Color.WHITE)
      textSize = 15f
      setPadding(24, 0, 24, 0)
      layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
    }

    val progressBar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
      max = 100
      visibility = View.VISIBLE
      layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 8)
    }

    val webView = WebView(this).apply {
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        0,
        1f
      )
      CookieManager.getInstance().setAcceptCookie(true)
      CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)
      settings.javaScriptEnabled = true
      settings.domStorageEnabled = true
      settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
      webChromeClient = object : WebChromeClient() {
        override fun onProgressChanged(view: WebView?, newProgress: Int) {
          progressBar.progress = newProgress
          progressBar.visibility = if (newProgress >= 100) View.GONE else View.VISIBLE
        }
      }
      webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
          val u = request?.url?.toString() ?: return false
          return if (u.startsWith("http://") || u.startsWith("https://")) {
            false
          } else {
            true
          }
        }
        override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
          progressBar.visibility = View.VISIBLE
        }
      }
      loadUrl(initialUrl)
    }

    val refreshBtn = ImageButton(this).apply {
      setImageResource(android.R.drawable.ic_popup_sync)
      setColorFilter(Color.WHITE)
      setBackgroundColor(Color.TRANSPARENT)
      setOnClickListener { webView.reload() }
    }

    topBar.addView(closeBtn)
    topBar.addView(titleView)
    topBar.addView(refreshBtn)
    root.addView(topBar)
    root.addView(progressBar)
    root.addView(webView)

    dialog.setContentView(root)
    dialog.window?.let { dWin ->
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        dWin.attributes.layoutInDisplayCutoutMode =
          WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
      }
      val controller = WindowCompat.getInsetsController(dWin, dWin.decorView)
      controller.systemBarsBehavior =
        WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
      controller.hide(WindowInsetsCompat.Type.systemBars())
    }
    ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
      val cutout = insets.getInsets(WindowInsetsCompat.Type.displayCutout())
      val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
      view.setPadding(cutout.left, cutout.top, cutout.right, ime.bottom)
      insets
    }
    dialog.setOnDismissListener {
      webView.destroy()
    }
    dialog.show()
  }
}

