import { Alert, Linking } from 'react-native';
import { isValidCoordinates } from '../utils/geo';

export function buildGoogleMapsDirectionsUrl({
  destinationLat,
  destinationLng,
  destinationAddress = '',
  originLat = null,
  originLng = null,
}) {
  const hasDestCoords =
    typeof destinationLat === 'number' &&
    typeof destinationLng === 'number' &&
    isValidCoordinates([destinationLng, destinationLat]);

  const destinationParam = hasDestCoords
    ? `${destinationLat},${destinationLng}`
    : encodeURIComponent(destinationAddress.trim());

  if (!destinationParam) {
    return null;
  }

  let url = `https://www.google.com/maps/dir/?api=1&destination=${destinationParam}&travelmode=driving`;

  const hasOriginCoords =
    typeof originLat === 'number' &&
    typeof originLng === 'number' &&
    isValidCoordinates([originLng, originLat]);

  if (hasOriginCoords) {
    url += `&origin=${originLat},${originLng}`;
  }

  return url;
}

/**
 * Opens Google Maps externally (installed app preferred via Android URL resolution,
 * with automatic browser fallback when Google Maps app is not installed).
 */
export async function openExternalGoogleMaps(params) {
  const url = buildGoogleMapsDirectionsUrl(params);
  if (!url) {
    Alert.alert('Navigation Unavailable', 'Destination coordinates or address are missing.');
    return false;
  }

  try {
    await Linking.openURL(url);
    return true;
  } catch {
    Alert.alert(
      'Unable to Open Navigation',
      'Could not launch Google Maps or a web browser on this device.'
    );
    return false;
  }
}
