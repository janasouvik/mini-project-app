import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Divider, HelperText, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import StatusBadge from '../../components/StatusBadge';
import { COLORS, SPACING } from '../../constants/theme';
import { getCategoryLabel, getVehicleTypeLabel } from '../../constants/domain';
import { updateAdminMechanicVerification } from '../../services/adminService';
import { extractErrorMessage } from '../../services/apiClient';

export default function AdminMechanicVerificationScreen({ navigation, route }) {
  const [profile, setProfile] = useState(route.params.mechanicProfile);
  const [remarks, setRemarks] = useState(profile.verificationRemarks || '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleDecision = async (verificationStatus) => {
    setError('');
    setSubmitting(true);
    try {
      const updated = await updateAdminMechanicVerification(profile._id, {
        verificationStatus,
        verificationRemarks: remarks.trim(),
      });
      setProfile(updated);
      navigation.goBack();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update mechanic verification'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <View style={styles.rowBetween}>
            <Text variant="titleLarge" style={styles.name}>
              {profile.userId?.name}
            </Text>
            <StatusBadge
              label={profile.verificationStatus.toUpperCase()}
              tone={
                profile.verificationStatus === 'approved'
                  ? 'success'
                  : profile.verificationStatus === 'pending'
                    ? 'warning'
                    : 'danger'
              }
            />
          </View>
          <Text variant="bodyMedium" style={styles.muted}>
            {profile.userId?.email} • {profile.userId?.phone}
          </Text>
          {profile.workshopName ? (
            <Text variant="bodyMedium" style={styles.muted}>
              Workshop: {profile.workshopName}
            </Text>
          ) : null}
          <Text variant="bodyMedium" style={styles.muted}>
            Address: {profile.address} ({profile.serviceArea?.city})
          </Text>
          <Text variant="bodyMedium" style={styles.muted}>
            Experience: {profile.experience} years
          </Text>

          <Divider style={styles.divider} />

          <Text variant="labelLarge">Specializations</Text>
          <Text variant="bodySmall" style={styles.muted}>
            {(profile.specialization || []).map(getCategoryLabel).join(', ')}
          </Text>

          <Text variant="labelLarge">Vehicle Types</Text>
          <Text variant="bodySmall" style={styles.muted}>
            {(profile.vehicleTypes || []).map(getVehicleTypeLabel).join(', ')}
          </Text>

          <Text variant="labelLarge">
            Submitted Documents ({(profile.verificationDocuments || []).length})
          </Text>
          {(profile.verificationDocuments || []).length === 0 ? (
            <Text variant="bodySmall" style={styles.muted}>
              No verification documents attached.
            </Text>
          ) : (
            profile.verificationDocuments.map((doc, idx) => (
              <Text key={idx} variant="bodySmall" style={styles.docText}>
                • {doc.docType}: {doc.fileUrl}
              </Text>
            ))
          )}
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Content>
          <FormField
            label="Admin Verification Remarks"
            value={remarks}
            onChangeText={setRemarks}
            multiline
            placeholder="Optional notes regarding approval, rejection, or suspension"
          />

          {error ? <HelperText type="error">{error}</HelperText> : null}

          <View style={styles.actions}>
            <Button
              mode="contained"
              buttonColor={COLORS.success}
              loading={submitting}
              disabled={submitting}
              onPress={() => handleDecision('approved')}
            >
              Approve Mechanic
            </Button>
            <Button
              mode="outlined"
              textColor={COLORS.emergency}
              disabled={submitting}
              onPress={() => handleDecision('rejected')}
            >
              Reject Application
            </Button>
            <Button
              mode="outlined"
              textColor={COLORS.warning}
              disabled={submitting}
              onPress={() => handleDecision('suspended')}
            >
              Suspend Account
            </Button>
          </View>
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
  name: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: SPACING.xs,
  },
  muted: {
    color: COLORS.textSecondary,
  },
  divider: {
    marginVertical: SPACING.sm,
  },
  docText: {
    color: COLORS.primaryDark,
  },
  actions: {
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
});
