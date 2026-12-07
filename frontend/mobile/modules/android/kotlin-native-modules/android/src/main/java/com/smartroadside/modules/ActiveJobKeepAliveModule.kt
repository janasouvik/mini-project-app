package com.smartroadside.modules

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Android-only battery optimization & tracking notification channel helper
 * to keep active mechanic location updates reliable during en-route dispatch.
 */
class ActiveJobKeepAliveModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ActiveJobKeepAlive")

    AsyncFunction("ensureTrackingChannelAsync") {
      val context = appContext.reactContext
        ?: throw IllegalStateException("React context unavailable")

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val manager =
          context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
        val existing = manager?.getNotificationChannel("roadside_tracking")
        if (existing == null && manager != null) {
          val channel = NotificationChannel(
            "roadside_tracking",
            "Active Roadside Job Tracking",
            NotificationManager.IMPORTANCE_LOW
          ).apply {
            description = "Keeps live mechanic location sharing reliable during active roadside jobs"
          }
          manager.createNotificationChannel(channel)
        }
      }
      true
    }

    AsyncFunction("isIgnoringBatteryOptimizationsAsync") {
      val context = appContext.reactContext
        ?: throw IllegalStateException("React context unavailable")
      val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
      pm?.isIgnoringBatteryOptimizations(context.packageName) ?: false
    }

    AsyncFunction("requestIgnoreBatteryOptimizationsAsync") {
      val context = appContext.reactContext
        ?: throw IllegalStateException("React context unavailable")
      val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
        data = Uri.parse("package:${context.packageName}")
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
      true
    }
  }
}
