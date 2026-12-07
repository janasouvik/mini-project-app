import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Button, Card, HelperText, Text, TextInput } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import { COLORS, SPACING } from '../../constants/theme';
import { CONFIG } from '../../constants/config';
import { useAuth } from '../../context/AuthContext';
import { extractErrorMessage } from '../../services/apiClient';

export default function LoginScreen({ navigation }) {
  const { signIn } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [hidePassword, setHidePassword] = useState(true);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next = {};
    if (!identifier.trim()) {
      next.identifier = 'Email or mobile number is required';
    }
    if (!password) {
      next.password = 'Password is required';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleLogin = async () => {
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await signIn({
        identifier: identifier.trim(),
        password,
        deviceInfo: `Android-${Platform.Version}`,
      });
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Unable to sign in. Check your credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View style={styles.logoCircle}>
          <MaterialCommunityIcons name="car-wrench" size={32} color={COLORS.surface} />
        </View>
        <Text variant="headlineSmall" style={styles.title}>
          Sign In
        </Text>
        <Text variant="bodyMedium" style={styles.subtitle}>
          Access your Customer, Mechanic, or Admin account
        </Text>
      </View>

      <Card style={styles.card}>
        <Card.Content>
          {!CONFIG.IS_PRODUCTION_CONFIG_VALID ? (
            <HelperText type="error" visible style={styles.serverError}>
              Backend URL is not configured for HTTPS production ({CONFIG.API_URL || 'missing'}).
            </HelperText>
          ) : null}
          <FormField
            label="Email or Mobile Number"
            value={identifier}
            onChangeText={setIdentifier}
            error={errors.identifier}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="you@example.com or +919876543210"
          />

          <FormField
            label="Password"
            value={password}
            onChangeText={setPassword}
            error={errors.password}
            secureTextEntry={hidePassword}
            autoCapitalize="none"
            right={
              <TextInput.Icon
                icon={hidePassword ? 'eye' : 'eye-off'}
                onPress={() => setHidePassword((prev) => !prev)}
              />
            }
          />

          {serverError ? (
            <HelperText type="error" visible style={styles.serverError}>
              {serverError}
            </HelperText>
          ) : null}

          <View style={styles.forgotRow}>
            <Button
              mode="text"
              compact
              onPress={() => navigation.navigate('ForgotPassword')}
            >
              Forgot Password?
            </Button>
          </View>

          <Button
            mode="contained"
            onPress={handleLogin}
            loading={submitting}
            disabled={submitting}
            contentStyle={styles.btnContent}
            style={styles.submitBtn}
          >
            Sign In
          </Button>
        </Card.Content>
      </Card>

      <View style={styles.footer}>
        <Text variant="bodyMedium" style={styles.footerText}>
          New to Smart Roadside Mechanic?
        </Text>
        <Button
          mode="outlined"
          onPress={() => navigation.navigate('RegisterRoleChoice')}
          contentStyle={styles.btnContent}
          style={styles.registerBtn}
        >
          Create an Account
        </Button>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    marginTop: SPACING.lg,
    marginBottom: SPACING.xl,
  },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  title: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  subtitle: {
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    textAlign: 'center',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  forgotRow: {
    alignItems: 'flex-end',
    marginBottom: SPACING.sm,
  },
  serverError: {
    fontSize: 13,
    marginBottom: SPACING.xs,
  },
  submitBtn: {
    marginTop: SPACING.xs,
  },
  btnContent: {
    minHeight: 48,
  },
  footer: {
    marginTop: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  footerText: {
    color: COLORS.textSecondary,
  },
  registerBtn: {
    width: '100%',
  },
});
