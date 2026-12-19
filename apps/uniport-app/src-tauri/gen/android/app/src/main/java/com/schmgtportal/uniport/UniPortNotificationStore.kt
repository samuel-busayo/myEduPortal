package com.schmgtportal.uniport

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobScheduler
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject

object UniPortNotificationStore {
  const val PREFS_NAME = "schmgt_uniport_bg_notifs"
  const val CHANNEL_ID = "schmgt_uniport_alerts"
  const val EXTRA_OPEN_TAB = "uniport_open_tab"
  const val JOB_ID = 7071
  private const val MAX_SEEN_IDS = 500

  fun ensureAlertChannel(context: Context) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val name = "SchMgt UniPort Alerts"
      val desc = "Announcements, score approvals, exam alerts, report releases, and circulars"
      val importance = NotificationManager.IMPORTANCE_HIGH
      val channel = NotificationChannel(CHANNEL_ID, name, importance).apply {
        description = desc
        enableLights(true)
        enableVibration(true)
      }
      val mgr = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      mgr.createNotificationChannel(channel)
    }
  }

  fun saveSession(context: Context, jsonStr: String) {
    try {
      val obj = JSONObject(jsonStr)
      val userId = obj.optString("userId", "").trim()
      val token = obj.optString("token", "").trim()
      val notificationsUrl = obj.optString("notificationsUrl", "").trim()
      if (userId.isBlank() || token.isBlank() || notificationsUrl.isBlank()) {
        return
      }
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      val existingRaw = prefs.getString("seen_ids_$userId", "[]") ?: "[]"
      val merged = linkedSetOf<String>()
      try {
        val arr = JSONArray(existingRaw)
        for (i in 0 until arr.length()) {
          val id = arr.optString(i, "")
          if (id.isNotBlank()) merged.add(id)
        }
      } catch (_: Exception) {}

      val incomingArr = obj.optJSONArray("seenIds")
      if (incomingArr != null) {
        for (i in 0 until incomingArr.length()) {
          val id = incomingArr.optString(i, "")
          if (id.isNotBlank()) merged.add(id)
        }
      }

      val capped = merged.toList().takeLast(MAX_SEEN_IDS)
      val editor = prefs.edit()
        .putString("active_user_id", userId)
        .putString("active_token", token)
        .putString("active_notifications_url", notificationsUrl)
        .putString("seen_ids_$userId", JSONArray(capped).toString())
        .putBoolean("seeded_$userId", true)
      editor.apply()

      scheduleBackgroundJob(context)
    } catch (_: Exception) {}
  }

  fun markSeenIds(context: Context, jsonArrayStr: String) {
    try {
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      val userId = prefs.getString("active_user_id", "")?.trim().orEmpty()
      if (userId.isBlank()) return
      val arr = JSONArray(jsonArrayStr)
      val ids = mutableListOf<String>()
      for (i in 0 until arr.length()) {
        val v = arr.optString(i, "")
        if (v.isNotBlank()) ids.add(v)
      }
      addSeenIdsForUser(context, userId, ids)
    } catch (_: Exception) {}
  }

  fun addSeenIdsForUser(context: Context, userId: String, newIds: List<String>) {
    if (userId.isBlank() || newIds.isEmpty()) return
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val merged = linkedSetOf<String>()
    try {
      val existingArr = JSONArray(prefs.getString("seen_ids_$userId", "[]") ?: "[]")
      for (i in 0 until existingArr.length()) {
        val v = existingArr.optString(i, "")
        if (v.isNotBlank()) merged.add(v)
      }
    } catch (_: Exception) {}
    for (id in newIds) {
      if (id.isNotBlank()) merged.add(id)
    }
    val capped = merged.toList().takeLast(MAX_SEEN_IDS)
    prefs.edit()
      .putString("seen_ids_$userId", JSONArray(capped).toString())
      .putBoolean("seeded_$userId", true)
      .apply()
  }

  fun getSeenIdsForUser(context: Context, userId: String): Set<String> {
    if (userId.isBlank()) return emptySet()
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val set = mutableSetOf<String>()
    try {
      val arr = JSONArray(prefs.getString("seen_ids_$userId", "[]") ?: "[]")
      for (i in 0 until arr.length()) {
        val v = arr.optString(i, "")
        if (v.isNotBlank()) set.add(v)
      }
    } catch (_: Exception) {}
    return set
  }

  fun clearSession(context: Context) {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    prefs.edit()
      .remove("active_user_id")
      .remove("active_token")
      .remove("active_notifications_url")
      .apply()
    cancelBackgroundJob(context)
  }

  fun hasActiveSession(context: Context): Boolean {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val uid = prefs.getString("active_user_id", "")?.trim().orEmpty()
    val tok = prefs.getString("active_token", "")?.trim().orEmpty()
    val url = prefs.getString("active_notifications_url", "")?.trim().orEmpty()
    return uid.isNotBlank() && tok.isNotBlank() && url.isNotBlank()
  }

  fun scheduleBackgroundJob(context: Context) {
    try {
      val scheduler = context.getSystemService(Context.JOB_SCHEDULER_SERVICE) as? JobScheduler ?: return
      val component = ComponentName(context, UniPortNotificationJobService::class.java)
      val builder = JobInfo.Builder(JOB_ID, component)
        .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
        .setPeriodic(15 * 60 * 1000L)
        .setPersisted(true)

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        builder.setRequiresBatteryNotLow(false)
      }
      scheduler.schedule(builder.build())
    } catch (_: Exception) {}
  }

  fun cancelBackgroundJob(context: Context) {
    try {
      val scheduler = context.getSystemService(Context.JOB_SCHEDULER_SERVICE) as? JobScheduler ?: return
      scheduler.cancel(JOB_ID)
    } catch (_: Exception) {}
  }

  fun postNativeNotification(
    context: Context,
    title: String,
    body: String,
    tag: String? = null,
    routeTab: String? = "notifications"
  ) {
    ensureAlertChannel(context)
    val safeTag = tag?.takeIf { it.isNotBlank() } ?: "uniport_${System.currentTimeMillis()}"
    val safeTab = routeTab?.takeIf { it.isNotBlank() } ?: "notifications"

    val launchIntent = Intent(context, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_NEW_TASK
      putExtra(EXTRA_OPEN_TAB, safeTab)
    }
    val reqCode = safeTag.hashCode()
    val piFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    } else {
      PendingIntent.FLAG_UPDATE_CURRENT
    }
    val pendingIntent = PendingIntent.getActivity(context, reqCode, launchIntent, piFlags)

    val builder = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(R.drawable.ic_stat_uniport)
      .setContentTitle(title.ifBlank { "SchMgt UniPort" })
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setCategory(NotificationCompat.CATEGORY_MESSAGE)
      .setDefaults(NotificationCompat.DEFAULT_ALL)
      .setAutoCancel(true)
      .setContentIntent(pendingIntent)

    try {
      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      val notifId = (safeTag.hashCode() and 0x7fffffff).let { if (it == 0) 1001 else it }
      manager.notify(notifId, builder.build())
    } catch (_: SecurityException) {
      // Android 13+ POST_NOTIFICATIONS not yet granted
    } catch (_: Exception) {}
  }
}

