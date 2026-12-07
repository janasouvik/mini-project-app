const isDevRuntime = typeof __DEV__ !== 'undefined' && __DEV__;

const envApiUrl = process.env.EXPO_PUBLIC_API_URL || '';
const envSocketUrl = process.env.EXPO_PUBLIC_SOCKET_URL || '';

const API_URL = envApiUrl || (isDevRuntime ? 'http://10.0.2.2:5001/api' : '');
const SOCKET_URL =
  envSocketUrl ||
  (API_URL ? API_URL.replace(/\/api\/?$/, '') : isDevRuntime ? 'http://10.0.2.2:5001' : '');

const OSM_TILE_URL =
  process.env.EXPO_PUBLIC_OSM_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSRM_ROUTING_URL =
  process.env.EXPO_PUBLIC_OSRM_URL || 'https://router.project-osrm.org/route/v1/driving';

const isLocalhostUrl = (url) =>
  /^https?:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2|192\.168\.|10\.)/i.test(url || '');

export const CONFIG = {
  API_URL,
  SOCKET_URL,
  OSM_TILE_URL,
  OSM_ATTRIBUTION: '© OpenStreetMap contributors',
  OSRM_ROUTING_URL,
  REQUEST_TIMEOUT_MS: 12000,
  APP_NAME: 'Smart Roadside Mechanic',
  IS_PRODUCTION_CONFIG_VALID:
    Boolean(API_URL) && (isDevRuntime || (API_URL.startsWith('https://') && !isLocalhostUrl(API_URL))),
};
