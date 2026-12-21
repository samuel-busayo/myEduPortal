package com.schmgtportal.uniport

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.max
import kotlin.math.roundToLong

class UpdateDownloadService : Service() {
  private val executor = Executors.newSingleThreadExecutor()
  private val running = AtomicBoolean(false)
  private val pauseRequested = AtomicBoolean(false)
  private val cancelRequested = AtomicBoolean(false)

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val action = intent?.action ?: ACTION_START
    ensureChannel()

    if (action == ACTION_PAUSE) {
      pauseRequested.set(true)
      updateState(
        stage = "paused",
        downloaded = lastDownloadedBytes,
        total = lastTotalBytes,
        speedBps = 0L,
        etaSecs = 0L,
        filePath = lastReadyApkPath,
        message = "Download paused — tap Resume to continue."
      )
      if (!running.get()) {
        stopForegroundCompat()
        stopSelf()
      }
      return START_NOT_STICKY
    }

    if (action == ACTION_CANCEL) {
      cancelRequested.set(true)
      if (!running.get()) {
        cleanupPartialFiles(lastFileName)
        lastDownloadedBytes = 0L
        lastTotalBytes = 0L
        lastReadyApkPath = ""
        updateState("cancelled", 0L, 0L, 0L, 0L, "", "Download cancelled.")
        stopForegroundCompat()
        stopSelf()
      }
      return START_NOT_STICKY
    }

    val url = intent?.getStringExtra(EXTRA_URL)?.trim().orEmpty()
    val fileName = intent?.getStringExtra(EXTRA_FILENAME)?.trim().orEmpty()
      .ifBlank { "schmgt-uniport-android.apk" }
    val expectedSha256 = intent?.getStringExtra(EXTRA_SHA256)?.trim()?.lowercase().orEmpty()

