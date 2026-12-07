import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Avatar, Button, Card, Chip, SegmentedButtons, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import OpenStreetMapView from '../../components/OpenStreetMapView';
import { EmptyView, ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { BREAKDOWN_CATEGORIES, getCategoryLabel } from '../../constants/domain';
import { formatDistanceKm, isValidCoordinates } from '../../utils/geo';
import { getCurrentGpsLocation } from '../../services/locationService';
import { findNearbyMechanics } from '../../services/discoveryService';
import { extractErrorMessage } from '../../services/apiClient';

const RADII = [10, 25, 50, 100];

export default function NearbyMechanicsScreen({ navigation, route }) {
  const [viewMode, setViewMode] = useState('list');
  const [coordinates, setCoordinates] = useState(null);
  const [addressText, setAddressText] = useState('');
  const [radiusKm, setRadiusKm] = useState(25);
  const [category, setCategory] = useState('');
  const [onlyOnline, setOnlyOnline] = useState(false);
  const [mechanics, setMechanics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const picked = route.params?.pickedLocation;
    if (picked && isValidCoordinates(picked.coordinates)) {
      setCoordinates(picked.coordinates);
      setAddressText(picked.addressText || '');
    }
  }, [route.params?.pickedLocation]);

  const initLocationIfNeeded = useCallback(async () => {
    if (isValidCoordinates(coordinates)) {
      return coordinates;
    }
    const gps = await getCurrentGpsLocation();
    if (gps.coordinates) {
      setCoordinates(gps.coordinates);
      setAddressText(gps.addressText);
      return gps.coordinates;
    }
    return null;
  }, [coordinates]);

  const loadMechanics = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');

      try {
        const activeCoords = await initLocationIfNeeded();
        if (!activeCoords) {
          setMechanics([]);
          setError('GPS unavailable. Pick your breakdown location on the map to search nearby.');
          return;
        }
        const [lng, lat] = activeCoords;
        const list = await findNearbyMechanics({
          lat,
          lng,
          radiusKm,
          category,
          onlyOnline,
        });
        setMechanics(list);
      } catch (err) {
        setError(extractErrorMessage(err, 'Unable to search nearby mechanics'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [initLocationIfNeeded, radiusKm, category, onlyOnline]
  );

  useEffect(() => {
    loadMechanics();
  }, [loadMechanics]);

  const openPicker = () => {
    navigation.navigate('LocationPicker', {
      initialCoordinates: coordinates,
      initialAddress: addressText,
      returnScreen: 'Discover',
    });
  };

  const mapMarkers = useMemo(() => {
    const list = [];
    if (isValidCoordinates(coordinates)) {
      list.push({
        id: 'customer',
        latitude: coordinates[1],
        longitude: coordinates[0],
        title: 'Your Location',
        description: addressText,
        color: 'red',
        isPrimary: true,
        clickable: false,
      });
    }
    for (const mech of mechanics) {
      const coords = mech.currentLocation?.coordinates;
      if (!isValidCoordinates(coords)) continue;
      list.push({
        id: mech.userId,
        latitude: coords[1],
        longitude: coords[0],
        title: mech.name,
        description: `${formatDistanceKm(mech.distanceKm)} • ${mech.availability.toUpperCase()}`,
        color: mech.availability === 'online' ? 'green' : 'blue',
        clickable: true,
        mechanic: mech,
      });
    }
    return list;
  }, [coordinates, addressText, mechanics]);

  return (
    <ScreenContainer scroll={false}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text variant="headlineSmall" style={styles.title}>
            Nearby Mechanics
          </Text>
          <Text variant="bodySmall" style={styles.muted} numberOfLines={1}>
            {addressText || 'Detecting location...'}
          </Text>
        </View>
        <Button mode="outlined" compact icon="map-marker" onPress={openPicker}>
          Change
        </Button>
      </View>

      <SegmentedButtons
        value={viewMode}
        onValueChange={setViewMode}
        buttons={[
          { value: 'list', label: 'List View', icon: 'format-list-bulleted' },
          { value: 'map', label: 'Map View', icon: 'map' },
        ]}
        style={styles.segment}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterStrip}>
        <View style={styles.filterRow}>
          {RADII.map((r) => (
            <Chip
              key={r}
              compact
              selected={radiusKm === r}
              onPress={() => setRadiusKm(r)}
            >
              Within {r} km
            </Chip>
          ))}
          <Chip
            compact
            selected={onlyOnline}
            onPress={() => setOnlyOnline((prev) => !prev)}
          >
            Online Only
          </Chip>
          <Chip compact selected={category === ''} onPress={() => setCategory('')}>
            All Issues
          </Chip>
          {BREAKDOWN_CATEGORIES.slice(0, 5).map((cat) => (
            <Chip
              key={cat.value}
              compact
              selected={category === cat.value}
              onPress={() => setCategory(cat.value === category ? '' : cat.value)}
            >
              {cat.label}
            </Chip>
          ))}
        </View>
      </ScrollView>

      {loading ? (
        <LoadingView message="Searching verified mechanics nearby..." />
      ) : error && mechanics.length === 0 ? (
        <ErrorView
          message={error}
          onRetry={coordinates ? () => loadMechanics() : openPicker}
        />
      ) : viewMode === 'map' && isValidCoordinates(coordinates) ? (
        <View style={styles.mapContainer}>
          <OpenStreetMapView
            center={coordinates}
            zoom={12}
            markers={mapMarkers}
            fitBounds={mechanics.length > 0}
            onMarkerPress={(marker) => {
              if (!marker.mechanic) return;
              navigation.navigate('MechanicDetails', {
                mechanicId: marker.mechanic.userId,
                distanceKm: marker.mechanic.distanceKm,
                customerCoordinates: coordinates,
                customerAddress: addressText,
              });
            }}
          />
        </View>
      ) : mechanics.length === 0 ? (
        <EmptyView
          icon="wrench-outline"
          title="No verified mechanics in range"
          message={`No verified mechanics found within ${radiusKm} km. Try increasing the distance or clearing filters.`}
          actionLabel="Increase to 50 km"
          onAction={() => setRadiusKm(50)}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadMechanics(true)} />
          }
        >
          {mechanics.map((mech) => (
            <Card
              key={mech.userId}
              style={styles.card}
              onPress={() =>
                navigation.navigate('MechanicDetails', {
                  mechanicId: mech.userId,
                  distanceKm: mech.distanceKm,
                  customerCoordinates: coordinates,
                  customerAddress: addressText,
                })
              }
            >
              <Card.Content style={styles.cardRow}>
                {mech.profileImage ? (
                  <Avatar.Image size={52} source={{ uri: mech.profileImage }} />
                ) : (
                  <Avatar.Text
                    size={52}
                    label={(mech.name || 'M').slice(0, 2).toUpperCase()}
                    style={styles.avatar}
                  />
                )}
                <View style={styles.cardInfo}>
                  <View style={styles.nameRow}>
                    <Text variant="titleMedium" style={styles.mechName} numberOfLines={1}>
                      {mech.name}
                    </Text>
                    <MaterialCommunityIcons
                      name="check-decagram"
                      size={18}
                      color={COLORS.success}
                    />
                  </View>

                  {mech.workshopName ? (
                    <Text variant="bodySmall" style={styles.muted}>
                      {mech.workshopName}
                    </Text>
                  ) : null}

                  <Text variant="bodySmall" style={styles.metaLine}>
                    {formatDistanceKm(mech.distanceKm)} • {mech.experience} yrs exp •{' '}
                    {(mech.averageRating || 0).toFixed(1)} ★ ({mech.totalReviews || 0})
                  </Text>

                  <View style={styles.badges}>
                    <StatusBadge
                      label={mech.availability.toUpperCase()}
                      tone={mech.availability === 'online' ? 'success' : 'warning'}
                    />
                    <StatusBadge label="VERIFIED" tone="info" />
                  </View>

                  <Text variant="bodySmall" style={styles.muted} numberOfLines={1}>
                    {(mech.specialization || []).map(getCategoryLabel).join(', ')}
                  </Text>
                </View>
              </Card.Content>
            </Card>
          ))}
        </ScrollView>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  muted: {
    color: COLORS.textSecondary,
  },
  segment: {
    marginBottom: SPACING.sm,
  },
  filterStrip: {
    maxHeight: 44,
    marginBottom: SPACING.sm,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  mapContainer: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  list: {
    gap: SPACING.md,
    paddingBottom: SPACING.xxl,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  cardRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    alignItems: 'flex-start',
  },
  avatar: {
    backgroundColor: COLORS.primary,
  },
  cardInfo: {
    flex: 1,
    gap: SPACING.xs,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  mechName: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  metaLine: {
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  badges: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
});
