import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Button, Card, Chip, Divider, HelperText, Switch, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import StatusBadge from '../../components/StatusBadge';
import { ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { getServiceRequestDetail } from '../../services/requestService';
import { recordPayment, updatePaymentStatus } from '../../services/billingReviewService';
import { extractErrorMessage } from '../../services/apiClient';

const PAYMENT_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'card_offline', label: 'Card (POS)' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'other', label: 'Other' },
];

const PAYMENT_TONE = {
  confirmed_paid: 'success',
  recorded_paid: 'info',
  waived: 'success',
  pending: 'warning',
  disputed: 'danger',
};

export default function BillDetailsScreen({ route }) {
  const { requestId } = route.params;
  const { role } = useAuth();

  const [detail, setDetail] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [transactionReference, setTransactionReference] = useState('');
  const [notes, setNotes] = useState('');
  const [markAsPaid, setMarkAsPaid] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadBill = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getServiceRequestDetail(requestId);
      setDetail(data);
      if (data.payment) {
        setPaymentMethod(data.payment.paymentMethod || 'cash');
        setTransactionReference(data.payment.transactionReference || '');
        setNotes(data.payment.notes || '');
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load bill details'));
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useFocusEffect(
    useCallback(() => {
      loadBill();
    }, [loadBill])
  );

  const handleSavePayment = async () => {
    setError('');
    setSuccessMsg('');
    setSaving(true);
    try {
      await recordPayment({
        serviceRequestId: requestId,
        paymentMethod,
        transactionReference: transactionReference.trim(),
        notes: notes.trim(),
        markAsPaid,
      });
      await loadBill();
      setSuccessMsg('Payment record updated.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to record payment'));
    } finally {
      setSaving(false);
    }
  };

  const handleMechanicConfirm = async (nextStatus) => {
    if (!detail?.payment?._id) return;
    setError('');
    setSuccessMsg('');
    setSaving(true);
    try {
      await updatePaymentStatus(detail.payment._id, {
        paymentStatus: nextStatus,
        transactionReference: transactionReference.trim(),
      });
      await loadBill();
      setSuccessMsg(`Payment status updated to ${nextStatus.replace('_', ' ')}.`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to update payment status'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading bill details..." />
      </ScreenContainer>
    );
  }

  if (error && !detail) {
    return (
      <ScreenContainer scroll={false}>
        <ErrorView message={error} onRetry={loadBill} />
      </ScreenContainer>
    );
  }

  const payment = detail.payment;
  const pStatus = payment?.paymentStatus || detail.paymentStatus || 'pending';

  return (
    <ScreenContainer>
      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <View style={styles.rowBetween}>
            <Text variant="titleMedium" style={styles.code}>
              {detail.requestCode}
            </Text>
            <StatusBadge
              label={pStatus.replace('_', ' ').toUpperCase()}
              tone={PAYMENT_TONE[pStatus] || 'warning'}
            />
          </View>

          <Text variant="headlineMedium" style={styles.amount}>
            ₹{detail.finalCost ?? payment?.amount ?? 0}
          </Text>

          <Divider style={styles.divider} />

          <Text variant="labelLarge">Work Performed</Text>
          <Text variant="bodyMedium" style={styles.muted}>
            {detail.workPerformed || 'Details pending'}
          </Text>

          {payment?.transactionReference ? (
            <>
              <Text variant="labelLarge">Transaction Reference</Text>
              <Text variant="bodyMedium" style={styles.muted}>
                {payment.transactionReference}
              </Text>
            </>
          ) : null}
        </Card.Content>
      </Card>

      {detail.status === 'completed' ? (
        <Card style={styles.card}>
          <Card.Content>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Record Payment Details
            </Text>
            <Text variant="bodySmall" style={styles.muted}>
              Select how payment is being settled. Payment is not marked confirmed until paid and
              verified.
            </Text>

            <View style={styles.chipRow}>
              {PAYMENT_METHODS.map((pm) => (
                <Chip
                  key={pm.value}
                  compact
                  selected={paymentMethod === pm.value}
                  onPress={() => setPaymentMethod(pm.value)}
                >
                  {pm.label}
                </Chip>
              ))}
            </View>

            <FormField
              label="UPI / Receipt Reference (Optional)"
              value={transactionReference}
              onChangeText={setTransactionReference}
            />
            <FormField label="Notes (Optional)" value={notes} onChangeText={setNotes} />

            <View style={styles.switchRow}>
              <Text variant="bodyMedium" style={styles.switchLabel}>
                I have paid / handed over payment
              </Text>
              <Switch value={markAsPaid} onValueChange={setMarkAsPaid} color={COLORS.success} />
            </View>

            {error ? <HelperText type="error">{error}</HelperText> : null}
            {successMsg ? (
              <HelperText type="info" style={styles.successText}>
                {successMsg}
              </HelperText>
            ) : null}

            <Button
              mode="contained"
              onPress={handleSavePayment}
              loading={saving}
              disabled={saving}
              contentStyle={styles.btnContent}
            >
              Save Payment Record
            </Button>

            {(role === 'mechanic' || role === 'admin') && payment?._id ? (
              <View style={styles.mechActions}>
                <Button
                  mode="contained"
                  buttonColor={COLORS.success}
                  disabled={saving}
                  onPress={() => handleMechanicConfirm('confirmed_paid')}
                >
                  Confirm Payment Received
                </Button>
                <Button
                  mode="outlined"
                  textColor={COLORS.emergency}
                  disabled={saving}
                  onPress={() => handleMechanicConfirm('disputed')}
                >
                  Mark Disputed
                </Button>
              </View>
            ) : null}
          </Card.Content>
        </Card>
      ) : null}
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
  code: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  amount: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: SPACING.xs,
  },
  divider: {
    marginVertical: SPACING.sm,
  },
  sectionTitle: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  muted: {
    color: COLORS.textSecondary,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    marginVertical: SPACING.md,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  switchLabel: {
    flex: 1,
    color: COLORS.textPrimary,
  },
  successText: {
    color: COLORS.success,
  },
  btnContent: {
    minHeight: 48,
  },
  mechActions: {
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
});
