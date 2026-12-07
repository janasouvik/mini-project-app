import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Card, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { EmptyView, ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { getCategoryLabel, REQUEST_STATUS_META } from '../../constants/domain';
import { getMechanicRequests } from '../../services/mechanicService';
import { extractErrorMessage } from '../../services/apiClient';

export default function CompletedJobsScreen({ navigation }) {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadJobs = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const data = await getMechanicRequests();
      setJobs(data.assignedJobs || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load job history'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadJobs();
    }, [loadJobs])
  );

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading your jobs..." />
      </ScreenContainer>
    );
  }

  if (error && jobs.length === 0) {
    return (
      <ScreenContainer scroll={false}>
        <ErrorView message={error} onRetry={() => loadJobs()} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll={false}>
      <Text variant="headlineSmall" style={styles.title}>
        Assigned & Completed Jobs
      </Text>

      {jobs.length === 0 ? (
        <EmptyView
          icon="history"
          title="No jobs yet"
          message="Accepted and completed roadside repairs will be listed here."
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadJobs(true)} />
          }
        >
          {jobs.map((job) => {
            const meta = REQUEST_STATUS_META[job.status] || { label: job.status, tone: 'info' };
            return (
              <Card
                key={job._id}
                style={styles.card}
                onPress={() =>
                  job.status === 'completed'
                    ? navigation.navigate('BillDetails', { requestId: job._id })
                    : null
                }
              >
                <Card.Content style={styles.cardContent}>
                  <View style={styles.rowBetween}>
                    <Text variant="labelLarge" style={styles.code}>
                      {job.requestCode}
                    </Text>
                    <StatusBadge label={meta.label} tone={meta.tone} />
                  </View>

                  <Text variant="titleMedium" style={styles.category}>
                    {getCategoryLabel(job.breakdownCategory)}
                  </Text>

                  <Text variant="bodySmall" style={styles.muted}>
                    Customer: {job.customerId?.name} • {job.addressText}
                  </Text>

                  {job.workPerformed ? (
                    <Text variant="bodyMedium" style={styles.workText}>
                      Work: {job.workPerformed}
                    </Text>
                  ) : null}

                  {job.finalCost !== null && job.finalCost !== undefined ? (
                    <Text variant="labelLarge" style={styles.amount}>
                      Amount: ₹{job.finalCost} ({job.paymentStatus?.toUpperCase()})
                    </Text>
                  ) : null}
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
    marginBottom: SPACING.md,
  },
  list: {
    gap: SPACING.md,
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
  workText: {
    color: COLORS.textPrimary,
    marginTop: SPACING.xs,
  },
  amount: {
    color: COLORS.success,
    marginTop: SPACING.xs,
  },
});
