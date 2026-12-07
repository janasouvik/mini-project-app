import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Card, FAB, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { EmptyView, ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { listMyComplaints } from '../../services/billingReviewService';
import { extractErrorMessage } from '../../services/apiClient';

const TONE = {
  open: 'danger',
  under_review: 'warning',
  resolved: 'success',
  closed: 'info',
};

export default function ComplaintsScreen({ navigation }) {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadComplaints = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const list = await listMyComplaints();
      setComplaints(list);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load complaints'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadComplaints();
    }, [loadComplaints])
  );

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading your complaints..." />
      </ScreenContainer>
    );
  }

  if (error) {
    return (
      <ScreenContainer scroll={false}>
        <ErrorView message={error} onRetry={() => loadComplaints()} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll={false}>
      {complaints.length === 0 ? (
        <EmptyView
          icon="shield-check-outline"
          title="No complaints filed"
          message="If you experience an issue with any roadside service, you can raise a complaint here."
          actionLabel="Raise a Complaint"
          onAction={() => navigation.navigate('FileComplaint')}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadComplaints(true)} />
          }
        >
          {complaints.map((c) => (
            <Card key={c._id} style={styles.card}>
              <Card.Content style={styles.cardContent}>
                <View style={styles.rowBetween}>
                  <Text variant="titleSmall" style={styles.subject} numberOfLines={1}>
                    {c.subject}
                  </Text>
                  <StatusBadge
                    label={c.status.replace('_', ' ').toUpperCase()}
                    tone={TONE[c.status] || 'info'}
                  />
                </View>
                {c.serviceRequestId?.requestCode ? (
                  <Text variant="bodySmall" style={styles.code}>
                    Request: {c.serviceRequestId.requestCode}
                  </Text>
                ) : null}
                <Text variant="bodyMedium" style={styles.body}>
                  {c.description}
                </Text>
                {c.adminResponse ? (
                  <View style={styles.responseBox}>
                    <Text variant="labelMedium" style={styles.responseLabel}>
                      Admin Response:
                    </Text>
                    <Text variant="bodySmall" style={styles.body}>
                      {c.adminResponse}
                    </Text>
                  </View>
                ) : null}
              </Card.Content>
            </Card>
          ))}
        </ScrollView>
      )}

      <FAB
        icon="plus"
        label="New Complaint"
        style={styles.fab}
        color={COLORS.surface}
        onPress={() => navigation.navigate('FileComplaint')}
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
  subject: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: SPACING.xs,
  },
  code: {
    color: COLORS.primaryDark,
    fontWeight: '600',
  },
  body: {
    color: COLORS.textPrimary,
  },
  responseBox: {
    backgroundColor: COLORS.primaryLight,
    padding: SPACING.sm,
    borderRadius: 8,
    marginTop: SPACING.xs,
  },
  responseLabel: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  fab: {
    position: 'absolute',
    right: SPACING.lg,
    bottom: SPACING.lg,
    backgroundColor: COLORS.primary,
  },
});
