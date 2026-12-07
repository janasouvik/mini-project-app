import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Card, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { EmptyView, ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { getAdminPayments } from '../../services/adminService';
import { extractErrorMessage } from '../../services/apiClient';

export default function AdminPaymentsScreen() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadPayments = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const list = await getAdminPayments();
      setPayments(list);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load payment records'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadPayments();
    }, [loadPayments])
  );

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading payments..." />
      </ScreenContainer>
    );
  }

  if (error) {
    return (
      <ScreenContainer scroll={false}>
        <ErrorView message={error} onRetry={() => loadPayments()} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll={false}>
      {payments.length === 0 ? (
        <EmptyView icon="cash-remove" title="No payment records yet" />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadPayments(true)} />
          }
        >
          {payments.map((p) => (
            <Card key={p._id} style={styles.card}>
              <Card.Content style={styles.cardContent}>
                <View style={styles.rowBetween}>
                  <Text variant="titleMedium" style={styles.amount}>
                    ₹{p.amount} ({p.paymentMethod.toUpperCase()})
                  </Text>
                  <StatusBadge
                    label={p.paymentStatus.replace('_', ' ').toUpperCase()}
                    tone={p.paymentStatus.includes('paid') ? 'success' : 'warning'}
                  />
                </View>
                <Text variant="bodySmall" style={styles.muted}>
                  Request: {p.serviceRequestId?.requestCode || 'N/A'}
                </Text>
                <Text variant="bodySmall" style={styles.muted}>
                  Customer: {p.customerId?.name} • Mechanic: {p.mechanicId?.name}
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
  amount: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  muted: {
    color: COLORS.textSecondary,
  },
});
