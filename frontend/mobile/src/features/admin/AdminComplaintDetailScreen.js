import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Chip, HelperText, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import StatusBadge from '../../components/StatusBadge';
import { COLORS, SPACING } from '../../constants/theme';
import { updateAdminComplaint } from '../../services/adminService';
import { extractErrorMessage } from '../../services/apiClient';

const STATUSES = ['open', 'under_review', 'resolved', 'closed'];

export default function AdminComplaintDetailScreen({ navigation, route }) {
  const [complaint, setComplaint] = useState(route.params.complaint);
  const [status, setStatus] = useState(complaint.status);
  const [adminResponse, setAdminResponse] = useState(complaint.adminResponse || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setError('');
    setSaving(true);
    try {
      const updated = await updateAdminComplaint(complaint._id, {
        status,
        adminResponse: adminResponse.trim(),
      });
      setComplaint(updated);
      navigation.goBack();
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to update complaint'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer>
      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <View style={styles.rowBetween}>
            <Text variant="titleMedium" style={styles.subject}>
              {complaint.subject}
            </Text>
            <StatusBadge label={complaint.status.replace('_', ' ').toUpperCase()} tone="warning" />
          </View>
          <Text variant="bodyMedium" style={styles.body}>
            {complaint.description}
          </Text>
          <Text variant="bodySmall" style={styles.muted}>
            Customer: {complaint.customerId?.name} ({complaint.customerId?.phone})
          </Text>
          {complaint.serviceRequestId?.requestCode ? (
            <Text variant="bodySmall" style={styles.muted}>
              Request: {complaint.serviceRequestId.requestCode}
            </Text>
          ) : null}
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Content>
          <Text variant="labelLarge" style={styles.label}>
            Update Complaint Status
          </Text>
          <View style={styles.chipRow}>
            {STATUSES.map((s) => (
              <Chip key={s} compact selected={status === s} onPress={() => setStatus(s)}>
                {s.replace('_', ' ').toUpperCase()}
              </Chip>
            ))}
          </View>

          <FormField
            label="Administrative Action / Response"
            value={adminResponse}
            onChangeText={setAdminResponse}
            multiline
            numberOfLines={4}
            placeholder="Record investigation findings or resolution steps"
          />

          {error ? <HelperText type="error">{error}</HelperText> : null}

          <Button
            mode="contained"
            onPress={handleSave}
            loading={saving}
            disabled={saving}
            contentStyle={styles.btnContent}
          >
            Save Decision
          </Button>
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
  subject: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: SPACING.xs,
  },
  body: {
    color: COLORS.textPrimary,
    lineHeight: 22,
  },
  muted: {
    color: COLORS.textSecondary,
  },
  label: {
    marginBottom: SPACING.xs,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    marginBottom: SPACING.md,
  },
  btnContent: {
    minHeight: 48,
  },
});
