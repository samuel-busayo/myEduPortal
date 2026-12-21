package com.schmgtportal.uniport

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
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
import android.provider.Settings
import android.util.Base64
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.Window
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.MimeTypeMap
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
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

class MainActivity : TauriActivity() {
  private data class PendingNativeDownload(
    val file: File,
    val filename: String,
    val mimeType: String
  )

  @Volatile
  private var isExamActive = false
  @Volatile
  private var currentEcosystemOrientation: String = "portrait"
  @Volatile
  private var pendingOpenTab: String? = null
  private var appWebView: WebView? = null
  private var browserDialog: Dialog? = null
  private val notificationPermissionRequestCode = 9001
  private val createDocumentRequestCode = 9002
  private val pendingDownloads = ConcurrentHashMap<String, PendingNativeDownload>()
  private var pendingSafTempFile: File? = null
  private var pendingSafDisplayName: String? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    activeInstance = this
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
    activeInstance = this
    applyImmersiveMode()
  }

  override fun onDestroy() {
    if (activeInstance === this) {
      activeInstance = null
    }
    super.onDestroy()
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

  @Deprecated("Deprecated in Java")
  @Suppress("DEPRECATION")
  override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
    super.onActivityResult(requestCode, resultCode, data)
    if (requestCode == createDocumentRequestCode) {
      val tempFile = pendingSafTempFile
      val displayName = pendingSafDisplayName ?: "document"
      pendingSafTempFile = null
      pendingSafDisplayName = null
      if (resultCode == Activity.RESULT_OK && data?.data != null && tempFile != null && tempFile.exists()) {
        try {
          contentResolver.openOutputStream(data.data!!)?.use { out ->
            FileInputStream(tempFile).use { input ->
              input.copyTo(out)
            }
          }
          Toast.makeText(this, "Saved $displayName to chosen device location", Toast.LENGTH_SHORT).show()
        } catch (_: Exception) {
          Toast.makeText(this, "Could not save $displayName to chosen location", Toast.LENGTH_SHORT).show()
        } finally {
          tempFile.delete()
        }
      } else {
        tempFile?.delete()
      }
    }
  }

  private fun resolveCleanMimeType(filename: String, rawMime: String?): String {
    val trimmed = (rawMime ?: "").substringBefore(";").trim().lowercase()
    val ext = filename.substringAfterLast('.', "").lowercase()
    val extMime = when (ext) {
      "pdf" -> "application/pdf"
      "pptx" -> "application/vnd.openxmlformats-officedocument.presentationml.presentation"
      "ppt" -> "application/vnd.ms-powerpoint"
      "docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      "doc" -> "application/msword"
      "xlsx" -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      "xls" -> "application/vnd.ms-excel"
      "csv" -> "text/csv"
      "txt" -> "text/plain"
      "png" -> "image/png"
      "jpg", "jpeg" -> "image/jpeg"
      "webp" -> "image/webp"
      "mp3" -> "audio/mpeg"
      "mp4" -> "video/mp4"
      else -> MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext)
    }
    if (trimmed.isNotBlank() && trimmed != "application/octet-stream" && trimmed.contains("/")) {
      return trimmed
    }
    return extMime ?: "application/octet-stream"
  }

  private fun withUniqueSuffix(cleanName: String): String {
    val dot = cleanName.lastIndexOf('.')
    val stamp = System.currentTimeMillis().toString().takeLast(5)
    return if (dot > 0) {
      "${cleanName.substring(0, dot)}_$stamp${cleanName.substring(dot)}"
    } else {
      "${cleanName}_$stamp"
    }
  }

  private fun writeTempToMediaStore(
    tempFile: File,
    collection: Uri,
    displayName: String,
    mimeType: String,
    relativePath: String?
  ): Boolean {
    var insertedUri: Uri? = null
    return try {
      val values = ContentValues().apply {
        put(MediaStore.MediaColumns.DISPLAY_NAME, displayName)
        put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          if (!relativePath.isNullOrBlank()) {
            put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath)
          }
          put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
      }
      insertedUri = contentResolver.insert(collection, values) ?: return false
      val out = contentResolver.openOutputStream(insertedUri) ?: run {
        try { contentResolver.delete(insertedUri, null, null) } catch (_: Exception) {}
        return false
      }
      out.use { output ->
        FileInputStream(tempFile).use { input ->
          input.copyTo(output)
        }
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val doneValues = ContentValues().apply {
          put(MediaStore.MediaColumns.IS_PENDING, 0)
        }
        contentResolver.update(insertedUri, doneValues, null, null)
      }
      true
    } catch (_: Exception) {
      insertedUri?.let { uri ->
        try { contentResolver.delete(uri, null, null) } catch (_: Exception) {}
      }
      false
    }
  }

  private fun persistTempFileToDownloads(
    tempFile: File,
    filename: String,
    rawMimeType: String?
  ): JSONObject {
    val cleanName = filename.replace(Regex("[\\\\/:*?\"<>|]"), "_").ifBlank { "document.pdf" }
    val cleanMime = resolveCleanMimeType(cleanName, rawMimeType)
    var lastError = ""

    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val subFolder = "${Environment.DIRECTORY_DOWNLOADS}/SchMgt UniPort"
        val candidates = listOf(
          Triple(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cleanName, Pair(cleanMime, subFolder)),
          Triple(MediaStore.Downloads.EXTERNAL_CONTENT_URI, withUniqueSuffix(cleanName), Pair(cleanMime, subFolder)),
          Triple(MediaStore.Downloads.EXTERNAL_CONTENT_URI, withUniqueSuffix(cleanName), Pair("application/octet-stream", subFolder)),
          Triple(MediaStore.Downloads.EXTERNAL_CONTENT_URI, withUniqueSuffix(cleanName), Pair(cleanMime, Environment.DIRECTORY_DOWNLOADS)),
          Triple(MediaStore.Files.getContentUri("external"), withUniqueSuffix(cleanName), Pair(cleanMime, Environment.DIRECTORY_DOWNLOADS))
        )
        for ((uri, nameAttempt, mimeAndPath) in candidates) {
          if (writeTempToMediaStore(tempFile, uri, nameAttempt, mimeAndPath.first, mimeAndPath.second)) {
            val displayFolder = mimeAndPath.second
            runOnUiThread {
              Toast.makeText(this@MainActivity, "Saved to $displayFolder/$nameAttempt", Toast.LENGTH_SHORT).show()
            }
            return JSONObject().apply {
              put("ok", true)
              put("savedPath", "$displayFolder/$nameAttempt")
              put("method", "mediastore")
            }
          }
        }
        lastError = "MediaStore Downloads write rejected"
      } else {
        val hasWritePerm = ContextCompat.checkSelfPermission(
          this,
          Manifest.permission.WRITE_EXTERNAL_STORAGE
        ) == PackageManager.PERMISSION_GRANTED
        if (hasWritePerm) {
          @Suppress("DEPRECATION")
          val downloads = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
          val folder = File(downloads, "SchMgt UniPort")
          if (folder.exists() || folder.mkdirs()) {
            var outFile = File(folder, cleanName)
            if (outFile.exists()) {
              outFile = File(folder, withUniqueSuffix(cleanName))
            }
            FileOutputStream(outFile).use { output ->
              FileInputStream(tempFile).use { input ->
                input.copyTo(output)
              }
            }
            runOnUiThread {
              Toast.makeText(this@MainActivity, "Saved to Downloads/SchMgt UniPort/${outFile.name}", Toast.LENGTH_SHORT).show()
            }
            return JSONObject().apply {
              put("ok", true)
              put("savedPath", "Downloads/SchMgt UniPort/${outFile.name}")
              put("method", "legacy-downloads")
            }
          }
        }
        lastError = "Legacy public Downloads directory unavailable"
      }

      // Universal Storage Access Framework fallback: prompt system Save picker while preserving file bytes cleanly
      val extDir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: filesDir
      val safCopy = File(extDir, "saf_${System.currentTimeMillis()}_$cleanName")
      FileOutputStream(safCopy).use { output ->
        FileInputStream(tempFile).use { input ->
          input.copyTo(output)
        }
      }
      pendingSafTempFile?.delete()
      pendingSafTempFile = safCopy
      pendingSafDisplayName = cleanName
      runOnUiThread {
        try {
          val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = cleanMime
            putExtra(Intent.EXTRA_TITLE, cleanName)
          }
          @Suppress("DEPRECATION")
          startActivityForResult(intent, createDocumentRequestCode)
        } catch (_: Exception) {
          Toast.makeText(this@MainActivity, "Saved app copy: ${safCopy.absolutePath}", Toast.LENGTH_LONG).show()
        }
      }
      return JSONObject().apply {
        put("ok", true)
        put("savedPath", "Device Storage ($cleanName)")
        put("method", "saf-picker")
      }
    } catch (e: Exception) {
      val msg = e.message?.take(140) ?: lastError.ifBlank { "Android storage write failed" }
      return JSONObject().apply {
        put("ok", false)
        put("error", msg)
      }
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
    fun beginNativeDownload(filename: String, mimeType: String): String {
      return try {
        val cleanName = filename.replace(Regex("[\\\\/:*?\"<>|]"), "_").ifBlank { "document.pdf" }
        val transferId = UUID.randomUUID().toString()
        val tempDir = File(cacheDir, "native_downloads")
        tempDir.mkdirs()
        val tempFile = File(tempDir, "$transferId.tmp")
        if (tempFile.exists()) tempFile.delete()
        pendingDownloads[transferId] = PendingNativeDownload(tempFile, cleanName, mimeType)
        transferId
      } catch (_: Exception) {
        ""
      }
    }

    @JavascriptInterface
    fun appendNativeDownloadChunk(transferId: String, base64Chunk: String): Boolean {
      val job = pendingDownloads[transferId] ?: return false
      return try {
        val bytes = Base64.decode(base64Chunk.trim(), Base64.DEFAULT)
        FileOutputStream(job.file, true).use { out ->
          out.write(bytes)
        }
        true
      } catch (_: Exception) {
        false
      }
    }

    @JavascriptInterface
    fun finishNativeDownload(transferId: String): String {
      val job = pendingDownloads.remove(transferId)
        ?: return JSONObject().apply {
          put("ok", false)
          put("error", "Download session expired")
        }.toString()
      return try {
        persistTempFileToDownloads(job.file, job.filename, job.mimeType).toString()
      } finally {
        job.file.delete()
      }
    }

    @JavascriptInterface
    fun saveBase64ToDownloads(filename: String, mimeType: String, base64Data: String): Boolean {
      val tempDir = File(cacheDir, "native_downloads")
      tempDir.mkdirs()
      val tempFile = File(tempDir, "single_${System.currentTimeMillis()}.tmp")
      return try {
        val raw = if (base64Data.contains(",")) base64Data.substringAfter(",") else base64Data
        val bytes = Base64.decode(raw.trim(), Base64.DEFAULT)
        FileOutputStream(tempFile).use { out -> out.write(bytes) }
        val result = persistTempFileToDownloads(tempFile, filename, mimeType)
        result.optBoolean("ok", false)
      } catch (_: Exception) {
        false
      } finally {
        tempFile.delete()
      }
    }

    @JavascriptInterface
    fun canRequestPackageInstalls(): Boolean {
      return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        packageManager.canRequestPackageInstalls()
      } else {
        true
      }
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

    @JavascriptInterface
    fun installDownloadedApk(): Boolean {
      val path = UpdateDownloadService.lastReadyApkPath
      if (path.isBlank()) return false
      return launchApkInstallInternal(path)
    }
  }

  private fun launchApkInstallInternal(apkPath: String): Boolean {
    val file = File(apkPath)
    if (!file.exists()) return false
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !packageManager.canRequestPackageInstalls()) {
      runOnUiThread {
        Toast.makeText(
          this,
          "Enable 'Allow from this source' once, then tap Install Downloaded Update.",
          Toast.LENGTH_LONG
        ).show()
        try {
          val settingsIntent = Intent(
            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.parse("package:$packageName")
          )
          startActivity(settingsIntent)
        } catch (_: Exception) {}
      }
      return false
    }
    return try {
      val apkUri = androidx.core.content.FileProvider.getUriForFile(
        this,
        "$packageName.fileprovider",
        file
      )
      val installIntent = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(apkUri, "application/vnd.android.package-archive")
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION
      }
      runOnUiThread {
        startActivity(installIntent)
      }
      true
    } catch (_: Exception) {
      false
    }
  }

  companion object {
    @Volatile
    private var activeInstance: MainActivity? = null

    fun emitApkUpdateProgress(jsonStr: String) {
      val act = activeInstance ?: return
      val wv = act.appWebView ?: return
      act.runOnUiThread {
        val escaped = JSONObject.quote(jsonStr)
        wv.evaluateJavascript(
          "try{window.dispatchEvent(new CustomEvent('uniport:android-update-progress',{detail:JSON.parse($escaped)}));}catch(e){}",
          null
        )
      }
    }

    fun triggerApkInstallFromForeground(apkPath: String) {
      val act = activeInstance ?: return
      act.launchApkInstallInternal(apkPath)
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

