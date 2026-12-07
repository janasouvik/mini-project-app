package com.smartroadside.modules

import android.content.Context
import android.content.Intent
import android.location.LocationManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.telephony.TelephonyManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Android-only hardware diagnostics & system settings bridge.
 * Strictly encapsulates Android OS APIs (LocationManager, ConnectivityManager,
 * TelephonyManager, PowerManager, Settings Intents) with zero business logic.
 */
class RoadsideDiagnosticsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("RoadsideDiagnostics")

    AsyncFunction("getDeviceDiagnosticsAsync") {
      val context = appContext.reactContext
        ?: throw IllegalStateException("React context unavailable")

      val locationManager =
        context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
      val isLocationEnabled = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        locationManager?.isLocationEnabled ?: false
      } else {
        (locationManager?.isProviderEnabled(LocationManager.GPS_PROVIDER) == true) ||
          (locationManager?.isProviderEnabled(LocationManager.NETWORK_PROVIDER) == true)
      }
      val gpsProviderEnabled =
        locationManager?.isProviderEnabled(LocationManager.GPS_PROVIDER) ?: false

      val connectivityManager =
        context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
      val activeNetwork = connectivityManager?.activeNetwork
      val capabilities = activeNetwork?.let { connectivityManager.getNetworkCapabilities(it) }
      val hasInternetCapability =
        capabilities?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) ?: false
      val hasValidatedInternet =
        capabilities?.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) ?: false

      val telephonyManager =
        context.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
      val hasCellularSimReady =
        telephonyManager?.simState == TelephonyManager.SIM_STATE_READY
      val isAirplaneModeOn = Settings.Global.getInt(
        context.contentResolver,
        Settings.Global.AIRPLANE_MODE_ON,
        0
      ) != 0

      val powerManager = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
      val ignoringBatteryOptimizations =
        powerManager?.isIgnoringBatteryOptimizations(context.packageName) ?: false

      mapOf(
        "isLocationEnabled" to isLocationEnabled,
        "gpsProviderEnabled" to gpsProviderEnabled,
        "hasInternetCapability" to hasInternetCapability,
        "hasValidatedInternet" to hasValidatedInternet,
        "hasCellularSimReady" to hasCellularSimReady,
        "canAttemptVoiceCall" to (hasCellularSimReady && !isAirplaneModeOn),
        "isAirplaneModeOn" to isAirplaneModeOn,
        "ignoringBatteryOptimizations" to ignoringBatteryOptimizations
      )
    }

    AsyncFunction("openLocationSettingsAsync") {
      val context = appContext.reactContext
        ?: throw IllegalStateException("React context unavailable")
      val intent = Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
      true
    }

    AsyncFunction("openWirelessSettingsAsync") {
      val context = appContext.reactContext
        ?: throw IllegalStateException("React context unavailable")
      val intent = Intent(Settings.ACTION_WIRELESS_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      context.startActivity(intent)
      true
    }
  }
}
