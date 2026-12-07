import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Card, HelperText, Text, TextInput } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import { COLORS, SPACING } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { changePassword } from '../../services/authService';
import { extractErrorMessage } from '../../services/apiClient';

export default function ChangePasswordScreen() {
  const { user, signOut } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [hidePassword, setHidePassword] = useState(true);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next = {};
    if (!currentPassword) next.currentPassword = 'Current password is required';
    if (newPassword.length < 8) next.newPassword = 'New password must be at least 8 characters';
    if (newPassword === currentPassword) {
      next.newPassword = 'New password must differ from current password';
    }
    if (confirmPassword !== newPassword) next.confirmPassword = 'Passwords do not match';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      await signOut();
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Failed to rotate password'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <Text variant="headlineSmall" style={styles.title}>
        Password Update Required
      </Text>
      <Text variant="bodyMedium" style={styles.subtitle}>
        Signed in as {user?.email}. For production security, you must change your initial
        password before continuing.
      </Text>

      <Card style={styles.card}>
        <Card.Content>
          <FormField
            label="Current Password"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            error={errors.currentPassword}
            secureTextEntry={hidePassword}
            autoCapitalize="none"
            right={
              <TextInput.Icon
                icon={hidePassword ? 'eye' : 'eye-off'}
                onPress={() => setHidePassword((p) => !p)}
              />
            }
          />
          <FormField
            label="New Strong Password"
            value={newPassword}
            onChangeText={setNewPassword}
            error={errors.newPassword}
            secureTextEntry={hidePassword}
            autoCapitalize="none"
          />
          <FormField
            label="Confirm New Password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            error={errors.confirmPassword}
            secureTextEntry={hidePassword}
            autoCapitalize="none"
          />

          {serverError ? <HelperText type="error">{serverError}</HelperText> : null}

          <Button
            mode="contained"
            onPress={handleSubmit}
            loading={submitting}
            disabled={submitting}
            contentStyle={styles.btnContent}
            style={styles.submitBtn}
          >
            Update Password & Sign In Again
          </Button>
        </Card.Content>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
  },
  subtitle: {
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    marginBottom: SPACING.lg,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  submitBtn: {
    marginTop: SPACING.md,
  },
  btnContent: {
    minHeight: 48,
  },
});
