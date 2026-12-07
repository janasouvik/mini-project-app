import React, { useCallback, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Button, Card, Dialog, Divider, Portal, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import StatusBadge from '../../components/StatusBadge';
import { ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { getCategoryLabel, REQUEST_STATUS_META } from '../../constants/domain';
import { cancelServiceRequest, getServiceRequestDetail } from '../../services/requestService';
import { extractErrorMessage } from '../../services/apiClient';

export default function ServiceDetailsScreen({ navigation, route }) {
  const { requestId } = route.params;
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getServiceRequestDetail(requestId);
      setDetail(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load service request details'));
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useFocusEffect(
    useCallback(() => {
      loadDetail();
    }, [loadDetail])
  );

  const handleCancel = async () => {
    setCancelling(true);
    try {
      const updated = await cancelServiceRequest(
        requestId,
        cancelReason.trim() || 'Cancelled by customer'
      );
      setDetail(updated);
      setCancelModalOpen(false);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to cancel request'));
      setCancelModalOpen(false);
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading service details..." />
      </ScreenContainer>
    );
  }

  if (error && !detail) {
    return (
      <ScreenContainer scroll={false}>
        <ErrorView message={error} onRetry={loadDetail} />
      </ScreenContainer>
    );
  }

  const statusMeta = REQUEST_STATUS_META[detail.status] || {
    label: detail.status,
    tone: 'info',
  };
  const canCancel = ['pending', 'accepted'].includes(detail.status);

  return (
    <ScreenContainer>
      {error ? (
        <Text variant="bodySmall" style={styles.inlineError}>
          {error}
        </Text>
      ) : null}

      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <View style={styles.rowBetween}>
            <Text variant="titleMedium" style={styles.code}>
              {detail.requestCode}
            </Text>
            <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
          </View>

          <Text variant="headlineSmall" style={styles.category}>
            {getCategoryLabel(detail.breakdownCategory)}
          </Text>

          {detail.isEmergency ? <StatusBadge label="EMERGENCY PRIORITY" tone="danger" /> : null}

          <Text variant="bodyMedium" style={styles.bodyText}>
            {detail.description}
          </Text>

          <Divider style={styles.divider} />

          <Text variant="labelLarge" style={styles.label}>
            Location
          </Text>
          <Text variant="bodyMedium" style={styles.muted}>
            {detail.addressText} ({detail.locationSource?.toUpperCase()})
          </Text>

          <Text variant="labelLarge" style={styles.label}>
            Contact Phone
          </Text>
          <Text variant="bodyMedium" style={styles.muted}>
            {detail.contactPhone}
          </Text>

          {detail.additionalInstructions ? (
            <>
              <Text variant="labelLarge" style={styles.label}>
                Additional Instructions
              </Text>
              <Text variant="bodyMedium" style={styles.muted}>
                {detail.additionalInstructions}
              </Text>
            </>
          ) : null}
        </Card.Content>
      </Card>

      {detail.vehicleId ? (
        <Card style={styles.card}>
          <Card.Content style={styles.cardContent}>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Vehicle Details
            </Text>
            <Text variant="bodyMedium" style={styles.bodyText}>
              {detail.vehicleId.brand} {detail.vehicleId.model} ({detail.vehicleId.manufacturingYear})
            </Text>
            <Text variant="bodyMedium" style={styles.muted}>
              Reg: {detail.vehicleId.registrationNumber} • Fuel:{' '}
              {detail.vehicleId.fuelType?.toUpperCase()}
            </Text>
          </Card.Content>
        </Card>
      ) : null}

      {detail.mechanicId ? (
        <Card style={styles.card}>
          <Card.Content style={styles.cardContent}>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Assigned Mechanic
            </Text>
            <Text variant="bodyLarge" style={styles.bodyText}>
              {detail.mechanicId.name}
            </Text>
            {detail.mechanicProfile?.workshopName ? (
              <Text variant="bodyMedium" style={styles.muted}>
                Workshop: {detail.mechanicProfile.workshopName}
              </Text>
            ) : null}
            <Button
              mode="outlined"
              icon="phone"
              onPress={() => Linking.openURL(`tel:${detail.mechanicId.phone}`)}
              style={styles.callBtn}
            >
              Call Mechanic ({detail.mechanicId.phone})
            </Button>
            {['accepted', 'en_route', 'arrived', 'in_progress'].includes(detail.status) ? (
              <Button
                mode="contained"
                icon="map-marker-path"
                onPress={() =>
                  navigation.navigate('ActiveServiceTracking', { requestId: detail._id })
                }
                style={styles.callBtn}
              >
                Track Mechanic on Map
              </Button>
            ) : null}
          </Card.Content>
        </Card>
      ) : null}

      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <Text variant="titleMedium" style={styles.sectionTitle}>
            Status Timeline
          </Text>
          {(detail.statusHistory || []).map((entry) => (
            <View key={entry._id} style={styles.timelineItem}>
              <Text variant="labelLarge" style={styles.timelineStatus}>
                {REQUEST_STATUS_META[entry.newStatus]?.label || entry.newStatus}
              </Text>
              {entry.note ? (
                <Text variant="bodySmall" style={styles.muted}>
                  {entry.note}
                </Text>
              ) : null}
              <Text variant="bodySmall" style={styles.muted}>
                {new Date(entry.createdAt).toLocaleString()}
              </Text>
            </View>
          ))}
        </Card.Content>
      </Card>

      {detail.status === 'completed' ? (
        <Card style={styles.card}>
          <Card.Content style={styles.cardContent}>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Billing, Review & Support
            </Text>
            <Text variant="bodyMedium" style={styles.bodyText}>
              Final Amount: ₹{detail.finalCost ?? 0} • Payment:{' '}
              {(detail.payment?.paymentStatus || detail.paymentStatus || 'pending')
                .replace('_', ' ')
                .toUpperCase()}
            </Text>
            {detail.workPerformed ? (
              <Text variant="bodySmall" style={styles.muted}>
                Work Performed: {detail.workPerformed}
              </Text>
            ) : null}

            <Button
              mode="contained"
              icon="receipt"
              onPress={() => navigation.navigate('BillDetails', { requestId: detail._id })}
              style={styles.callBtn}
            >
              View Bill & Payment Status
            </Button>

            {detail.review ? (
              <Text variant="labelLarge" style={{ color: COLORS.warning, marginTop: SPACING.xs }}>
                Your Rating: {'★'.repeat(detail.review.rating)} ({detail.review.rating}/5)
              </Text>
            ) : (
              <Button
                mode="outlined"
                icon="star"
                onPress={() =>
                  navigation.navigate('SubmitReview', {
                    requestId: detail._id,
                    mechanicName: detail.mechanicId?.name,
                    requestCode: detail.requestCode,
                  })
                }
                style={styles.callBtn}
              >
                Rate & Review Mechanic
              </Button>
            )}

            <Button
              mode="outlined"
              icon="alert-circle-outline"
              textColor={COLORS.emergency}
              onPress={() =>
                navigation.navigate('FileComplaint', {
                  serviceRequestId: detail._id,
                  requestCode: detail.requestCode,
                })
              }
              style={styles.callBtn}
            >
              Raise a Complaint
            </Button>
          </Card.Content>
        </Card>
      ) : null}

      {canCancel ? (
        <Button
          mode="outlined"
          textColor={COLORS.emergency}
          onPress={() => setCancelModalOpen(true)}
          contentStyle={styles.btnContent}
          style={styles.cancelBtn}
        >
          Cancel Service Request
        </Button>
      ) : null}

      <Portal>
        <Dialog visible={cancelModalOpen} onDismiss={() => setCancelModalOpen(false)}>
          <Dialog.Title>Cancel Service Request?</Dialog.Title>
          <Dialog.Content>
            <FormField
              label="Reason (Optional)"
              value={cancelReason}
              onChangeText={setCancelReason}
              placeholder="e.g. Issue resolved or arranged towing"
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setCancelModalOpen(false)} disabled={cancelling}>
              Keep Request
            </Button>
            <Button onPress={handleCancel} textColor={COLORS.emergency} loading={cancelling}>
              Confirm Cancel
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  inlineError: {
    color: COLORS.emergency,
    marginBottom: SPACING.sm,
  },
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
  code: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  category: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: SPACING.xs,
  },
  bodyText: {
    color: COLORS.textPrimary,
    lineHeight: 22,
  },
  divider: {
    marginVertical: SPACING.sm,
  },
  label: {
    color: COLORS.textPrimary,
    marginTop: SPACING.xs,
  },
  muted: {
    color: COLORS.textSecondary,
  },
  sectionTitle: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  callBtn: {
    marginTop: SPACING.sm,
  },
  timelineItem: {
    borderLeftWidth: 2,
    borderLeftColor: COLORS.primaryLight,
    paddingLeft: SPACING.md,
    paddingVertical: SPACING.xs,
    marginBottom: SPACING.xs,
  },
  timelineStatus: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  cancelBtn: {
    borderColor: COLORS.emergency,
    marginTop: SPACING.sm,
  },
  btnContent: {
    minHeight: 48,
  },
});
