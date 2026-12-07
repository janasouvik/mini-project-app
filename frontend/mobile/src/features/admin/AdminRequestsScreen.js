import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Card, Chip, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { EmptyView, ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { getCategoryLabel, REQUEST_STATUS_META } from '../../constants/domain';
import { getAdminRequests } from '../../services/adminService';
import { extractErrorMessage } from '../../services/apiClient';

const FILTERS = ['all', 'pending', 'accepted', 'in_progress', 'completed', 'cancelled'];

export default function AdminRequestsScreen({ navigation }) {
  const [requests, setRequests] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadRequests = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const params = filter === 'all' ? {} : { status: filter };
        const list = await getAdminRequests(params);
        setRequests(list);
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to load requests'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [filter]
  );

  useFocusEffect(
    useCallback(() => {
      loadRequests();
    }, [loadRequests])
  );

  return (
    <ScreenContainer scroll={false}>
      <Text variant="headlineSmall" style={styles.title}>
        Service Requests
      </Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterStrip}>
        <View style={styles.filterRow}>
          {FILTERS.map((f) => (
            <Chip key={f} compact selected={filter === f} onPress={() => setFilter(f)}>
              {f.replace('_', ' ').toUpperCase()}
            </Chip>
          ))}
        </View>
      </ScrollView>

      {loading ? (
        <LoadingView message="Loading platform requests..." />
      ) : error ? (
        <ErrorView message={error} onRetry={() => loadRequests()} />
      ) : requests.length === 0 ? (
        <EmptyView icon="clipboard-outline" title="No service requests found" />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadRequests(true)} />
          }
        >
          {requests.map((req) => {
            const meta = REQUEST_STATUS_META[req.status] || { label: req.status, tone: 'info' };
            return (
              <Card
                key={req._id}
                style={styles.card}
                onPress={() => navigation.navigate('ServiceDetails', { requestId: req._id })}
              >
                <Card.Content style={styles.cardContent}>
                  <View style={styles.rowBetween}>
                    <Text variant="labelLarge" style={styles.code}>
                      {req.requestCode}
                    </Text>
                    <StatusBadge label={meta.label} tone={meta.tone} />
                  </View>
                  <Text variant="titleSmall" style={styles.category}>
                    {getCategoryLabel(req.breakdownCategory)}
                  </Text>
                  <Text variant="bodySmall" style={styles.muted}>
                    Customer: {req.customerId?.name} • Mechanic:{' '}
                    {req.mechanicId?.name || 'Unassigned'}
                  </Text>
                  <Text variant="bodySmall" style={styles.muted}>
                    {req.addressText}
                  </Text>
                </Card.Content>
              </Card>
            );
          })}
        </ScrollView>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  filterStrip: {
    maxHeight: 44,
    marginBottom: SPACING.sm,
  },
  filterRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  list: {
    gap: SPACING.sm,
    paddingBottom: SPACING.xxl,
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
  category: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  muted: {
    color: COLORS.textSecondary,
  },
});
