import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Button, Card, FAB, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { EmptyView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { getCategoryLabel } from '../../constants/domain';
import { useAuth } from '../../context/AuthContext';
import { useNetwork } from '../../context/NetworkContext';
import {
  acceptServerCopyForConflict,
  listLocalOfflineServiceRecords,
  SYNC_STATUS,
  syncPendingOfflineRecords,
} from '../../services/offlineSyncService';

const SYNC_TONE = {
  LOCAL_ONLY: 'warning',
  PENDING_SYNC: 'warning',
  SYNCING: 'info',
  SYNCED: 'success',
  FAILED: 'danger',
  CONFLICT: 'danger',
};

export default function OfflineRecordsListScreen({ navigation }) {
  const { user } = useAuth();
  const { isOnline } = useNetwork();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncSummary, setSyncSummary] = useState('');

  const loadRecords = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const list = user?._id ? await listLocalOfflineServiceRecords(user._id) : [];
        setRecords(list);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user?._id]
  );

  useFocusEffect(
    useCallback(() => {
      loadRecords();
    }, [loadRecords])
  );

  const handleSyncNow = async () => {
    if (!user?._id || !isOnline) return;
    setSyncing(true);
    setSyncSummary('');
    try {
      const outcome = await syncPendingOfflineRecords(user._id, { forceRetry: true });
      setSyncSummary(
        `Synced: ${outcome.synced}, Conflicts: ${outcome.conflicts}, Failed: ${outcome.failed}`
      );
      await loadRecords(true);
    } finally {
      setSyncing(false);
    }
  };

  const handleResolveConflict = async (localId) => {
    await acceptServerCopyForConflict(localId);
    await loadRecords(true);
  };

  const pendingCount = records.filter((r) => r.sync_status !== SYNC_STATUS.SYNCED).length;

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading offline service records..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll={false}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text variant="headlineSmall" style={styles.title}>
            Offline Services
          </Text>
          <Text variant="bodySmall" style={styles.muted}>
            {pendingCount} pending sync • Stored in local SQLite
          </Text>
        </View>
        <Button
          mode="contained"
          compact
          icon="cloud-sync"
          loading={syncing}
          disabled={!isOnline || syncing || pendingCount === 0}
          onPress={handleSyncNow}
        >
          Sync ({pendingCount})
        </Button>
      </View>

      {syncSummary ? (
        <Text variant="bodySmall" style={styles.summaryText}>
          {syncSummary}
        </Text>
      ) : null}

      {records.length === 0 ? (
        <EmptyView
          icon="file-document-edit-outline"
          title="No offline service records"
          message="Record roadside services done in zero-connectivity areas and sync them automatically when online."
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
            <Card key={rec.local_id} style={styles.card}>
              <Card.Content style={styles.cardContent}>
                <View style={styles.rowBetween}>
                  <Text variant="titleMedium" style={styles.customerName}>
                    {rec.customer_name}
                  </Text>
                  <StatusBadge
                    label={rec.sync_status}
                    tone={SYNC_TONE[rec.sync_status] || 'info'}
                  />
                </View>

                <Text variant="bodySmall" style={styles.muted}>
                  {rec.vehicleDetails?.brand} {rec.vehicleDetails?.model} (
                  {rec.vehicleDetails?.registrationNumber}) •{' '}
                  {getCategoryLabel(rec.breakdown_category)}
                </Text>

                <Text variant="bodyMedium" style={styles.workText}>
                  {rec.work_performed}
                </Text>

                <Text variant="labelLarge" style={styles.amount}>
                  ₹{rec.charges} • {rec.payment_status.replace('_', ' ').toUpperCase()}
                </Text>

                {rec.last_error ? (
                  <Text variant="bodySmall" style={styles.errorText}>
                    {rec.last_error}
                  </Text>
                ) : null}

                {rec.sync_status === SYNC_STATUS.CONFLICT ? (
                  <Button
                    mode="outlined"
                    onPress={() => handleResolveConflict(rec.local_id)}
                    style={styles.conflictBtn}
                  >
                    Accept Server Copy & Mark Synced
                  </Button>
                ) : null}
              </Card.Content>
            </Card>
          ))}
        </ScrollView>
      )}

      <FAB
        icon="plus"
        label="Record Offline"
        style={styles.fab}
        color={COLORS.surface}
        onPress={() => navigation.navigate('RecordOfflineService')}
      />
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
  summaryText: {
    color: COLORS.primaryDark,
    fontWeight: '600',
    marginBottom: SPACING.sm,
  },
  list: {
    gap: SPACING.md,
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
  customerName: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: SPACING.xs,
  },
  workText: {
    color: COLORS.textPrimary,
  },
  amount: {
    color: COLORS.success,
  },
  errorText: {
    color: COLORS.emergency,
  },
  conflictBtn: {
    marginTop: SPACING.xs,
  },
  fab: {
    position: 'absolute',
    right: SPACING.lg,
    bottom: SPACING.lg,
    backgroundColor: COLORS.primary,
  },
});
