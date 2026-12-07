import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Card, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { getAdminDashboard } from '../../services/adminService';
import { extractErrorMessage } from '../../services/apiClient';

export default function AdminDashboardScreen({ navigation }) {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadStats = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const data = await getAdminDashboard();
      setStats(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load admin dashboard'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [loadStats])
  );

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading platform metrics..." />
      </ScreenContainer>
    );
  }

  if (error && !stats) {
    return (
      <ScreenContainer scroll={false}>
        <ErrorView message={error} onRetry={() => loadStats()} />
      </ScreenContainer>
    );
  }

  const cards = [
    {
      label: 'Pending Verifications',
      value: stats.pendingMechanicVerifications,
      tone: COLORS.warning,
      onPress: () => navigation.navigate('Mechanics'),
    },
    {
      label: 'Verified Mechanics',
      value: `${stats.verifiedMechanics}/${stats.totalMechanics}`,
      tone: COLORS.success,
      onPress: () => navigation.navigate('Mechanics'),
    },
    {
      label: 'Registered Customers',
      value: stats.totalCustomers,
      tone: COLORS.primaryDark,
      onPress: () => navigation.navigate('AdminCustomerList'),
    },
    {
      label: 'Active Requests',
      value: stats.activeRequests,
      tone: COLORS.primary,
      onPress: () => navigation.navigate('Requests'),
    },
    {
      label: 'Completed / Cancelled',
      value: `${stats.completedRequests} / ${stats.cancelledRequests}`,
      tone: COLORS.textPrimary,
      onPress: () => navigation.navigate('Requests'),
    },
    {
      label: 'Total Requests',
      value: stats.totalRequests,
      tone: COLORS.primaryDark,
      onPress: () => navigation.navigate('Requests'),
    },
    {
      label: 'Offline Service Records',
      value: stats.offlineServiceRecords,
      tone: COLORS.primaryDark,
      onPress: () => navigation.navigate('AdminOfflineServices'),
    },
    {
      label: 'Open Complaints',
      value: `${stats.openComplaints}/${stats.totalComplaints}`,
      tone: COLORS.emergency,
      onPress: () => navigation.navigate('Complaints'),
    },
  ];

  return (
    <ScreenContainer scroll={false}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => loadStats(true)} />
        }
      >
        <View style={styles.header}>
          <View>
            <Text variant="headlineSmall" style={styles.title}>
              Admin Overview
            </Text>
            <Text variant="bodySmall" style={styles.muted}>
              Signed in as {user?.name}
            </Text>
          </View>
          <StatusBadge label="ADMIN" tone="danger" />
        </View>

        <View style={styles.grid}>
          {cards.map((item) => (
            <Card key={item.label} style={styles.kpiCard} onPress={item.onPress}>
              <Card.Content>
                <Text variant="headlineSmall" style={[styles.kpiValue, { color: item.tone }]}>
                  {item.value}
                </Text>
                <Text variant="bodySmall" style={styles.muted}>
                  {item.label}
                </Text>
              </Card.Content>
            </Card>
          ))}
        </View>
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  muted: {
    color: COLORS.textSecondary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  kpiCard: {
    width: '48.5%',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  kpiValue: {
    fontWeight: '700',
    marginBottom: SPACING.xs,
  },
});
