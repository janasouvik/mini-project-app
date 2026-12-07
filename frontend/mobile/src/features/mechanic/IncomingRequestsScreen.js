import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Button, Card, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { EmptyView, ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { getCategoryLabel } from '../../constants/domain';
import {
  acceptRequest,
  getMechanicRequests,
  rejectRequest,
} from '../../services/mechanicService';
import { extractErrorMessage } from '../../services/apiClient';

export default function IncomingRequestsScreen({ navigation }) {
  const [verificationStatus, setVerificationStatus] = useState('pending');
  const [incoming, setIncoming] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [error, setError] = useState('');

  const loadIncoming = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const data = await getMechanicRequests();
      setVerificationStatus(data.verificationStatus);
      setIncoming(data.incomingRequests || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load incoming requests'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadIncoming();
    }, [loadIncoming])
  );

  const handleAccept = async (requestId) => {
    setActionId(requestId);
    setError('');
    try {
      await acceptRequest(requestId);
      navigation.navigate('ActiveJob');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to accept request'));
      await loadIncoming(true);
    } finally {
      setActionId(null);
    }
  };

  const handleReject = async (requestId) => {
    setActionId(requestId);
    setError('');
    try {
      await rejectRequest(requestId);
      await loadIncoming(true);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to decline request'));
    } finally {
      setActionId(null);
    }
  };

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Checking incoming requests..." />
      </ScreenContainer>
    );
  }

  if (error && incoming.length === 0) {
    return (
      <ScreenContainer scroll={false}>
        <ErrorView message={error} onRetry={() => loadIncoming()} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll={false}>
      <Text variant="headlineSmall" style={styles.title}>
        Incoming Requests
      </Text>

      {error ? (
        <Text variant="bodySmall" style={styles.inlineError}>
          {error}
        </Text>
      ) : null}

      {verificationStatus !== 'approved' ? (
        <EmptyView
          icon="shield-clock-outline"
          title="Verification Pending"
          message="Incoming roadside breakdown requests will appear once an admin verifies your account."
        />
      ) : incoming.length === 0 ? (
        <EmptyView
          icon="bell-sleep-outline"
          title="No incoming requests"
          message="Stay online to receive nearby breakdown alerts."
          actionLabel="Refresh"
          onAction={() => loadIncoming(true)}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadIncoming(true)} />
          }
        >
          {incoming.map((req) => (
            <Card key={req._id} style={styles.card}>
              <Card.Content style={styles.cardContent}>
                <View style={styles.rowBetween}>
                  <Text variant="labelLarge" style={styles.code}>
                    {req.requestCode}
                  </Text>
                  {req.isEmergency ? (
                    <StatusBadge label="EMERGENCY" tone="danger" />
                  ) : (
                    <StatusBadge label="PENDING" tone="warning" />
                  )}
                </View>

                <Text variant="titleMedium" style={styles.category}>
                  {getCategoryLabel(req.breakdownCategory)}
                </Text>

                <Text variant="bodyMedium" style={styles.bodyText}>
                  {req.description}
                </Text>

                {req.vehicleId ? (
                  <Text variant="bodySmall" style={styles.muted}>
                    Vehicle: {req.vehicleId.brand} {req.vehicleId.model} ({req.vehicleId.fuelType})
                  </Text>
                ) : null}

                <Text variant="bodySmall" style={styles.muted}>
                  Customer: {req.customerId?.name} • Location: {req.addressText}
                </Text>

                <View style={styles.actionRow}>
                  <Button
                    mode="outlined"
                    textColor={COLORS.emergency}
                    disabled={actionId === req._id}
                    onPress={() => handleReject(req._id)}
                    style={styles.halfBtn}
                  >
                    Reject
                  </Button>
                  <Button
                    mode="contained"
                    loading={actionId === req._id}
                    disabled={actionId === req._id}
                    onPress={() => handleAccept(req._id)}
                    style={styles.halfBtn}
                  >
                    Accept Job
                  </Button>
                </View>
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
    marginBottom: SPACING.md,
  },
  inlineError: {
    color: COLORS.emergency,
    marginBottom: SPACING.sm,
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
  bodyText: {
    color: COLORS.textPrimary,
  },
  muted: {
    color: COLORS.textSecondary,
  },
  actionRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  halfBtn: {
    flex: 1,
  },
});
