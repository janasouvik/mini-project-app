import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Button, Card, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { getCategoryLabel, REQUEST_STATUS_META } from '../../constants/domain';
import { useAuth } from '../../context/AuthContext';
import { getCustomerProfile } from '../../services/customerService';
import { listVehicles } from '../../services/vehicleService';
import { listServiceRequests } from '../../services/requestService';
import { extractErrorMessage } from '../../services/apiClient';

export default function CustomerDashboardScreen({ navigation }) {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [recentRequests, setRecentRequests] = useState([]);
  const [locationLabel, setLocationLabel] = useState('Tap to detect GPS location');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const detectLocation = useCallback(async () => {
    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') {
        const req = await Location.requestForegroundPermissionsAsync();
        if (req.status !== 'granted') {
          setLocationLabel('Location permission not granted (manual entry available)');
          return;
        }
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const places = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
      if (places?.[0]) {
        const p = places[0];
        setLocationLabel(
          [p.district || p.street, p.city, p.region].filter(Boolean).join(', ') ||
            `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`
        );
      } else {
        setLocationLabel(`${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
      }
    } catch {
      setLocationLabel('GPS unavailable — manual location supported');
    }
  }, []);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const [profileData, vehicleList, requestData] = await Promise.all([
        getCustomerProfile(),
        listVehicles(),
        listServiceRequests({ limit: 3 }),
      ]);
      setSummary(profileData.summary);
      setVehicles(vehicleList);
      setRecentRequests(requestData.requests || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load dashboard'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading your dashboard..." />
      </ScreenContainer>
    );
  }

  if (error && !summary) {
    return (
      <ScreenContainer scroll={false}>
        <ErrorView message={error} onRetry={() => loadDashboard()} />
      </ScreenContainer>
    );
  }

  const activeRequest = summary?.activeRequest;

  return (
    <ScreenContainer scroll={false}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => loadDashboard(true)} />
        }
      >
        <View style={styles.greetingBlock}>
          <Text variant="headlineSmall" style={styles.greeting}>
            Hello, {user?.name || 'Driver'}
          </Text>
          <Button
            mode="text"
            icon="map-marker"
            compact
            onPress={detectLocation}
            contentStyle={styles.locationBtnContent}
          >
            {locationLabel}
          </Button>
        </View>

        <View style={styles.ctaRow}>
          <Button
            mode="contained"
            buttonColor={COLORS.emergency}
            icon="alert-octagon"
            onPress={() => navigation.navigate('BreakdownReport', { isEmergency: true })}
            contentStyle={styles.ctaContent}
            style={styles.ctaButton}
          >
            Emergency SOS
          </Button>
          <Button
            mode="contained"
            buttonColor={COLORS.primary}
            icon="wrench"
            onPress={() => navigation.navigate('BreakdownReport', { isEmergency: false })}
            contentStyle={styles.ctaContent}
            style={styles.ctaButton}
          >
            Request Mechanic
          </Button>
        </View>

        <Button
          mode="outlined"
          icon="map-search"
          onPress={() => navigation.navigate('Discover')}
          contentStyle={styles.ctaContent}
        >
          Find Nearby Verified Mechanics
        </Button>

        <Button
          mode="outlined"
          icon="lifebuoy"
          onPress={() => navigation.navigate('HelpAndOfflineGuides')}
          contentStyle={styles.ctaContent}
        >
          Offline Emergency Help & Saved Centres
        </Button>

        <Button
          mode="outlined"
          icon="bell"
          onPress={() => navigation.navigate('Notifications')}
          contentStyle={styles.ctaContent}
        >
          Notifications Inbox
        </Button>

        {activeRequest ? (
          <Card
            style={[styles.card, styles.activeCard]}
            onPress={() =>
              navigation.navigate('ServiceDetails', { requestId: activeRequest._id })
            }
          >
            <Card.Content style={styles.cardContent}>
              <View style={styles.rowBetween}>
                <Text variant="titleMedium" style={styles.sectionTitle}>
                  Active Service Request
                </Text>
                <StatusBadge
                  label={
                    REQUEST_STATUS_META[activeRequest.status]?.label || activeRequest.status
                  }
                  tone={REQUEST_STATUS_META[activeRequest.status]?.tone || 'info'}
                />
              </View>
              <Text variant="bodyMedium" style={styles.boldText}>
                {activeRequest.requestCode} • {getCategoryLabel(activeRequest.breakdownCategory)}
              </Text>
              {activeRequest.vehicleId ? (
                <Text variant="bodySmall" style={styles.muted}>
                  {activeRequest.vehicleId.brand} {activeRequest.vehicleId.model} (
                  {activeRequest.vehicleId.registrationNumber})
                </Text>
              ) : null}
              <Text variant="bodySmall" style={styles.linkText}>
                Tap to view request details & status timeline →
              </Text>
            </Card.Content>
          </Card>
        ) : null}

        <Card style={styles.card}>
          <Card.Content style={styles.cardContent}>
            <View style={styles.rowBetween}>
              <Text variant="titleMedium" style={styles.sectionTitle}>
                Registered Vehicles ({vehicles.length})
              </Text>
              <Button mode="text" compact onPress={() => navigation.navigate('AddEditVehicle')}>
                + Add
              </Button>
            </View>

            {vehicles.length === 0 ? (
              <Text variant="bodyMedium" style={styles.muted}>
                No vehicles added yet. Register your vehicle to speed up breakdown requests.
              </Text>
            ) : (
              vehicles.slice(0, 3).map((v) => (
                <View key={v._id} style={styles.listRow}>
                  <MaterialCommunityIcons name="car" size={20} color={COLORS.primary} />
                  <Text variant="bodyMedium" style={styles.listText}>
                    {v.brand} {v.model} ({v.registrationNumber})
                  </Text>
                </View>
              ))
            )}
          </Card.Content>
        </Card>

        <Card style={styles.card}>
          <Card.Content style={styles.cardContent}>
            <View style={styles.rowBetween}>
              <Text variant="titleMedium" style={styles.sectionTitle}>
                Recent Service History
              </Text>
              <Button mode="text" compact onPress={() => navigation.navigate('Requests')}>
                View All
              </Button>
            </View>

            {recentRequests.length === 0 ? (
              <Text variant="bodyMedium" style={styles.muted}>
                No roadside requests recorded yet.
              </Text>
            ) : (
              recentRequests.map((req) => (
                <Card
                  key={req._id}
                  mode="outlined"
                  style={styles.subCard}
                  onPress={() =>
                    navigation.navigate('ServiceDetails', { requestId: req._id })
                  }
                >
                  <Card.Content style={styles.rowBetween}>
                    <View style={styles.subCardText}>
                      <Text variant="labelLarge">{req.requestCode}</Text>
                      <Text variant="bodySmall" style={styles.muted}>
                        {getCategoryLabel(req.breakdownCategory)}
                      </Text>
                    </View>
                    <StatusBadge
                      label={REQUEST_STATUS_META[req.status]?.label || req.status}
                      tone={REQUEST_STATUS_META[req.status]?.tone || 'info'}
                    />
                  </Card.Content>
                </Card>
              ))
            )}
          </Card.Content>
        </Card>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    gap: SPACING.md,
    paddingBottom: SPACING.xxl,
  },
  greetingBlock: {
    alignItems: 'flex-start',
  },
  greeting: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  locationBtnContent: {
    justifyContent: 'flex-start',
  },
  ctaRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  ctaButton: {
    flex: 1,
  },
  ctaContent: {
    minHeight: 48,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  activeCard: {
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  cardContent: {
    gap: SPACING.sm,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  boldText: {
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  muted: {
    color: COLORS.textSecondary,
  },
  linkText: {
    color: COLORS.primaryDark,
    fontWeight: '600',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  listText: {
    color: COLORS.textPrimary,
  },
  subCard: {
    backgroundColor: COLORS.background,
    borderColor: COLORS.border,
  },
  subCardText: {
    flex: 1,
    marginRight: SPACING.sm,
  },
});
