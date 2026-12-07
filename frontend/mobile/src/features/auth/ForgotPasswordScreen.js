import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Card, HelperText, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import { COLORS, SPACING } from '../../constants/theme';
import * as authService from '../../services/authService';
import { extractErrorMessage } from '../../services/apiClient';

export default function ForgotPasswordScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setError('');
    setStatusMessage('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Please enter a valid email address');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authService.forgotPassword(email.trim().toLowerCase());
      setStatusMessage(
        res?.message || 'If an account exists, password reset instructions have been issued.'
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to send reset request.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <Text variant="headlineSmall" style={styles.title}>
        Forgot Password
      </Text>
      <Text variant="bodyMedium" style={styles.subtitle}>
        Enter your registered email to request a password reset token.
      </Text>

      <Card style={styles.card}>
        <Card.Content>
          <FormField
            label="Email Address"
            value={email}
            onChangeText={setEmail}
            error={error}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          {statusMessage ? (
            <HelperText type="info" visible style={styles.successText}>
              {statusMessage}
            </HelperText>
          ) : null}

          <Button
            mode="contained"
            onPress={handleSubmit}
            loading={submitting}
            disabled={submitting}
            contentStyle={styles.btnContent}
            style={styles.submitBtn}
          >
            Request Reset Token
          </Button>

          <Button
            mode="outlined"
            onPress={() => navigation.navigate('ResetPassword')}
            contentStyle={styles.btnContent}
            style={styles.secondaryBtn}
          >
            I Already Have a Reset Token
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
  secondaryBtn: {
    marginTop: SPACING.md,
  },
  btnContent: {
    minHeight: 48,
  },
});
