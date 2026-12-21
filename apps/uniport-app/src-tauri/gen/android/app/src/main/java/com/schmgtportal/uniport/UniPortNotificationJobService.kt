package com.schmgtportal.uniport

import android.app.job.JobParameters
import android.app.job.JobService
import android.content.Context
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class UniPortNotificationJobService : JobService() {
  private val executor = Executors.newSingleThreadExecutor()

  override fun onStartJob(params: JobParameters?): Boolean {
    if (!UniPortNotificationStore.hasActiveSession(applicationContext)) {
      return false
    }

    executor.submit {
      var retryNeeded = false
      try {
        val prefs = applicationContext.getSharedPreferences(
          UniPortNotificationStore.PREFS_NAME,
          Context.MODE_PRIVATE
        )
        val userId = prefs.getString("active_user_id", "")?.trim().orEmpty()
        val token = prefs.getString("active_token", "")?.trim().orEmpty()
        val urlStr = prefs.getString("active_notifications_url", "")?.trim().orEmpty()

        if (userId.isNotBlank() && token.isNotBlank() && urlStr.isNotBlank()) {
          val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 15000
            readTimeout = 15000
            setRequestProperty("Authorization", "Bearer $token")
            setRequestProperty("Accept", "application/json")
          }
          try {
            val code = conn.responseCode
            if (code in 200..299) {
              val bodyStr = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
              val root = JSONObject(bodyStr)
              val list = root.optJSONArray("notifications")
              if (list != null) {
                val seenSet = UniPortNotificationStore.getSeenIdsForUser(applicationContext, userId)
                val isSeeded = prefs.getBoolean("seeded_$userId", false)
                val allIds = mutableListOf<String>()
                val unseenItems = mutableListOf<JSONObject>()

                for (i in 0 until list.length()) {
                  val item = list.optJSONObject(i) ?: continue
                  val id = item.optString("id", "").trim()
                  if (id.isBlank()) continue
                  allIds.add(id)
                  val isRead = item.optBoolean("isRead", false)
                  if (!isRead && !seenSet.contains(id)) {
                    unseenItems.add(item)
                  }
                }

                if (!isSeeded) {
                  UniPortNotificationStore.addSeenIdsForUser(applicationContext, userId, allIds)
                } else if (unseenItems.isNotEmpty()) {
                  val toShow = unseenItems.take(2)
                  for (item in toShow) {
                    val title = item.optString("title", "SchMgt UniPort").trim()
                    val body = item.optString("body", "You have a new portal notification.").trim()
                    val id = item.optString("id", "")
                    val routeTab = item.optString("routeTab", "notifications")
                    UniPortNotificationStore.postNativeNotification(
                      applicationContext,
                      title,
                      body,
                      id,
                      routeTab
                    )
                  }
                  if (unseenItems.size > 2) {
                    val extraCount = unseenItems.size - 2
                    UniPortNotificationStore.postNativeNotification(
                      applicationContext,
                      "SchMgt UniPort",
                      "You have $extraCount more new notification${if (extraCount == 1) "" else "s"}. Tap to view.",
                      "uniport_bg_summary_${System.currentTimeMillis()}",
                      "notifications"
                    )
                  }
                  val newlySeen = unseenItems.mapNotNull { it.optString("id", "").takeIf { id -> id.isNotBlank() } }
                  UniPortNotificationStore.addSeenIdsForUser(applicationContext, userId, newlySeen)
                }
              }
            } else if (code == 401 || code == 403) {
              val errStr = try {
                conn.errorStream?.let { BufferedReader(InputStreamReader(it)).use { br -> br.readText() } } ?: ""
              } catch (_: Exception) {
                ""
              }
              if (
                errStr.contains("ACCOUNT_TERMINATED") ||
                errStr.contains("ACCOUNT_SUSPENDED") ||
                errStr.contains("SESSION_REVOKED")
              ) {
                UniPortNotificationStore.clearSession(applicationContext)
              }
            }
          } finally {
            conn.disconnect()
          }
        }
      } catch (_: Exception) {
        retryNeeded = true
      } finally {
        jobFinished(params, retryNeeded)
      }
    }
    return true
  }

  override fun onStopJob(params: JobParameters?): Boolean {
    return true
  }
}

