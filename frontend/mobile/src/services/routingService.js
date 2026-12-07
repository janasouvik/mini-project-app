import axios from 'axios';
import { CONFIG } from '../constants/config';
import { isValidCoordinates } from '../utils/geo';

/**
 * Fetches a driving route from the configured OSRM routing provider.
 * Never fabricates a route if routing fails or coordinates are invalid.
 * Coordinates inputs follow GeoJSON order: [longitude, latitude].
 */
export async function fetchDrivingRoute(originCoords, destinationCoords) {
  if (!isValidCoordinates(originCoords) || !isValidCoordinates(destinationCoords)) {
    return {
      available: false,
      coordinates: [],
      distanceKm: null,
      durationMinutes: null,
      error: 'Valid origin and destination coordinates are required for routing.',
    };
  }

  const [lng1, lat1] = originCoords;
  const [lng2, lat2] = destinationCoords;
  const url = `${CONFIG.OSRM_ROUTING_URL}/${lng1},${lat1};${lng2},${lat2}?overview=full&geometries=geojson`;

  try {
    const res = await axios.get(url, { timeout: 8000 });
    const route = res.data?.routes?.[0];
    const geoCoords = route?.geometry?.coordinates;

    if (res.data?.code !== 'Ok' || !Array.isArray(geoCoords) || geoCoords.length < 2) {
      return {
        available: false,
        coordinates: [],
        distanceKm: null,
        durationMinutes: null,
        error: 'No driving route returned by routing provider.',
      };
    }

    // Convert GeoJSON [lng, lat] to Leaflet [lat, lng]
    const leafletCoords = geoCoords.map(([lng, lat]) => [lat, lng]);
    const distanceKm = Number(((route.distance || 0) / 1000).toFixed(2));
    const durationMinutes = Math.max(1, Math.round((route.duration || 0) / 60));

    return {
      available: true,
      coordinates: leafletCoords,
      distanceKm,
      durationMinutes,
      error: null,
    };
  } catch {
    return {
      available: false,
      coordinates: [],
      distanceKm: null,
      durationMinutes: null,
      error: 'Routing service unavailable right now.',
    };
  }
}
