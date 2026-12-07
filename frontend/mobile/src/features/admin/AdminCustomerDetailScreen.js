import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Button, Card, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import {
  getAdminCustomerDetail,
  updateAdminCustomerStatus,
} from '../../services/adminService';
import { extractErrorMessage } from '../../services/apiClient';

export default function AdminCustomerDetailScreen({ route }) {
  const { customerId } = route.params;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getAdminCustomerDetail(customerId);
      setData(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load customer details'));
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useFocusEffect(
    useCallback(() => {
      loadDetail();
    }, [loadDetail])
  );

  const toggleStatus = async (accountStatus) => {
    setUpdating(true);
    try {
      await updateAdminCustomerStatus(customerId, {
        accountStatus,
        reason: `Updated by admin to ${accountStatus}`,
      });
      await loadDetail();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update status'));
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading customer profile..." />
      </ScreenContainer>
    );
  }

  if (error && !data) {
    return (
      <ScreenContainer scroll={false}>
        <ErrorView message={error} onRetry={loadDetail} />
      </ScreenContainer>
    );
  }

  const { customer, vehicles, requests } = data;
  const isSuspended = customer.accountStatus !== 'active';

  return (
    <ScreenContainer>
      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <View style={styles.rowBetween}>
            <Text variant="titleLarge" style={styles.title}>
              {customer.name}
            </Text>
            <StatusBadge
              label={customer.accountStatus.toUpperCase()}
              tone={isSuspended ? 'danger' : 'success'}
            />
          </View>
          <Text variant="bodyMedium" style={styles.muted}>
            {customer.email} • {customer.phone}
          </Text>

          <Button
            mode="contained"
            buttonColor={isSuspended ? COLORS.success : COLORS.emergency}
            loading={updating}
            disabled={updating}
            onPress={() => toggleStatus(isSuspended ? 'active' : 'suspended')}
            style={styles.actionBtn}
          >
            {isSuspended ? 'Reactivate Customer' : 'Suspend Customer'}
          </Button>
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <Text variant="titleMedium" style={styles.sectionTitle}>
            Registered Vehicles ({vehicles.length})
          </Text>
          {vehicles.length === 0 ? (
            <Text variant="bodySmall" style={styles.muted}>
              No vehicles registered.
            </Text>
          ) : (
            vehicles.map((v) => (
              <Text key={v._id} variant="bodySmall" style={styles.muted}>
                • {v.brand} {v.model} ({v.registrationNumber})
              </Text>
            ))
          )}
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <Text variant="titleMedium" style={styles.sectionTitle}>
            Service Requests ({requests.length})
          </Text>
          {requests.length === 0 ? (
            <Text variant="bodySmall" style={styles.muted}>
              No service requests yet.
            </Text>
          ) : (
            requests.map((r) => (
              <Text key={r._id} variant="bodySmall" style={styles.muted}>
                • {r.requestCode} — {r.status.toUpperCase()} ({r.breakdownCategory})
              </Text>
            ))
          )}
        </Card.Content>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    marginBottom: SPACING.md,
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
  },
  sectionTitle: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  muted: {
    color: COLORS.textSecondary,
  },
  actionBtn: {
    marginTop: SPACING.sm,
  },
});
