import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

const NativeRoadsideDiagnostics =
  Platform.OS === 'android' ? requireOptionalNativeModule('RoadsideDiagnostics') : null;

const NativeActiveJobKeepAlive =
  Platform.OS === 'android' ? requireOptionalNativeModule('ActiveJobKeepAlive') : null;

export function isNativeDiagnosticsAvailable() {
  return Boolean(NativeRoadsideDiagnostics);
}

export async function getDeviceDiagnosticsAsync() {
  if (!NativeRoadsideDiagnostics) return null;
  return NativeRoadsideDiagnostics.getDeviceDiagnosticsAsync();
}

export async function openLocationSettingsAsync() {
  if (!NativeRoadsideDiagnostics) return false;
  return NativeRoadsideDiagnostics.openLocationSettingsAsync();
}

export async function openWirelessSettingsAsync() {
  if (!NativeRoadsideDiagnostics) return false;
  return NativeRoadsideDiagnostics.openWirelessSettingsAsync();
}

export async function ensureTrackingChannelAsync() {
  if (!NativeActiveJobKeepAlive) return false;
  return NativeActiveJobKeepAlive.ensureTrackingChannelAsync();
}

export async function isIgnoringBatteryOptimizationsAsync() {
  if (!NativeActiveJobKeepAlive) return true;
  return NativeActiveJobKeepAlive.isIgnoringBatteryOptimizationsAsync();
}

export async function requestIgnoreBatteryOptimizationsAsync() {
  if (!NativeActiveJobKeepAlive) return false;
  return NativeActiveJobKeepAlive.requestIgnoreBatteryOptimizationsAsync();
}
