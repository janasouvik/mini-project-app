import React, { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import { Button, Card, Divider, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { EmptyView, ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { getCategoryLabel, REQUEST_STATUS_META } from '../../constants/domain';
import { getMechanicProfile, updateJobStatus } from '../../services/mechanicService';
import { emitMechanicLocation } from '../../services/socketService';
import { openExternalGoogleMaps } from '../../services/navigationService';
import { isValidCoordinates } from '../../utils/geo';
import { extractErrorMessage } from '../../services/apiClient';

const NEXT_STEP = {
  accepted: { nextStatus: 'en_route', label: 'Start Driving (En Route)' },
  en_route: { nextStatus: 'arrived', label: 'Mark Arrived at Location' },
  arrived: { nextStatus: 'in_progress', label: 'Start Repair Work' },
  in_progress: { nextStatus: 'completed', label: 'Complete Job & Enter Bill' },
};

export default function ActiveJobScreen({ navigation }) {
  const [activeJob, setActiveJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');

  const loadActiveJob = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getMechanicProfile();
      setActiveJob(data?.stats?.activeJob || null);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load active job'));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadActiveJob();
    }, [loadActiveJob])
  );

  useEffect(() => {
    if (!activeJob?._id || !['accepted', 'en_route', 'arrived', 'in_progress'].includes(activeJob.status)) {
      return;
    }

    let subscription = null;
    let mounted = true;

    (async () => {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted' || !mounted) return;
      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 8000,
          distanceInterval: 25,
        },
        (pos) => {
          emitMechanicLocation({
            requestId: activeJob._id,
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
        }
      );
    })();

    return () => {
      mounted = false;
      if (subscription) subscription.remove();
    };
  }, [activeJob?._id, activeJob?.status]);

  const openNavigation = async () => {
    const coords = activeJob?.customerLocation?.coordinates;
    const hasDest = isValidCoordinates(coords);

    let originLat = null;
    let originLng = null;
    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        originLat = pos.coords.latitude;
        originLng = pos.coords.longitude;
      }
    } catch {
      // Destination-only Google Maps directions still work cleanly without origin
    }

    await openExternalGoogleMaps({
      destinationLat: hasDest ? coords[1] : null,
      destinationLng: hasDest ? coords[0] : null,
      destinationAddress: activeJob?.addressText || '',
      originLat,
      originLng,
    });
  };

  const handleAdvanceStatus = async (nextStatus) => {
    if (nextStatus === 'completed') {
      navigation.navigate('CompleteJob', { job: activeJob });
      return;
    }

    setUpdating(true);
    setError('');
    try {
      let coordinates;
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status === 'granted') {
        try {
          const pos = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          coordinates = [pos.coords.longitude, pos.coords.latitude];
        } catch {
          // Optional coordinates
        }
      }

      const updated = await updateJobStatus(activeJob._id, {
        status: nextStatus,
        coordinates,
      });
      setActiveJob(updated);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update job status'));
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading active job..." />
      </ScreenContainer>
    );
  }

  if (error && !activeJob) {
    return (
      <ScreenContainer scroll={false}>
        <ErrorView message={error} onRetry={loadActiveJob} />
      </ScreenContainer>
    );
  }

  if (!activeJob) {
    return (
      <ScreenContainer scroll={false}>
        <EmptyView
          icon="wrench-clock"
          title="No active job"
          message="Accept an incoming breakdown request to start working."
          actionLabel="View Incoming Requests"
          onAction={() => navigation.navigate('Incoming')}
        />
      </ScreenContainer>
    );
  }

  const statusMeta = REQUEST_STATUS_META[activeJob.status] || {
    label: activeJob.status,
    tone: 'info',
  };
  const nextAction = NEXT_STEP[activeJob.status];

  return (
    <ScreenContainer>
      {error ? (
        <Text variant="bodySmall" style={styles.inlineError}>
          {error}
        </Text>
      ) : null}

      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <View style={styles.rowBetween}>
            <Text variant="titleMedium" style={styles.code}>
              {activeJob.requestCode}
            </Text>
            <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
          </View>

          <Text variant="headlineSmall" style={styles.category}>
            {getCategoryLabel(activeJob.breakdownCategory)}
          </Text>
          <Text variant="bodyMedium" style={styles.bodyText}>
            {activeJob.description}
          </Text>

          <Divider style={styles.divider} />

          <Text variant="labelLarge" style={styles.label}>
            Customer
          </Text>
          <Text variant="bodyMedium" style={styles.muted}>
            {activeJob.customerId?.name} ({activeJob.contactPhone || activeJob.customerId?.phone})
          </Text>

          {activeJob.vehicleId ? (
            <>
              <Text variant="labelLarge" style={styles.label}>
                Vehicle
              </Text>
              <Text variant="bodyMedium" style={styles.muted}>
                {activeJob.vehicleId.brand} {activeJob.vehicleId.model} •{' '}
                {activeJob.vehicleId.registrationNumber}
              </Text>
            </>
          ) : null}

          <Text variant="labelLarge" style={styles.label}>
            Breakdown Location
          </Text>
          <Text variant="bodyMedium" style={styles.muted}>
            {activeJob.addressText}
          </Text>

          <View style={styles.actionRow}>
            <Button
              mode="outlined"
              icon="phone"
              onPress={() =>
                Linking.openURL(`tel:${activeJob.contactPhone || activeJob.customerId?.phone}`)
              }
              style={styles.halfBtn}
            >
              Call Customer
            </Button>
            <Button
              mode="outlined"
              icon="google-maps"
              onPress={openNavigation}
              style={styles.halfBtn}
            >
              Get Directions
            </Button>
          </View>
        </Card.Content>
      </Card>

      {nextAction ? (
        <Button
          mode="contained"
          loading={updating}
          disabled={updating}
          onPress={() => handleAdvanceStatus(nextAction.nextStatus)}
          contentStyle={styles.btnContent}
        >
          {nextAction.label}
        </Button>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  inlineError: {
    color: COLORS.emergency,
    marginBottom: SPACING.sm,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    marginBottom: SPACING.lg,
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
  category: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: SPACING.xs,
  },
  bodyText: {
    color: COLORS.textPrimary,
  },
  divider: {
    marginVertical: SPACING.sm,
  },
  label: {
    color: COLORS.textPrimary,
    marginTop: SPACING.xs,
  },
  muted: {
    color: COLORS.textSecondary,
  },
  actionRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  halfBtn: {
    flex: 1,
  },
  btnContent: {
    minHeight: 48,
  },
});
