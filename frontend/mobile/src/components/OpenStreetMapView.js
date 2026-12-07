import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Button, Text } from 'react-native-paper';
import { COLORS, SPACING } from '../constants/theme';
import { CONFIG } from '../constants/config';

function buildLeafletHtml({ initialLat, initialLng, zoom, tileUrl, attribution, selectable }) {
  const safeTileUrl = JSON.stringify(tileUrl);
  const safeAttr = JSON.stringify(attribution);

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #e2e8f0; }
    .popup-btn {
      margin-top: 6px; padding: 6px 10px; border: none; border-radius: 6px;
      background: #1D4ED8; color: #fff; font-weight: 600; font-size: 12px; cursor: pointer;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    (function () {
      function send(payload) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(payload));
        }
      }

      if (typeof L === 'undefined') {
        send({ type: 'MAP_LOAD_ERROR', message: 'Leaflet library could not load (check internet connection).' });
        return;
      }

      var map = L.map('map', { zoomControl: true }).setView([${initialLat}, ${initialLng}], ${zoom});
      var tileLayer = L.tileLayer(${safeTileUrl}, {
        maxZoom: 19,
        attribution: ${safeAttr}
      });

      var tileErrorReported = false;
      tileLayer.on('tileerror', function () {
        if (!tileErrorReported) {
          tileErrorReported = true;
          send({ type: 'TILE_ERROR', message: 'OpenStreetMap tiles could not be loaded.' });
        }
      });
      tileLayer.addTo(map);

      var markersLayer = L.layerGroup().addTo(map);
      var routeLayer = L.layerGroup().addTo(map);
      var selectablePin = null;

      function colorToHex(colorName) {
        if (colorName === 'red' || colorName === 'danger') return '#DC2626';
        if (colorName === 'green' || colorName === 'success') return '#15803D';
        if (colorName === 'amber' || colorName === 'warning') return '#D97706';
        return '#1D4ED8';
      }

      function escapeHtml(str) {
        return String(str || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      }

      window.selectMarker = function (markerId) {
        send({ type: 'MARKER_PRESS', markerId: markerId });
      };

      window.updateMapState = function (state) {
        if (!state) return;

        markersLayer.clearLayers();
        routeLayer.clearLayers();

        if (Array.isArray(state.routeCoordinates) && state.routeCoordinates.length > 1) {
          var line = L.polyline(state.routeCoordinates, {
            color: '#1D4ED8',
            weight: 5,
            opacity: 0.85
          }).addTo(routeLayer);
          if (state.fitBounds) {
            map.fitBounds(line.getBounds(), { padding: [36, 36] });
          }
        }

        var boundsPoints = [];
        (state.markers || []).forEach(function (m) {
          if (typeof m.latitude !== 'number' || typeof m.longitude !== 'number') return;
          boundsPoints.push([m.latitude, m.longitude]);
          var hex = colorToHex(m.color);
          var marker = L.circleMarker([m.latitude, m.longitude], {
            radius: m.isPrimary ? 10 : 8,
            color: '#ffffff',
            weight: 2,
            fillColor: hex,
            fillOpacity: 0.95
          });

          if (m.draggable && ${selectable ? 'true' : 'false'}) {
            selectablePin = L.marker([m.latitude, m.longitude], { draggable: true }).addTo(markersLayer);
            selectablePin.on('dragend', function (evt) {
              var pos = evt.target.getLatLng();
              send({ type: 'LOCATION_SELECT', latitude: pos.lat, longitude: pos.lng });
            });
            if (m.title) selectablePin.bindPopup('<b>' + escapeHtml(m.title) + '</b>');
            return;
          }

          var popupHtml = '<b>' + escapeHtml(m.title || 'Location') + '</b>';
          if (m.description) {
            popupHtml += '<br/><span>' + escapeHtml(m.description) + '</span>';
          }
          if (m.clickable) {
            popupHtml += '<br/><button class="popup-btn" onclick="window.selectMarker(\\'' + escapeHtml(m.id) + '\\')">View Details</button>';
          }
          marker.bindPopup(popupHtml);
          marker.addTo(markersLayer);
        });

        if (state.recenter && typeof state.centerLat === 'number' && typeof state.centerLng === 'number') {
          map.setView([state.centerLat, state.centerLng], state.zoom || ${zoom});
        } else if (state.fitBounds && boundsPoints.length > 1 && (!state.routeCoordinates || state.routeCoordinates.length < 2)) {
          map.fitBounds(boundsPoints, { padding: [40, 40] });
        }
      };

      if (${selectable ? 'true' : 'false'}) {
        map.on('click', function (e) {
          send({ type: 'LOCATION_SELECT', latitude: e.latlng.lat, longitude: e.latlng.lng });
        });
      }

      send({ type: 'MAP_READY' });
    })();
  </script>