    val notif = buildNotification("SchMgt UniPort Updates", "Connecting to release server...", -1)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
    } else {
      startForeground(NOTIF_ID, notif)
    }

    if (url.isBlank()) {
      stopForegroundCompat()
      stopSelf()
      return START_NOT_STICKY
    }

    if (!running.compareAndSet(false, true)) {
      return START_NOT_STICKY
    }

    lastFileName = fileName
    pauseRequested.set(false)
    cancelRequested.set(false)
    executor.submit {
      downloadApk(url, fileName, expectedSha256)
    }
    return START_NOT_STICKY
  }

  private fun stopForegroundCompat() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      stopForeground(STOP_FOREGROUND_REMOVE)
    } else {
      @Suppress("DEPRECATION")
      stopForeground(true)
    }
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
    val openIntent = Intent(this, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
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

  private fun cleanupPartialFiles(fileName: String) {
    val updatesDir = File(cacheDir, "updates")
    if (!updatesDir.exists()) return
    val cleanName = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_").ifBlank { "schmgt-uniport-android.apk" }
    val targetFile = File(updatesDir, cleanName)
    val markerFile = File(updatesDir, "$cleanName.url")
    try {
      if (targetFile.exists()) targetFile.delete()
      if (markerFile.exists()) markerFile.delete()
    } catch (_: Exception) {}
  }

  private fun updateState(
    stage: String,
    downloaded: Long,
    total: Long,
    speedBps: Long,
    etaSecs: Long,
    filePath: String,
    message: String
  ) {
    lastDownloadedBytes = downloaded
    lastTotalBytes = total
    val pct = if (total > 0L) ((downloaded * 100L) / total).toInt().coerceIn(0, 100) else 0
    val json = JSONObject().apply {
      put("stage", stage)
      put("downloadedBytes", downloaded)
      put("totalBytes", total)
      put("percent", pct)
      put("speedBytesPerSec", speedBps)
      put("etaSeconds", etaSecs)
      put("filePath", filePath)
      put("message", message)
    }
    val raw = json.toString()
    lastStateJson = raw
    MainActivity.emitApkUpdateProgress(raw)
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

  private fun openResumableConnection(urlStr: String, offset: Long): HttpURLConnection {
    var currentUrl = urlStr
    var hops = 0
    while (hops < 5) {
      val conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
        connectTimeout = 20000
        readTimeout = 30000
        instanceFollowRedirects = false
        setRequestProperty("Accept-Encoding", "identity")
        if (offset > 0L) {
          setRequestProperty("Range", "bytes=$offset-")
        }
      }
      val code = conn.responseCode
      if (code in 300..399) {
        val loc = conn.getHeaderField("Location")
        conn.disconnect()
        if (loc.isNullOrBlank()) throw IllegalStateException("Redirect missing Location header")
        currentUrl = URL(URL(currentUrl), loc).toString()
        hops++
      } else {
        return conn
      }
    }
    throw IllegalStateException("Too many redirects while fetching APK update")
  }

  private fun downloadApk(urlStr: String, fileName: String, expectedSha256: String) {
    val updatesDir = File(cacheDir, "updates").apply { mkdirs() }
    val cleanName = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_")
    val targetFile = File(updatesDir, cleanName)
    val markerFile = File(updatesDir, "$cleanName.url")

    val sameUrl = try {
      markerFile.exists() && markerFile.readText().trim() == urlStr
    } catch (_: Exception) {
      false
    }
    if (!sameUrl) {
      if (targetFile.exists()) targetFile.delete()
      try { markerFile.writeText(urlStr) } catch (_: Exception) {}
    }

    var conn: HttpURLConnection? = null
    try {
      val existingBytes = if (sameUrl && targetFile.exists()) targetFile.length() else 0L
      conn = openResumableConnection(urlStr, existingBytes)
      val status = conn.responseCode

      if (status == 416 && existingBytes > 0L) {
        // Already complete on disk
      } else if (status !in 200..299) {
        throw IllegalStateException("Update server returned HTTP $status")
      }

      val isResume = status == HttpURLConnection.HTTP_PARTIAL
      val contentLen = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) conn.contentLengthLong else conn.contentLength.toLong()
      val total = when {
        status == 416 -> existingBytes
        isResume && contentLen > 0L -> existingBytes + contentLen
        contentLen > 0L -> contentLen
        lastTotalBytes > 0L -> lastTotalBytes
        else -> 0L
      }
      var downloaded = if (isResume || status == 416) existingBytes else 0L

      if (status != 416) {
        updateState("downloading", downloaded, total, 0L, 0L, "", "Downloading SchMgt UniPort APK...")
        val mgr = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        FileOutputStream(targetFile, isResume).use { out ->
          conn.inputStream.use { input ->
            val buf = ByteArray(16384)
            var lastEmit = System.currentTimeMillis()
            var speedAnchorTime = lastEmit
            var speedAnchorBytes = downloaded
            var emaBps = 0.0

            while (!cancelRequested.get() && !pauseRequested.get()) {
              val read = input.read(buf)
              if (read == -1) break
              out.write(buf, 0, read)
              downloaded += read

              val now = System.currentTimeMillis()
              val speedElapsedMs = now - speedAnchorTime
              if (speedElapsedMs >= 350L) {
                val instant = ((downloaded - speedAnchorBytes).toDouble() * 1000.0) / speedElapsedMs.toDouble()
                emaBps = if (emaBps <= 0.0) instant else emaBps * 0.65 + instant * 0.35
                speedAnchorTime = now
                speedAnchorBytes = downloaded
              }

              if (now - lastEmit >= 200L) {
                val bps = max(0L, emaBps.roundToLong())
                val eta = if (total > downloaded && bps > 0L) max(1L, (total - downloaded) / bps) else 0L
                val pct = if (total > 0L) ((downloaded * 100L) / total).toInt().coerceIn(0, 99) else 0
                updateState(
                  "downloading",
                  downloaded,
                  total,
                  bps,
                  eta,
                  "",
                  "Downloading SchMgt UniPort APK..."
                )
                mgr.notify(
                  NOTIF_ID,
                  buildNotification("Downloading SchMgt UniPort", "$pct% downloaded", pct)
                )
                lastEmit = now
              }
            }
          }
        }
      }

      if (cancelRequested.get()) {
        cleanupPartialFiles(fileName)
        lastDownloadedBytes = 0L
        lastTotalBytes = 0L
        lastReadyApkPath = ""
        updateState("cancelled", 0L, 0L, 0L, 0L, "", "Download cancelled.")
        return
      }

      if (pauseRequested.get()) {
        val finalTotal = if (total > 0L) total else lastTotalBytes
        updateState(
          "paused",
          downloaded,
          finalTotal,
          0L,
          0L,
          "",
          "Download paused — tap Resume to continue."
        )
        return
      }

      if (downloaded < 500_000L) {
        cleanupPartialFiles(fileName)
        throw IllegalStateException("Downloaded APK is incomplete ($downloaded bytes).")
      }

      val finalTotal = if (total > 0L) total else downloaded
      updateState("verifying", downloaded, finalTotal, 0L, 0L, "", "Verifying APK SHA-256 checksum...")
      if (expectedSha256.length == 64) {
        val actualSha256 = computeSha256Hex(targetFile)
        if (!actualSha256.equals(expectedSha256, ignoreCase = true)) {
          cleanupPartialFiles(fileName)
          throw SecurityException("APK SHA-256 verification failed. Please retry.")
        }
      }

      try { if (markerFile.exists()) markerFile.delete() } catch (_: Exception) {}
      lastReadyApkPath = targetFile.absolutePath
      updateState(
        "ready",
        downloaded,
        finalTotal,
        0L,
        0L,
        targetFile.absolutePath,
        "Update verified and ready to install."
      )
      MainActivity.triggerApkInstallFromForeground(targetFile.absolutePath)
    } catch (e: Exception) {
      if (!cancelRequested.get() && !pauseRequested.get()) {
        updateState("error", lastDownloadedBytes, lastTotalBytes, 0L, 0L, "", e.message ?: "APK download failed")
      }
    } finally {
      conn?.disconnect()
      running.set(false)
      stopForegroundCompat()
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

    @Volatile var lastDownloadedBytes: Long = 0L
    @Volatile var lastTotalBytes: Long = 0L
    @Volatile var lastReadyApkPath: String = ""
    @Volatile var lastFileName: String = "schmgt-uniport-android.apk"
    @Volatile var lastStateJson: String =
      "{\"stage\":\"idle\",\"downloadedBytes\":0,\"totalBytes\":0,\"percent\":0,\"speedBytesPerSec\":0,\"etaSeconds\":0,\"filePath\":\"\",\"message\":\"\"}"
  }
}

