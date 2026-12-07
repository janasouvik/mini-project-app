import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Card, HelperText, Text, TextInput } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import { COLORS, SPACING } from '../../constants/theme';
import * as authService from '../../services/authService';
import { extractErrorMessage } from '../../services/apiClient';

export default function ResetPasswordScreen({ navigation }) {
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [hidePassword, setHidePassword] = useState(true);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next = {};
    if (token.trim().length < 10) next.token = 'Enter a valid reset token';
    if (password.length < 8) next.password = 'Password must be at least 8 characters';
    if (confirmPassword !== password) next.confirmPassword = 'Passwords do not match';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleReset = async () => {
    setServerError('');
    setSuccessMsg('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await authService.resetPassword({
        token: token.trim(),
        password,
        confirmPassword,
      });
      setSuccessMsg(res?.message || 'Password reset successfully.');
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Password reset failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <Text variant="headlineSmall" style={styles.title}>
        Reset Password
      </Text>
      <Text variant="bodyMedium" style={styles.subtitle}>
        Enter your reset token and choose a new password.
      </Text>

      <Card style={styles.card}>
        <Card.Content>
          <FormField
            label="Reset Token"
            value={token}
            onChangeText={setToken}
            error={errors.token}
            autoCapitalize="none"
          />
          <FormField
            label="New Password"
            value={password}
            onChangeText={setPassword}
            error={errors.password}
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
            label="Confirm New Password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            error={errors.confirmPassword}
            secureTextEntry={hidePassword}
            autoCapitalize="none"
          />

          {serverError ? (
            <HelperText type="error" visible>
              {serverError}
            </HelperText>
          ) : null}

          {successMsg ? (
            <HelperText type="info" visible style={styles.successText}>
              {successMsg}
            </HelperText>
          ) : null}

          <Button
            mode="contained"
            onPress={handleReset}
            loading={submitting}
            disabled={submitting}
            contentStyle={styles.btnContent}
            style={styles.submitBtn}
          >
            Update Password
          </Button>

          {successMsg ? (
            <Button
              mode="outlined"
              onPress={() => navigation.navigate('Login')}
              contentStyle={styles.btnContent}
              style={styles.loginBtn}
            >
              Return to Sign In
            </Button>
          ) : null}
        </Card.Content>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: {
    fontWeight: '700',
    color: COLORS.textPrimary,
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
  successText: {
    color: COLORS.success,
    fontSize: 13,
  },
  submitBtn: {
    marginTop: SPACING.md,
  },
  loginBtn: {
    marginTop: SPACING.md,
  },
  btnContent: {
    minHeight: 48,
  },
});
