import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Card, Chip, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { EmptyView, ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { getAdminMechanics } from '../../services/adminService';
import { extractErrorMessage } from '../../services/apiClient';

const STATUS_FILTERS = ['all', 'pending', 'approved', 'rejected', 'suspended'];
const TONE_MAP = {
  approved: 'success',
  pending: 'warning',
  rejected: 'danger',
  suspended: 'danger',
};

export default function AdminMechanicsScreen({ navigation }) {
  const [mechanics, setMechanics] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadMechanics = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const params = filter === 'all' ? {} : { verificationStatus: filter };
        const list = await getAdminMechanics(params);
        setMechanics(list);
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to load mechanics'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [filter]
  );

  useFocusEffect(
    useCallback(() => {
      loadMechanics();
    }, [loadMechanics])
  );

  return (
    <ScreenContainer scroll={false}>
      <Text variant="headlineSmall" style={styles.title}>
        Mechanic Management
      </Text>

      <View style={styles.filterRow}>
        {STATUS_FILTERS.map((s) => (
          <Chip key={s} compact selected={filter === s} onPress={() => setFilter(s)}>
            {s.toUpperCase()}
          </Chip>
        ))}
      </View>

      {loading ? (
        <LoadingView message="Loading mechanics..." />
      ) : error ? (
        <ErrorView message={error} onRetry={() => loadMechanics()} />
      ) : mechanics.length === 0 ? (
        <EmptyView icon="account-wrench-outline" title="No mechanics found" />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadMechanics(true)} />
          }
        >
          {mechanics.map((m) => (
            <Card
              key={m._id}
              style={styles.card}
              onPress={() =>
                navigation.navigate('AdminMechanicVerification', { mechanicProfile: m })
              }
            >
              <Card.Content style={styles.cardContent}>
                <View style={styles.rowBetween}>
                  <Text variant="titleMedium" style={styles.name}>
                    {m.userId?.name || 'Mechanic'}
                  </Text>
                  <StatusBadge
                    label={m.verificationStatus.toUpperCase()}
                    tone={TONE_MAP[m.verificationStatus] || 'info'}
                  />
                </View>
                <Text variant="bodySmall" style={styles.muted}>
                  {m.workshopName || m.address} • {m.experience} yrs exp
                </Text>
                <Text variant="bodySmall" style={styles.muted}>
                  {m.userId?.email} • {m.userId?.phone}
                </Text>
                <Text variant="bodySmall" style={styles.muted}>
                  Rating: {(m.averageRating || 0).toFixed(1)} ★ ({m.totalReviews || 0}) • Jobs:{' '}
                  {m.completedJobsCount || 0}
                </Text>
              </Card.Content>
            </Card>
          ))}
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
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    marginBottom: SPACING.md,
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
  name: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: SPACING.xs,
  },
  muted: {
    color: COLORS.textSecondary,
  },
});
