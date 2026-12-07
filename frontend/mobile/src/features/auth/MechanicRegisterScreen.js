import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Button, Card, Chip, HelperText, Text, TextInput } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import { COLORS, SPACING } from '../../constants/theme';
import { BREAKDOWN_CATEGORIES, SERVICE_TYPES, VEHICLE_TYPES } from '../../constants/domain';
import { useAuth } from '../../context/AuthContext';
import { extractErrorMessage } from '../../services/apiClient';

export default function MechanicRegisterScreen({ navigation }) {
  const { registerMechanic } = useAuth();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    address: '',
    city: '',
    state: '',
    radiusKm: '15',
    experience: '',
    workshopName: '',
    profileImage: null,
  });
  const [specialization, setSpecialization] = useState(['engine_problem']);
  const [serviceTypes, setServiceTypes] = useState(['roadside_repair']);
  const [vehicleTypes, setVehicleTypes] = useState(['car']);
  const [documents, setDocuments] = useState([]);
  const [hidePassword, setHidePassword] = useState(true);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const updateField = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  const toggleItem = (list, setList, value) => {
    setList((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    );
  };

  const pickProfilePhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.7,
    });
    if (!result.canceled && result.assets?.[0]?.uri) {
      updateField('profileImage', result.assets[0].uri);
    }
  };

  const pickVerificationDoc = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!result.canceled && result.assets?.[0]?.uri) {
      setDocuments((prev) => [
        ...prev,
        {
          docType: `id_or_license_${prev.length + 1}`,
          fileUrl: result.assets[0].uri,
          notes: 'Uploaded during registration',
        },
      ]);
    }
  };

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Full name is required';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = 'Valid email is required';
    if (!/^\+?[0-9]{10,15}$/.test(form.phone.trim())) {
      next.phone = 'Valid mobile number (10-15 digits) is required';
    }
    if (form.password.length < 8) next.password = 'Password must be at least 8 characters';
    if (form.confirmPassword !== form.password) next.confirmPassword = 'Passwords do not match';
    if (form.address.trim().length < 5) next.address = 'Address is required';
    if (form.city.trim().length < 2) next.city = 'Service city is required';
    const expNum = Number(form.experience);
    if (form.experience === '' || Number.isNaN(expNum) || expNum < 0 || expNum > 70) {
      next.experience = 'Enter valid years of experience (0-70)';
    }
    if (specialization.length === 0) next.specialization = 'Select at least one specialization';
    if (vehicleTypes.length === 0) next.vehicleTypes = 'Select at least one vehicle type';

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await registerMechanic({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        profileImage: form.profileImage,
        address: form.address.trim(),
        serviceArea: {
          city: form.city.trim(),
          state: form.state.trim(),
          radiusKm: Number(form.radiusKm) || 15,
          coordinates: [0, 0],
        },
        experience: Number(form.experience),
        specialization,
        workshopName: form.workshopName.trim(),
        serviceTypes: serviceTypes.length ? serviceTypes : ['roadside_repair'],
        vehicleTypes,
        verificationDocuments: documents,
      });
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Mechanic registration failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <Text variant="headlineSmall" style={styles.title}>
        Mechanic Registration
      </Text>
      <Text variant="bodyMedium" style={styles.subtitle}>
        Your profile will be reviewed by an administrator before you can accept jobs.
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

          <FormField
            label="Workshop / Service Centre Name (Optional)"
            value={form.workshopName}
            onChangeText={(v) => updateField('workshopName', v)}
          />
          <FormField
            label="Base Address"
            value={form.address}
            onChangeText={(v) => updateField('address', v)}
            error={errors.address}
            multiline
          />
          <View style={styles.rowFields}>
            <View style={styles.halfField}>
              <FormField
                label="Service City"
                value={form.city}
                onChangeText={(v) => updateField('city', v)}
                error={errors.city}
              />
            </View>
            <View style={styles.halfField}>
              <FormField
                label="State"
                value={form.state}
                onChangeText={(v) => updateField('state', v)}
              />
            </View>
          </View>
          <View style={styles.rowFields}>
            <View style={styles.halfField}>
              <FormField
                label="Experience (Years)"
                value={form.experience}
                onChangeText={(v) => updateField('experience', v)}
                error={errors.experience}
                keyboardType="numeric"
              />
            </View>
            <View style={styles.halfField}>
              <FormField
                label="Service Radius (km)"
                value={form.radiusKm}
                onChangeText={(v) => updateField('radiusKm', v)}
                keyboardType="numeric"
              />
            </View>
          </View>

          <Text variant="labelLarge" style={styles.sectionLabel}>
            Specializations
          </Text>
          <View style={styles.chipGroup}>
            {BREAKDOWN_CATEGORIES.map((cat) => (
              <Chip
                key={cat.value}
                selected={specialization.includes(cat.value)}
                onPress={() => toggleItem(specialization, setSpecialization, cat.value)}
                style={styles.chip}
              >
                {cat.label}
              </Chip>
            ))}
          </View>
          {errors.specialization ? (
            <HelperText type="error">{errors.specialization}</HelperText>
          ) : null}

          <Text variant="labelLarge" style={styles.sectionLabel}>
            Service Types
          </Text>
          <View style={styles.chipGroup}>
            {SERVICE_TYPES.map((st) => (
              <Chip
                key={st.value}
                selected={serviceTypes.includes(st.value)}
                onPress={() => toggleItem(serviceTypes, setServiceTypes, st.value)}
                style={styles.chip}
              >
                {st.label}
              </Chip>
            ))}
          </View>

          <Text variant="labelLarge" style={styles.sectionLabel}>
            Vehicle Types Handled
          </Text>
          <View style={styles.chipGroup}>
            {VEHICLE_TYPES.map((vt) => (
              <Chip
                key={vt.value}
                selected={vehicleTypes.includes(vt.value)}
                onPress={() => toggleItem(vehicleTypes, setVehicleTypes, vt.value)}
                style={styles.chip}
              >
                {vt.label}
              </Chip>
            ))}
          </View>
          {errors.vehicleTypes ? (
            <HelperText type="error">{errors.vehicleTypes}</HelperText>
          ) : null}

          <View style={styles.uploadActions}>
            <Button mode="outlined" icon="camera" onPress={pickProfilePhoto}>
              {form.profileImage ? 'Profile Photo Selected' : 'Add Profile Photo'}
            </Button>
            <Button mode="outlined" icon="file-document" onPress={pickVerificationDoc}>
              Add Verification Doc ({documents.length})
            </Button>
          </View>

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
            Submit Mechanic Application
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
  rowFields: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  halfField: {
    flex: 1,
  },
  sectionLabel: {
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  chipGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  chip: {
    marginBottom: SPACING.xs,
  },
  uploadActions: {
    marginTop: SPACING.lg,
    gap: SPACING.sm,
  },
  serverError: {
    fontSize: 13,
    marginTop: SPACING.sm,
  },
  submitBtn: {
    marginTop: SPACING.lg,
  },
  btnContent: {
    minHeight: 48,
  },
  loginLink: {
    marginTop: SPACING.md,
  },
});