</body>
</html>`;
}

export default function OpenStreetMapView({
  center = [77.5946, 12.9716],
  zoom = 14,
  markers = [],
  routeCoordinates = [],
  selectable = false,
  fitBounds = false,
  onLocationSelect,
  onMarkerPress,
  tileUrl = CONFIG.OSM_TILE_URL,
  attribution = CONFIG.OSM_ATTRIBUTION,
  style,
}) {
  const webViewRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  const initialLat = Array.isArray(center) ? center[1] : center.latitude;
  const initialLng = Array.isArray(center) ? center[0] : center.longitude;

  const html = useMemo(
    () =>
      buildLeafletHtml({
        initialLat: typeof initialLat === 'number' ? initialLat : 12.9716,
        initialLng: typeof initialLng === 'number' ? initialLng : 77.5946,
        zoom,
        tileUrl,
        attribution,
        selectable,
      }),
    // Only rebuild full HTML if tileUrl, attribution, selectable, or manual reload changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tileUrl, attribution, selectable, reloadNonce]
  );

  useEffect(() => {
    if (!mapReady || !webViewRef.current) return;
    const payload = JSON.stringify({
      markers,
      routeCoordinates,
      fitBounds,
      recenter: true,
      centerLat: initialLat,
      centerLng: initialLng,
      zoom,
    });
    webViewRef.current.injectJavaScript(`window.updateMapState(${payload}); true;`);
  }, [mapReady, markers, routeCoordinates, fitBounds, initialLat, initialLng, zoom]);

  const handleMessage = (event) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'MAP_READY') {
        setMapReady(true);
        setMapError('');
      } else if (msg.type === 'LOCATION_SELECT' && onLocationSelect) {
        onLocationSelect({ latitude: msg.latitude, longitude: msg.longitude });
      } else if (msg.type === 'MARKER_PRESS' && onMarkerPress) {
        const target = markers.find((m) => String(m.id) === String(msg.markerId));
        if (target) onMarkerPress(target);
      } else if (msg.type === 'TILE_ERROR' || msg.type === 'MAP_LOAD_ERROR') {
        setMapError(msg.message || 'Unable to load OpenStreetMap tiles');
      }
    } catch {
      // Ignore malformed messages
    }
  };

  return (
    <View style={[styles.container, style]}>
      <WebView
        key={reloadNonce}
        ref={webViewRef}
        source={{ html }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        onMessage={handleMessage}
        onError={() => setMapError('Map failed to render. Check your internet connection.')}
        onHttpError={() => setMapError('Map tiles returned an HTTP error.')}
        style={styles.webview}
      />

      {mapError ? (
        <View style={styles.errorBanner}>
          <Text variant="bodySmall" style={styles.errorText}>
            {mapError}
          </Text>
          <Button
            mode="text"
            compact
            onPress={() => {
              setMapError('');
              setMapReady(false);
              setReloadNonce((n) => n + 1);
            }}
          >
            Reload
          </Button>
        </View>
      ) : null}

      <View style={styles.attributionBadge} pointerEvents="none">
        <Text variant="labelSmall" style={styles.attributionText}>
          {attribution}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
    backgroundColor: COLORS.border,
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  errorBanner: {
    position: 'absolute',
    top: SPACING.sm,
    left: SPACING.sm,
    right: SPACING.sm,
    backgroundColor: COLORS.emergencyLight,
    borderRadius: 8,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  errorText: {
    color: COLORS.emergency,
    flex: 1,
  },
  attributionBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  attributionText: {
    color: COLORS.textPrimary,
    fontSize: 10,
  },
});
