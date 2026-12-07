import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Card, FAB, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { EmptyView, ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { getCategoryLabel } from '../../constants/domain';
import { getAdminOfflineServices } from '../../services/adminService';
import { extractErrorMessage } from '../../services/apiClient';

export default function AdminOfflineServicesScreen({ navigation }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadRecords = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const list = await getAdminOfflineServices();
      setRecords(list);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load offline service records'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadRecords();
    }, [loadRecords])
  );

  return (
    <ScreenContainer scroll={false}>
      {loading ? (
        <LoadingView message="Loading offline service records..." />
      ) : error ? (
        <ErrorView message={error} onRetry={() => loadRecords()} />
      ) : records.length === 0 ? (
        <EmptyView
          icon="cloud-off-outline"
          title="No offline service records"
          message="Offline services synced by mechanics or created by admin will appear here."
          actionLabel="Record Offline Service"
          onAction={() => navigation.navigate('RecordOfflineService')}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadRecords(true)} />
          }
        >
          {records.map((rec) => (
            <Card key={rec._id} style={styles.card}>
              <Card.Content style={styles.cardContent}>
                <View style={styles.rowBetween}>
                  <Text variant="titleSmall" style={styles.title}>
                    {rec.customerName}
                  </Text>
                  <StatusBadge
                    label={rec.paymentStatus.replace('_', ' ').toUpperCase()}
                    tone={rec.paymentStatus.startsWith('paid') ? 'success' : 'warning'}
                  />
                </View>
                <Text variant="bodySmall" style={styles.muted}>
                  {rec.vehicleDetails?.brand} {rec.vehicleDetails?.model} (
                  {rec.vehicleDetails?.registrationNumber}) •{' '}
                  {getCategoryLabel(rec.breakdownCategory)}
                </Text>
                <Text variant="bodyMedium" style={styles.body}>
                  {rec.workPerformed}
                </Text>
                <Text variant="bodySmall" style={styles.muted}>
                  Recorded by: {rec.createdBy?.name} ({rec.createdBy?.role}) • ₹{rec.charges}
                </Text>
              </Card.Content>
            </Card>
          ))}
        </ScrollView>
      )}

      <FAB
        icon="plus"
        label="New Record"
        style={styles.fab}
        color={COLORS.surface}
        onPress={() => navigation.navigate('RecordOfflineService')}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: SPACING.sm,
    paddingBottom: 96,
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
  title: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: SPACING.xs,
  },
  muted: {
    color: COLORS.textSecondary,
  },
  body: {
    color: COLORS.textPrimary,
  },
  fab: {
    position: 'absolute',
    right: SPACING.lg,
    bottom: SPACING.lg,
    backgroundColor: COLORS.primary,
  },
});
