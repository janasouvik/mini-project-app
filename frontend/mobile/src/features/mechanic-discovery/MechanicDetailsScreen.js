import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Avatar, Button, Card, Chip, Divider, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { getCategoryLabel, getVehicleTypeLabel } from '../../constants/domain';
import { formatDistanceKm, isValidCoordinates } from '../../utils/geo';
import { getMechanicPublicDetails } from '../../services/discoveryService';
import { getMechanicReviews } from '../../services/billingReviewService';
import { openExternalGoogleMaps } from '../../services/navigationService';
import { extractErrorMessage } from '../../services/apiClient';

export default function MechanicDetailsScreen({ navigation, route }) {
  const { mechanicId, distanceKm, customerCoordinates, customerAddress } = route.params;
  const [mechanic, setMechanic] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [data, reviewList] = await Promise.all([
        getMechanicPublicDetails(mechanicId),
        getMechanicReviews(mechanicId).catch(() => []),
      ]);
      setMechanic(data);
      setReviews(reviewList);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load mechanic details'));
    } finally {
      setLoading(false);
    }
  }, [mechanicId]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading mechanic profile..." />
      </ScreenContainer>
    );
  }

  if (error && !mechanic) {
    return (
      <ScreenContainer scroll={false}>
        <ErrorView message={error} onRetry={loadDetails} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <Card style={styles.card}>
        <Card.Content style={styles.headerCenter}>
          {mechanic.profileImage ? (
            <Avatar.Image size={76} source={{ uri: mechanic.profileImage }} />
          ) : (
            <Avatar.Text
              size={76}
              label={(mechanic.name || 'M').slice(0, 2).toUpperCase()}
              style={styles.avatar}
            />
          )}
          <View style={styles.nameRow}>
            <Text variant="headlineSmall" style={styles.name}>
              {mechanic.name}
            </Text>
            <MaterialCommunityIcons name="check-decagram" size={22} color={COLORS.success} />
          </View>
          {mechanic.workshopName ? (
            <Text variant="titleSmall" style={styles.muted}>
              {mechanic.workshopName}
            </Text>
          ) : null}

          <View style={styles.badges}>
            <StatusBadge
              label={mechanic.availability.toUpperCase()}
              tone={mechanic.availability === 'online' ? 'success' : 'warning'}
            />
            <StatusBadge label="VERIFIED PROVIDER" tone="info" />
          </View>

          <Text variant="bodyMedium" style={styles.statsLine}>
            {(mechanic.averageRating || 0).toFixed(1)} ★ ({mechanic.totalReviews || 0} reviews) •{' '}
            {mechanic.experience} yrs exp • {mechanic.completedJobsCount || 0} jobs
          </Text>
          {distanceKm !== undefined ? (
            <Text variant="bodyMedium" style={styles.distanceLine}>
              {formatDistanceKm(distanceKm)}
            </Text>
          ) : null}
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <Text variant="titleMedium" style={styles.sectionTitle}>
            Service Area & Address
          </Text>
          <Text variant="bodyMedium" style={styles.muted}>
            {mechanic.address}
          </Text>
          <Text variant="bodySmall" style={styles.muted}>
            {mechanic.serviceArea?.city} • Radius {mechanic.serviceArea?.radiusKm || 15} km
          </Text>

          <Button
            mode="outlined"
            icon="google-maps"
            onPress={() => {
              const mCoords = mechanic.currentLocation?.coordinates;
              const hasMCoords = isValidCoordinates(mCoords);
              openExternalGoogleMaps({
                destinationLat: hasMCoords ? mCoords[1] : null,
                destinationLng: hasMCoords ? mCoords[0] : null,
                destinationAddress: mechanic.address,
                originLat: isValidCoordinates(customerCoordinates) ? customerCoordinates[1] : null,
                originLng: isValidCoordinates(customerCoordinates) ? customerCoordinates[0] : null,
              });
            }}
            style={{ marginTop: SPACING.xs }}
          >
            Open in Google Maps
          </Button>

          <Divider style={styles.divider} />

          <Text variant="titleMedium" style={styles.sectionTitle}>
            Specializations
          </Text>
          <View style={styles.chipRow}>
            {(mechanic.specialization || []).map((s) => (
              <Chip key={s} compact>
                {getCategoryLabel(s)}
              </Chip>
            ))}
          </View>

          <Text variant="titleMedium" style={styles.sectionTitle}>
            Vehicles Handled
          </Text>
          <View style={styles.chipRow}>
            {(mechanic.vehicleTypes || []).map((v) => (
              <Chip key={v} compact>
                {getVehicleTypeLabel(v)}
              </Chip>
            ))}
          </View>
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <Text variant="titleMedium" style={styles.sectionTitle}>
            Recent Customer Reviews ({reviews.length})
          </Text>
          {reviews.length === 0 ? (
            <Text variant="bodySmall" style={styles.muted}>
              No customer reviews yet.
            </Text>
          ) : (
            reviews.slice(0, 5).map((r) => (
              <View key={r._id} style={{ paddingVertical: SPACING.xs }}>
                <Text variant="labelLarge">
                  {r.customerId?.name || 'Customer'} • {'★'.repeat(r.rating)}
                </Text>
                {r.comment ? (
                  <Text variant="bodySmall" style={styles.muted}>
                    {r.comment}
                  </Text>
                ) : null}
              </View>
            ))
          )}
        </Card.Content>
      </Card>

      <Button
        mode="contained"
        icon="wrench"
        onPress={() =>
          navigation.navigate('BreakdownReport', {
            preferredMechanicId: mechanic.userId,
            preferredMechanicName: mechanic.name,
            pickedLocation: customerCoordinates
              ? {
                  coordinates: customerCoordinates,
                  addressText: customerAddress || '',
                  locationSource: 'gps',
                }
              : undefined,
          })
        }
        contentStyle={styles.btnContent}
      >
        Request This Mechanic
      </Button>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    marginBottom: SPACING.md,
  },
  headerCenter: {
    alignItems: 'center',
    gap: SPACING.xs,
  },
  avatar: {
    backgroundColor: COLORS.primary,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    marginTop: SPACING.xs,
  },
  name: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  badges: {
    flexDirection: 'row',
    gap: SPACING.xs,
    marginVertical: SPACING.xs,
  },
  statsLine: {
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  distanceLine: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  cardContent: {
    gap: SPACING.xs,
  },
  sectionTitle: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: SPACING.xs,
  },
  muted: {
    color: COLORS.textSecondary,
  },
  divider: {
    marginVertical: SPACING.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  btnContent: {
    minHeight: 48,
  },
});
