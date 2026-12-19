package com.schmgtportal.uniport

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class UpdateDownloadService : Service() {
  private val executor = Executors.newSingleThreadExecutor()
  private val running = AtomicBoolean(false)
  private val cancelRequested = AtomicBoolean(false)

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val action = intent?.action ?: ACTION_START
    ensureChannel()

    if (action == ACTION_PAUSE || action == ACTION_CANCEL) {
      cancelRequested.set(true)
      running.set(false)
      updateState("paused", 0L, 0L, "Update paused")
      stopForeground(STOP_FOREGROUND_REMOVE)
      stopSelf()
      return START_NOT_STICKY
    }

    val url = intent?.getStringExtra(EXTRA_URL)?.trim().orEmpty()
    val fileName = intent?.getStringExtra(EXTRA_FILENAME)?.trim().orEmpty()
      .ifBlank { "schmgt-uniport-android.apk" }
    val expectedSha256 = intent?.getStringExtra(EXTRA_SHA256)?.trim()?.lowercase().orEmpty()

    val notif = buildNotification("SchMgt UniPort Update", "Preparing download...", -1)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
    } else {
      startForeground(NOTIF_ID, notif)
    }

    if (url.isBlank() || !running.compareAndSet(false, true)) {
      return START_NOT_STICKY
    }

    cancelRequested.set(false)
    executor.submit {
      downloadApk(url, fileName, expectedSha256)
    }
    return START_NOT_STICKY
  }

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        CHANNEL_ID,
        "SchMgt UniPort Updates",
        NotificationManager.IMPORTANCE_LOW
      )
      val mgr = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      mgr.createNotificationChannel(channel)
    }
  }

  private fun buildNotification(title: String, text: String, percent: Int): Notification {
    val openIntent = Intent(this, MainActivity::class.java)
    val pi = PendingIntent.getActivity(
      this,
      10,
      openIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    val builder = NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.stat_sys_download)
      .setContentTitle(title)
      .setContentText(text)
      .setContentIntent(pi)
      .setOnlyAlertOnce(true)
    if (percent in 0..100) {
      builder.setProgress(100, percent, false)
    } else {
      builder.setProgress(0, 0, true)
    }
    return builder.build()
  }

  private fun updateState(stage: String, downloaded: Long, total: Long, message: String) {
    val pct = if (total > 0) ((downloaded * 100) / total).toInt().coerceIn(0, 100) else 0
    val json = JSONObject().apply {
      put("stage", stage)
      put("downloadedBytes", downloaded)
      put("totalBytes", total)
      put("percent", pct)
      put("message", message)
    }
    lastStateJson = json.toString()
  }

  private fun computeSha256Hex(file: File): String {
    val digest = java.security.MessageDigest.getInstance("SHA-256")
    file.inputStream().use { input ->
      val buf = ByteArray(16384)
      var n = input.read(buf)
      while (n != -1) {
        digest.update(buf, 0, n)
        n = input.read(buf)
      }
    }
    return digest.digest().joinToString("") { "%02x".format(it) }
  }

  private fun downloadApk(urlStr: String, fileName: String, expectedSha256: String) {
    val targetFile = File(cacheDir, fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_"))
    var conn: HttpURLConnection? = null
    try {
      updateState("downloading", 0L, 0L, "Downloading SchMgt UniPort APK...")
      val existingBytes = if (targetFile.exists()) targetFile.length() else 0L
      conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
        connectTimeout = 20000
        readTimeout = 30000
        if (existingBytes > 0) {
          setRequestProperty("Range", "bytes=$existingBytes-")
        }
      }
      val status = conn.responseCode
      val isResume = status == HttpURLConnection.HTTP_PARTIAL
      val total = if (isResume) existingBytes + conn.contentLengthLong else conn.contentLengthLong
      var downloaded = if (isResume) existingBytes else 0L

      val mgr = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      FileOutputStream(targetFile, isResume).use { out ->
        conn.inputStream.use { input ->
          val buf = ByteArray(16384)
          var lastNotifTime = 0L
          while (!cancelRequested.get()) {
            val read = input.read(buf)
            if (read == -1) break
            out.write(buf, 0, read)
            downloaded += read
            val now = System.currentTimeMillis()
            if (now - lastNotifTime > 300L) {
              val pct = if (total > 0) ((downloaded * 100) / total).toInt().coerceIn(0, 99) else 0
              updateState("downloading", downloaded, total, "Downloading APK... $pct%")
              mgr.notify(NOTIF_ID, buildNotification("Downloading SchMgt UniPort", "$pct% downloaded", pct))
              lastNotifTime = now
            }
          }
        }
      }

      if (cancelRequested.get()) {
        return
      }

      if (expectedSha256.length == 64) {
        updateState("verifying", downloaded, total, "Verifying APK SHA-256 integrity...")
        val actualSha256 = computeSha256Hex(targetFile)
        if (!actualSha256.equals(expectedSha256, ignoreCase = true)) {
          targetFile.delete()
          throw SecurityException("APK SHA-256 verification failed. Please retry download.")
        }
      }

      updateState("ready", downloaded, total, "Ready to install update")
      val apkUri: Uri = FileProvider.getUriForFile(
        this,
        "$packageName.fileprovider",
        targetFile
      )
      val installIntent = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(apkUri, "application/vnd.android.package-archive")
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION
      }
      startActivity(installIntent)
    } catch (e: Exception) {
      updateState("error", 0L, 0L, e.message ?: "APK update failed")
    } finally {
      conn?.disconnect()
      running.set(false)
      stopForeground(STOP_FOREGROUND_REMOVE)
      stopSelf()
    }
  }

  companion object {
    const val ACTION_START = "com.schmgtportal.uniport.action.START_UPDATE"
    const val ACTION_PAUSE = "com.schmgtportal.uniport.action.PAUSE_UPDATE"
    const val ACTION_CANCEL = "com.schmgtportal.uniport.action.CANCEL_UPDATE"
    const val EXTRA_URL = "url"
    const val EXTRA_FILENAME = "filename"
    const val EXTRA_SHA256 = "expected_sha256"
    private const val CHANNEL_ID = "schmgt_uniport_updates"
    private const val NOTIF_ID = 4102
    @Volatile
    var lastStateJson: String = "{\"stage\":\"idle\",\"downloadedBytes\":0,\"totalBytes\":0,\"percent\":0,\"message\":\"\"}"
  }
}

