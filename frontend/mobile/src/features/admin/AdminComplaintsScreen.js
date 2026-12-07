import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Card, Chip, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { EmptyView, ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { getAdminComplaints } from '../../services/adminService';
import { extractErrorMessage } from '../../services/apiClient';

const STATUS_FILTERS = ['all', 'open', 'under_review', 'resolved', 'closed'];
const TONE = {
  open: 'danger',
  under_review: 'warning',
  resolved: 'success',
  closed: 'info',
};

export default function AdminComplaintsScreen({ navigation }) {
  const [complaints, setComplaints] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadComplaints = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const params = filter === 'all' ? {} : { status: filter };
        const list = await getAdminComplaints(params);
        setComplaints(list);
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to load complaints'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [filter]
  );

  useFocusEffect(
    useCallback(() => {
      loadComplaints();
    }, [loadComplaints])
  );

  return (
    <ScreenContainer scroll={false}>
      <Text variant="headlineSmall" style={styles.title}>
        Complaints
      </Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterStrip}>
        <View style={styles.filterRow}>
          {STATUS_FILTERS.map((s) => (
            <Chip key={s} compact selected={filter === s} onPress={() => setFilter(s)}>
              {s.replace('_', ' ').toUpperCase()}
            </Chip>
          ))}
        </View>
      </ScrollView>

      {loading ? (
        <LoadingView message="Loading complaints..." />
      ) : error ? (
        <ErrorView message={error} onRetry={() => loadComplaints()} />
      ) : complaints.length === 0 ? (
        <EmptyView icon="check-circle-outline" title="No complaints in this view" />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadComplaints(true)} />
          }
        >
          {complaints.map((item) => (
            <Card
              key={item._id}
              style={styles.card}
              onPress={() => navigation.navigate('AdminComplaintDetail', { complaint: item })}
            >
              <Card.Content style={styles.cardContent}>
                <View style={styles.rowBetween}>
                  <Text variant="titleSmall" style={styles.subject} numberOfLines={1}>
                    {item.subject}
                  </Text>
                  <StatusBadge
                    label={item.status.replace('_', ' ').toUpperCase()}
                    tone={TONE[item.status] || 'info'}
                  />
                </View>
                <Text variant="bodySmall" style={styles.muted}>
                  Customer: {item.customerId?.name} • {new Date(item.createdAt).toLocaleDateString()}
                </Text>
                <Text variant="bodySmall" style={styles.body} numberOfLines={2}>
                  {item.description}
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
  subject: {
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
});
