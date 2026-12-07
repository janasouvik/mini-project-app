import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Button, Card, Chip, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { EmptyView, ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { getCategoryLabel, REQUEST_STATUS_META } from '../../constants/domain';
import { useAuth } from '../../context/AuthContext';
import { useNetwork } from '../../context/NetworkContext';
import { listServiceRequests } from '../../services/requestService';
import {
  deleteLocalBreakdownDraft,
  listLocalBreakdownDrafts,
  submitLocalBreakdownDraft,
} from '../../services/offlineSyncService';
import { extractErrorMessage } from '../../services/apiClient';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

export default function ServiceHistoryScreen({ navigation }) {
  const { user } = useAuth();
  const { isOnline } = useNetwork();
  const [requests, setRequests] = useState([]);
  const [localDrafts, setLocalDrafts] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submittingDraftId, setSubmittingDraftId] = useState(null);
  const [error, setError] = useState('');

  const loadRequests = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');

      try {
        const drafts = user?._id ? await listLocalBreakdownDrafts(user._id) : [];
        setLocalDrafts(drafts);

        if (!isOnline) {
          setRequests([]);
          return;
        }

        const params = statusFilter === 'all' ? {} : { status: statusFilter };
        const data = await listServiceRequests(params);
        setRequests(data.requests || []);
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to load service requests'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [statusFilter, user?._id, isOnline]
  );

  useFocusEffect(
    useCallback(() => {
      loadRequests();
    }, [loadRequests])
  );

  const handleSubmitDraft = async (draft) => {
    setSubmittingDraftId(draft.local_id);
    setError('');
    try {
      const created = await submitLocalBreakdownDraft(draft.local_id);
      await loadRequests(true);
      navigation.navigate('ServiceDetails', { requestId: created._id });
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to submit local draft'));
      await loadRequests(true);
    } finally {
      setSubmittingDraftId(null);
    }
  };

  const handleDeleteDraft = async (localId) => {
    await deleteLocalBreakdownDraft(localId);
    await loadRequests(true);
  };

  return (
    <ScreenContainer scroll={false}>
      <Text variant="headlineSmall" style={styles.title}>
        Service Requests
      </Text>

      <View style={styles.filterRow}>
        {FILTERS.map((f) => (
          <Chip
            key={f.key}
            selected={statusFilter === f.key}
            onPress={() => setStatusFilter(f.key)}
            compact
          >
            {f.label}
          </Chip>
        ))}
      </View>

      {error ? (
        <Text variant="bodySmall" style={styles.inlineError}>
          {error}
        </Text>
      ) : null}

      {loading ? (
        <LoadingView message="Loading service requests..." />
      ) : error && requests.length === 0 && localDrafts.length === 0 ? (
        <ErrorView message={error} onRetry={() => loadRequests()} />
      ) : requests.length === 0 && localDrafts.length === 0 ? (
        <EmptyView
          icon="clipboard-text-outline"
          title="No service requests found"
          message="Your breakdown requests and service history will appear here."
          actionLabel="Report Breakdown"
          onAction={() => navigation.navigate('BreakdownReport')}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadRequests(true)} />
          }
        >
          {localDrafts.map((draft) => (
            <Card key={draft.local_id} style={[styles.card, styles.draftCard]}>
              <Card.Content style={styles.cardContent}>
                <View style={styles.topRow}>
                  <Text variant="labelLarge" style={styles.draftLabel}>
                    SAVED LOCALLY (NOT SUBMITTED)
                  </Text>
                  <StatusBadge
                    label={draft.sync_status}
                    tone={draft.sync_status === 'FAILED' ? 'danger' : 'warning'}
                  />
                </View>

                <Text variant="titleMedium" style={styles.category}>
                  {getCategoryLabel(draft.breakdown_category)}
                </Text>
                <Text variant="bodySmall" style={styles.meta}>
                  Vehicle: {draft.vehicle_label || 'Not selected'} • {draft.address_text}
                </Text>
                {draft.last_error ? (
                  <Text variant="bodySmall" style={styles.inlineError}>
                    Last error: {draft.last_error}
                  </Text>
                ) : null}

                <View style={styles.draftActions}>
                  <Button
                    mode="outlined"
                    textColor={COLORS.emergency}
                    onPress={() => handleDeleteDraft(draft.local_id)}
                    style={styles.halfBtn}
                  >
                    Discard
                  </Button>
                  <Button
                    mode="contained"
                    disabled={!isOnline || submittingDraftId === draft.local_id}
                    loading={submittingDraftId === draft.local_id}
                    onPress={() => handleSubmitDraft(draft)}
                    style={styles.halfBtn}
                  >
                    {isOnline ? 'Submit Now' : 'Waiting for Net'}
                  </Button>
                </View>
              </Card.Content>
            </Card>
          ))}

          {requests.map((item) => {
            const statusMeta = REQUEST_STATUS_META[item.status] || {
              label: item.status,
              tone: 'info',
            };
            return (
              <Card
                key={item._id}
                style={styles.card}
                onPress={() => navigation.navigate('ServiceDetails', { requestId: item._id })}
              >
                <Card.Content style={styles.cardContent}>
                  <View style={styles.topRow}>
                    <Text variant="labelLarge" style={styles.code}>
                      {item.requestCode}
                    </Text>
                    <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
                  </View>

                  <Text variant="titleMedium" style={styles.category}>
                    {getCategoryLabel(item.breakdownCategory)}
                    {item.isEmergency ? ' • EMERGENCY' : ''}
                  </Text>

                  {item.vehicleId ? (
                    <Text variant="bodyMedium" style={styles.meta}>
                      Vehicle: {item.vehicleId.brand} {item.vehicleId.model} (
                      {item.vehicleId.registrationNumber})
                    </Text>
                  ) : null}

                  <Text variant="bodySmall" style={styles.meta} numberOfLines={2}>
                    Location: {item.addressText}
                  </Text>

                  <Text variant="bodySmall" style={styles.date}>
                    {new Date(item.createdAt).toLocaleString()}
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
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    marginBottom: SPACING.md,
  },
  inlineError: {
    color: COLORS.emergency,
    marginBottom: SPACING.xs,
  },
  list: {
    gap: SPACING.md,
    paddingBottom: SPACING.xxl,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  draftCard: {
    borderWidth: 1,
    borderColor: COLORS.warning,
    backgroundColor: COLORS.warningLight,
  },
  cardContent: {
    gap: SPACING.xs,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  draftLabel: {
    color: COLORS.warning,
    fontWeight: '700',
    flex: 1,
    marginRight: SPACING.xs,
  },
  draftActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  halfBtn: {
    flex: 1,
  },
  code: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  category: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  meta: {
    color: COLORS.textSecondary,
  },
  date: {
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
});
