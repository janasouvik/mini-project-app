import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Card, HelperText, Text, TextInput } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import { COLORS, SPACING } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { extractErrorMessage } from '../../services/apiClient';

export default function CustomerRegisterScreen({ navigation }) {
  const { registerCustomer } = useAuth();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [hidePassword, setHidePassword] = useState(true);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const updateField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Full name is required (min 2 chars)';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = 'Valid email is required';
    if (!/^\+?[0-9]{10,15}$/.test(form.phone.trim())) {
      next.phone = 'Valid mobile number (10-15 digits) is required';
    }
    if (form.password.length < 8) next.password = 'Password must be at least 8 characters';
    if (form.confirmPassword !== form.password) {
      next.confirmPassword = 'Passwords do not match';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await registerCustomer({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Registration failed. Please check your details.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <Text variant="headlineSmall" style={styles.title}>
        Customer Registration
      </Text>
      <Text variant="bodyMedium" style={styles.subtitle}>
        Create your vehicle owner account to request roadside help
      </Text>

      <Card style={styles.card}>
        <Card.Content>
          <FormField
            label="Full Name"
            value={form.name}
            onChangeText={(v) => updateField('name', v)}
            error={errors.name}
          />
          <FormField
            label="Email Address"
            value={form.email}
            onChangeText={(v) => updateField('email', v)}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <FormField
            label="Mobile Number"
            value={form.phone}
            onChangeText={(v) => updateField('phone', v)}
            error={errors.phone}
            keyboardType="phone-pad"
            placeholder="+919876543210"
          />
          <FormField
            label="Password"
            value={form.password}
            onChangeText={(v) => updateField('password', v)}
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
            label="Confirm Password"
            value={form.confirmPassword}
            onChangeText={(v) => updateField('confirmPassword', v)}
            error={errors.confirmPassword}
            secureTextEntry={hidePassword}
            autoCapitalize="none"
          />

          {serverError ? (
            <HelperText type="error" visible style={styles.serverError}>
              {serverError}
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
            Create Customer Account
          </Button>
        </Card.Content>
      </Card>

      <Button mode="text" onPress={() => navigation.navigate('Login')} style={styles.loginLink}>
        Already registered? Sign In
      </Button>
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
  serverError: {
    fontSize: 13,
  },
  submitBtn: {
    marginTop: SPACING.md,
  },
  btnContent: {
    minHeight: 48,
  },
  loginLink: {
    marginTop: SPACING.md,
  },
});
