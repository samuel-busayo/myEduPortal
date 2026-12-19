package com.schmgtportal.uniport

import android.Manifest
import android.annotation.SuppressLint
import android.app.ActivityManager
import android.app.Dialog
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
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
import androidx.core.app.ActivityCompat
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
  @Volatile
  private var pendingOpenTab: String? = null
  private var appWebView: WebView? = null
  private var browserDialog: Dialog? = null
  private val notificationPermissionRequestCode = 9001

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

    UniPortNotificationStore.ensureAlertChannel(this)
    if (UniPortNotificationStore.hasActiveSession(this)) {
      UniPortNotificationStore.scheduleBackgroundJob(this)
    }
    captureNotificationIntent(intent)
    // Mobile app boots in Portrait for Onboarding / Unified Portal / Staff / Parent
    requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    captureNotificationIntent(intent)
  }

  private fun captureNotificationIntent(intent: Intent?) {
    val tab = intent?.getStringExtra(UniPortNotificationStore.EXTRA_OPEN_TAB)?.trim()
    if (!tab.isNullOrBlank()) {
      pendingOpenTab = tab
      appWebView?.let { wv ->
        val safeTab = tab.replace("'", "")
        wv.post {
          wv.evaluateJavascript(
            "window.dispatchEvent(new CustomEvent('uniport:open-notifications',{detail:{tab:'$safeTab'}}));",
            null
          )
        }
      }
    }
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

  private fun ensureNotificationPermissionPrompt() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      if (
        ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) !=
          PackageManager.PERMISSION_GRANTED
      ) {
        ActivityCompat.requestPermissions(
          this,
          arrayOf(Manifest.permission.POST_NOTIFICATIONS),
          notificationPermissionRequestCode
        )
      }
    }
  }

  private fun hasSystemNotificationPermission(): Boolean {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      return ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) ==
        PackageManager.PERMISSION_GRANTED
    }
    return true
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

  private fun dispatchNotification(
    title: String,
    body: String,
    tag: String? = null,
    routeTab: String? = "notifications"
  ) {
    UniPortNotificationStore.postNativeNotification(
      this,
      title,
      body,
      tag,
      routeTab
    )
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
        dispatchNotification(title, body, null, "notifications")
      }
    }

    @JavascriptInterface
    fun showSystemNotification(title: String, body: String, tag: String?, routeTab: String?) {
      runOnUiThread {
        dispatchNotification(title, body, tag, routeTab ?: "notifications")
      }
    }

    @JavascriptInterface
    fun requestNotificationPermission() {
      runOnUiThread {
        ensureNotificationPermissionPrompt()
      }
    }

    @JavascriptInterface
    fun hasNotificationPermission(): Boolean {
      return hasSystemNotificationPermission()
    }
  }

  inner class UniPortNativeBridge {
    @JavascriptInterface
    fun requestNotificationPermission() {
      runOnUiThread {
        ensureNotificationPermissionPrompt()
      }
    }

    @JavascriptInterface
    fun hasNotificationPermission(): Boolean {
      return hasSystemNotificationPermission()
    }

    @JavascriptInterface
    fun showSystemNotification(title: String, body: String, tag: String?, routeTab: String?) {
      runOnUiThread {
        dispatchNotification(title, body, tag, routeTab ?: "notifications")
      }
    }

    @JavascriptInterface
    fun syncNotificationSession(jsonStr: String) {
      UniPortNotificationStore.saveSession(applicationContext, jsonStr)
    }

    @JavascriptInterface
    fun markNotificationIdsSeen(jsonArrayStr: String) {
      UniPortNotificationStore.markSeenIds(applicationContext, jsonArrayStr)
    }

    @JavascriptInterface
    fun clearNotificationSession() {
      UniPortNotificationStore.clearSession(applicationContext)
    }

    @JavascriptInterface
    fun consumePendingOpenTab(): String {
      val tab = pendingOpenTab
      pendingOpenTab = null
      return tab ?: ""
    }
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
      downloadAndInstallApkVerified(url, fileName, null)
    }

    @JavascriptInterface
    fun downloadAndInstallApkVerified(url: String, fileName: String, expectedSha256: String?) {
      val intent = Intent(this@MainActivity, UpdateDownloadService::class.java).apply {
        action = UpdateDownloadService.ACTION_START
        putExtra(UpdateDownloadService.EXTRA_URL, url)
        putExtra(UpdateDownloadService.EXTRA_FILENAME, fileName)
        if (!expectedSha256.isNullOrBlank()) {
          putExtra(UpdateDownloadService.EXTRA_SHA256, expectedSha256.trim())
        }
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

