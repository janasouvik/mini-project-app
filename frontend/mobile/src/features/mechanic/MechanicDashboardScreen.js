import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import { Button, Card, Switch, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { getCategoryLabel, REQUEST_STATUS_META } from '../../constants/domain';
import { getMechanicProfile, updateAvailability } from '../../services/mechanicService';
import { extractErrorMessage } from '../../services/apiClient';

const VERIFICATION_TONE = {
  approved: 'success',
  pending: 'warning',
  rejected: 'danger',
  suspended: 'danger',
};

export default function MechanicDashboardScreen({ navigation }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const res = await getMechanicProfile();
      setData(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load mechanic dashboard'));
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

  const handleToggleAvailability = async (goOnline) => {
    setToggling(true);
    setError('');
    try {
      let coordinates;
      if (goOnline) {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          try {
            const pos = await Location.getCurrentPositionAsync({
              accuracy: Location.Accuracy.Balanced,
            });
            coordinates = [pos.coords.longitude, pos.coords.latitude];
          } catch {
            // Fall back to existing saved location if GPS fix is temporarily unavailable
          }
        }
      }

      const updatedProfile = await updateAvailability({
        availability: goOnline ? 'online' : 'offline',
        coordinates,
      });
      setData((prev) => (prev ? { ...prev, mechanicProfile: updatedProfile } : prev));
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to update availability'));
    } finally {
      setToggling(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading mechanic dashboard..." />
      </ScreenContainer>
    );
  }

  if (error && !data) {
    return (
      <ScreenContainer scroll={false}>
        <ErrorView message={error} onRetry={() => loadDashboard()} />
      </ScreenContainer>
    );
  }

  const profile = data?.mechanicProfile;
  const stats = data?.stats || {};
  const verificationStatus = profile?.verificationStatus || 'pending';
  const isApproved = verificationStatus === 'approved';
  const isOnline = profile?.availability === 'online' || profile?.availability === 'busy';

  return (
    <ScreenContainer scroll={false}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => loadDashboard(true)} />
        }
      >
        <View style={styles.header}>
          <Text variant="headlineSmall" style={styles.greeting}>
            {data?.user?.name || 'Mechanic'}
          </Text>
          <StatusBadge
            label={`VERIFICATION: ${verificationStatus.toUpperCase()}`}
            tone={VERIFICATION_TONE[verificationStatus] || 'warning'}
          />
        </View>

        {error ? (
          <Text variant="bodySmall" style={styles.inlineError}>
            {error}
          </Text>
        ) : null}

        {!isApproved ? (
          <Card style={[styles.card, styles.noticeCard]}>
            <Card.Content>
              <Text variant="titleSmall" style={styles.noticeTitle}>
                Account Pending Verification
              </Text>
              <Text variant="bodyMedium" style={styles.noticeBody}>
                Your profile status is {verificationStatus}. Admin approval is required before you
                can go online or accept roadside service requests.
              </Text>
            </Card.Content>
          </Card>
        ) : (
          <Card style={styles.card}>
            <Card.Content style={styles.toggleRow}>
              <View style={styles.toggleText}>
                <Text variant="titleMedium" style={styles.sectionTitle}>
                  Duty Availability
                </Text>
                <Text variant="bodySmall" style={styles.muted}>
                  Status: {(profile?.availability || 'offline').toUpperCase()}
                </Text>
              </View>
              <Switch
                value={isOnline}
                disabled={toggling || profile?.availability === 'busy'}
                onValueChange={handleToggleAvailability}
                color={COLORS.success}
              />
            </Card.Content>
          </Card>
        )}

        <View style={styles.statsGrid}>
          <Card style={styles.statCard} onPress={() => navigation.navigate('Incoming')}>
            <Card.Content>
              <Text variant="headlineMedium" style={styles.statNumber}>
                {stats.incomingCount ?? 0}
              </Text>
              <Text variant="bodySmall" style={styles.muted}>
                Incoming Requests
              </Text>
            </Card.Content>
          </Card>

          <Card style={styles.statCard} onPress={() => navigation.navigate('Jobs')}>
            <Card.Content>
              <Text variant="headlineMedium" style={styles.statNumber}>
                {stats.completedJobsCount ?? 0}
              </Text>
              <Text variant="bodySmall" style={styles.muted}>
                Completed Jobs
              </Text>
            </Card.Content>
          </Card>

          <Card style={styles.statCard}>
            <Card.Content>
              <Text variant="headlineMedium" style={styles.statNumber}>
                ₹{stats.totalRecordedEarnings ?? 0}
              </Text>
              <Text variant="bodySmall" style={styles.muted}>
                Recorded Service Total
              </Text>
            </Card.Content>
          </Card>

          <Card style={styles.statCard} onPress={() => navigation.navigate('MechanicReviews')}>
            <Card.Content>
              <Text variant="headlineMedium" style={styles.statNumber}>
                {(stats.averageRating ?? 0).toFixed(1)} ★
              </Text>
              <Text variant="bodySmall" style={styles.muted}>
                {stats.totalReviews ?? 0} Reviews
              </Text>
            </Card.Content>
          </Card>
        </View>

        <Button
          mode="outlined"
          icon="bell"
          onPress={() => navigation.navigate('Notifications')}
        >
          View Notifications
        </Button>

        {stats.activeJob ? (
          <Card
            style={[styles.card, styles.activeCard]}
            onPress={() => navigation.navigate('ActiveJob')}
          >
            <Card.Content style={styles.cardContent}>
              <View style={styles.rowBetween}>
                <Text variant="titleMedium" style={styles.sectionTitle}>
                  Current Active Job
                </Text>
                <StatusBadge
                  label={
                    REQUEST_STATUS_META[stats.activeJob.status]?.label || stats.activeJob.status
                  }
                  tone={REQUEST_STATUS_META[stats.activeJob.status]?.tone || 'info'}
                />
              </View>
              <Text variant="bodyMedium" style={styles.boldText}>
                {stats.activeJob.requestCode} •{' '}
                {getCategoryLabel(stats.activeJob.breakdownCategory)}
              </Text>
              <Text variant="bodySmall" style={styles.muted}>
                Customer: {stats.activeJob.customerId?.name} • {stats.activeJob.addressText}
              </Text>
              <Button mode="contained" onPress={() => navigation.navigate('ActiveJob')}>
                Manage Active Job
              </Button>
            </Card.Content>
          </Card>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    gap: SPACING.md,
    paddingBottom: SPACING.xxl,
  },
  header: {
    gap: SPACING.xs,
  },
  greeting: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  inlineError: {
    color: COLORS.emergency,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  activeCard: {
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  noticeCard: {
    backgroundColor: COLORS.warningLight,
  },
  noticeTitle: {
    fontWeight: '700',
    color: COLORS.warning,
    marginBottom: SPACING.xs,
  },
  noticeBody: {
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggleText: {
    flex: 1,
  },
  sectionTitle: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  statCard: {
    width: '48.5%',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  statNumber: {
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  cardContent: {
    gap: SPACING.sm,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  boldText: {
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  muted: {
    color: COLORS.textSecondary,
  },
});
