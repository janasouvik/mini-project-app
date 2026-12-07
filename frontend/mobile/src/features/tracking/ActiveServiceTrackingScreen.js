import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Button, Card, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import OpenStreetMapView from '../../components/OpenStreetMapView';
import { ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { REQUEST_STATUS_META } from '../../constants/domain';
import { calculateHaversineKm, formatDistanceKm, isValidCoordinates } from '../../utils/geo';
import { getServiceRequestDetail } from '../../services/requestService';
import { fetchDrivingRoute } from '../../services/routingService';
import { openExternalGoogleMaps } from '../../services/navigationService';
import {
  connectSocket,
  getSocket,
  joinRequestRoom,
  leaveRequestRoom,
} from '../../services/socketService';
import { extractErrorMessage } from '../../services/apiClient';

export default function ActiveServiceTrackingScreen({ route }) {
  const { requestId } = route.params;
  const [detail, setDetail] = useState(null);
  const [liveMechCoords, setLiveMechCoords] = useState(null);
  const [routeInfo, setRouteInfo] = useState({
    available: false,
    coordinates: [],
    distanceKm: null,
    durationMinutes: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTracking = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getServiceRequestDetail(requestId);
      setDetail(data);
      const savedMechCoords = data?.mechanicProfile?.currentLocation?.coordinates;
      if (isValidCoordinates(savedMechCoords)) {
        setLiveMechCoords(savedMechCoords);
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load tracking data'));
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useFocusEffect(
    useCallback(() => {
      loadTracking();
    }, [loadTracking])
  );

  useEffect(() => {
    let active = true;

    const setupRoom = async () => {
      const socket = getSocket() || (await connectSocket());
      if (!socket || !active) return;

      await joinRequestRoom(requestId);

      const handleLocation = (payload) => {
        if (payload?.requestId === requestId && isValidCoordinates(payload.coordinates)) {
          setLiveMechCoords(payload.coordinates);
        }
      };

      const handleStatus = (payload) => {
        if (payload?.requestId === requestId && payload.status) {
          setDetail((prev) => (prev ? { ...prev, status: payload.status } : prev));
        }
      };

      socket.on('tracking:mechanic_location', handleLocation);
      socket.on('request:status_updated', handleStatus);

      return () => {
        socket.off('tracking:mechanic_location', handleLocation);
        socket.off('request:status_updated', handleStatus);
      };
    };

    let cleanupListeners = null;
    setupRoom().then((fn) => {
      cleanupListeners = fn;
    });

    return () => {
      active = false;
      leaveRequestRoom(requestId);
      if (cleanupListeners) cleanupListeners();
    };
  }, [requestId]);

  const custCoords = detail?.customerLocation?.coordinates;
  const mechCoords = liveMechCoords || detail?.mechanicProfile?.currentLocation?.coordinates;

  useEffect(() => {
    let mounted = true;
    if (!isValidCoordinates(mechCoords) || !isValidCoordinates(custCoords)) {
      setRouteInfo({ available: false, coordinates: [], distanceKm: null, durationMinutes: null });
      return;
    }

    fetchDrivingRoute(mechCoords, custCoords).then((res) => {
      if (mounted) setRouteInfo(res);
    });

    return () => {
      mounted = false;
    };
  }, [mechCoords?.[0], mechCoords?.[1], custCoords?.[0], custCoords?.[1]]);

  const hasCust = isValidCoordinates(custCoords);
  const hasMech = isValidCoordinates(mechCoords);

  const markers = useMemo(() => {
    const list = [];
    if (hasCust && detail) {
      list.push({
        id: 'customer-loc',
        latitude: custCoords[1],
        longitude: custCoords[0],
        title: 'Breakdown Location',
        description: detail.addressText,
        color: 'red',
        isPrimary: true,
      });
    }
    if (hasMech && detail) {
      list.push({
        id: 'mechanic-loc',
        latitude: mechCoords[1],
        longitude: mechCoords[0],
        title: detail.mechanicId?.name || 'Assigned Mechanic',
        description: detail.mechanicProfile?.workshopName || 'Mechanic Live Location',
        color: 'blue',
      });
    }
    return list;
  }, [hasCust, hasMech, custCoords, mechCoords, detail]);

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading service tracking..." />
      </ScreenContainer>
    );
  }

  if (error && !detail) {
    return (
      <ScreenContainer scroll={false}>
        <ErrorView message={error} onRetry={loadTracking} />
      </ScreenContainer>
    );
  }

  const distanceKm = hasCust && hasMech ? calculateHaversineKm(custCoords, mechCoords) : null;
  const centerCoords = hasCust ? custCoords : hasMech ? mechCoords : [77.5946, 12.9716];
  const statusMeta = REQUEST_STATUS_META[detail.status] || {
    label: detail.status,
    tone: 'info',
  };

  return (
    <ScreenContainer scroll={false}>
      <View style={styles.mapWrapper}>
        <OpenStreetMapView
          center={centerCoords}
          zoom={13}
          markers={markers}
          routeCoordinates={routeInfo.available ? routeInfo.coordinates : []}
          fitBounds={hasCust && hasMech}
        />
      </View>

      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <View style={styles.rowBetween}>
            <Text variant="titleMedium" style={styles.code}>
              {detail.requestCode}
            </Text>
            <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
          </View>

          {detail.mechanicId ? (
            <Text variant="bodyLarge" style={styles.boldText}>
              Mechanic: {detail.mechanicId.name}
            </Text>
          ) : null}

          <Text variant="bodySmall" style={styles.muted}>
            {routeInfo.available
              ? `Driving route: ${routeInfo.distanceKm} km (~${routeInfo.durationMinutes} min ETA)`
              : distanceKm !== null
                ? `Straight-line distance: ${formatDistanceKm(distanceKm)} (route unavailable)`
                : 'Live mechanic coordinates not yet reported'}
          </Text>

          <View style={styles.actions}>
            {detail.mechanicId?.phone ? (
              <Button
                mode="outlined"
                icon="phone"
                onPress={() => Linking.openURL(`tel:${detail.mechanicId.phone}`)}
                style={styles.halfBtn}
              >
                Call
              </Button>
            ) : null}
            <Button
              mode="outlined"
              icon="google-maps"
              onPress={() =>
                openExternalGoogleMaps({
                  destinationLat: hasCust ? custCoords[1] : null,
                  destinationLng: hasCust ? custCoords[0] : null,
                  destinationAddress: detail.addressText,
                  originLat: hasMech ? mechCoords[1] : null,
                  originLng: hasMech ? mechCoords[0] : null,
                })
              }
              style={styles.halfBtn}
            >
              Google Maps
            </Button>
            <Button mode="contained" icon="refresh" onPress={loadTracking} style={styles.halfBtn}>
              Refresh
            </Button>
          </View>
        </Card.Content>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  mapWrapper: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  cardContent: {
    gap: SPACING.xs,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  code: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  boldText: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  muted: {
    color: COLORS.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    gap: SPACING.xs,
    marginTop: SPACING.sm,
  },
  halfBtn: {
    flex: 1,
  },
});
