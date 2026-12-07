import * as Location from 'expo-location';
import {
  getDeviceDiagnosticsAsync,
  openLocationSettingsAsync,
  openWirelessSettingsAsync,
} from '../../modules/android/kotlin-native-modules';

export async function getCurrentGpsLocation() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    return {
      granted: false,
      coordinates: null,
      addressText: '',
      error: 'Location permission was denied. You can select or enter a location manually.',
    };
  }

  try {
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    const coordinates = [pos.coords.longitude, pos.coords.latitude];
    let addressText = '';

    try {
      const places = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
      if (places?.[0]) {
        const p = places[0];
        addressText = [p.name, p.street, p.district, p.city, p.region]
          .filter(Boolean)
          .join(', ');
      }
    } catch {
      // Reverse geocoding can fail offline; coordinates still succeed
    }

    return {
      granted: true,
      coordinates,
      addressText:
        addressText || `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`,
      error: null,
    };
  } catch {
    const diagnostics = await getDeviceDiagnosticsAsync().catch(() => null);
    const gpsOff = diagnostics && diagnostics.isLocationEnabled === false;
    return {
      granted: true,
      coordinates: null,
      addressText: '',
      gpsHardwareDisabled: Boolean(gpsOff),
      error: gpsOff
        ? 'Device GPS is turned off. Enable Location Services or pick your spot manually.'
        : 'GPS signal unavailable right now. Please select or enter your location manually.',
    };
  }
}

export async function reverseGeocodeCoordinates(latitude, longitude) {
  try {
    const places = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (places?.[0]) {
      const p = places[0];
      return [p.name, p.street, p.district, p.city, p.region].filter(Boolean).join(', ');
    }
  } catch {
    // Ignore offline geocode failure
  }
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}

export { getDeviceDiagnosticsAsync, openLocationSettingsAsync, openWirelessSettingsAsync };
