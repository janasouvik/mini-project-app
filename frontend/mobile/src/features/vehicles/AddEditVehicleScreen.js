import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Button, Card, Chip, HelperText, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import { COLORS, SPACING } from '../../constants/theme';
import { FUEL_TYPES, VEHICLE_TYPES } from '../../constants/domain';
import { createVehicle, updateVehicle } from '../../services/vehicleService';
import { extractErrorMessage } from '../../services/apiClient';

export default function AddEditVehicleScreen({ navigation, route }) {
  const editingVehicle = route.params?.vehicle || null;
  const isEditing = Boolean(editingVehicle);

  const [vehicleType, setVehicleType] = useState(editingVehicle?.vehicleType || 'car');
  const [brand, setBrand] = useState(editingVehicle?.brand || '');
  const [model, setModel] = useState(editingVehicle?.model || '');
  const [registrationNumber, setRegistrationNumber] = useState(
    editingVehicle?.registrationNumber || ''
  );
  const [fuelType, setFuelType] = useState(editingVehicle?.fuelType || 'petrol');
  const [manufacturingYear, setManufacturingYear] = useState(
    editingVehicle?.manufacturingYear ? String(editingVehicle.manufacturingYear) : ''
  );
  const [image, setImage] = useState(editingVehicle?.image || null);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.7,
    });
    if (!result.canceled && result.assets?.[0]?.uri) {
      setImage(result.assets[0].uri);
    }
  };

  const validate = () => {
    const next = {};
    if (!brand.trim()) next.brand = 'Brand is required';
    if (!model.trim()) next.model = 'Model is required';
    if (registrationNumber.replace(/[\s-]+/g, '').length < 4) {
      next.registrationNumber = 'Enter a valid registration number';
    }
    const yr = Number(manufacturingYear);
    const maxYr = new Date().getFullYear() + 1;
    if (!manufacturingYear || Number.isNaN(yr) || yr < 1950 || yr > maxYr) {
      next.manufacturingYear = `Enter a valid year (1950-${maxYr})`;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async () => {
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload = {
        vehicleType,
        brand: brand.trim(),
        model: model.trim(),
        registrationNumber: registrationNumber.trim().toUpperCase(),
        fuelType,
        manufacturingYear: Number(manufacturingYear),
        image,
      };
      if (isEditing) {
        await updateVehicle(editingVehicle._id, payload);
      } else {
        await createVehicle(payload);
      }
      navigation.goBack();
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Failed to save vehicle'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <Card style={styles.card}>
        <Card.Content>
          <Text variant="labelLarge" style={styles.label}>
            Vehicle Type
          </Text>
          <View style={styles.chipRow}>
            {VEHICLE_TYPES.map((vt) => (
              <Chip
                key={vt.value}
                selected={vehicleType === vt.value}
                onPress={() => setVehicleType(vt.value)}
              >
                {vt.label}
              </Chip>
            ))}
          </View>

          <FormField
            label="Brand (e.g. Hyundai, Honda)"
            value={brand}
            onChangeText={setBrand}
            error={errors.brand}
          />
          <FormField
            label="Model (e.g. i20, City)"
            value={model}
            onChangeText={setModel}
            error={errors.model}
          />
          <FormField
            label="Registration Number"
            value={registrationNumber}
            onChangeText={setRegistrationNumber}
            error={errors.registrationNumber}
            autoCapitalize="characters"
            placeholder="KA01AB1234"
          />
          <FormField
            label="Manufacturing Year"
            value={manufacturingYear}
            onChangeText={setManufacturingYear}
            error={errors.manufacturingYear}
            keyboardType="numeric"
            placeholder="2022"
          />

          <Text variant="labelLarge" style={styles.label}>
            Fuel Type
          </Text>
          <View style={styles.chipRow}>
            {FUEL_TYPES.map((ft) => (
              <Chip
                key={ft.value}
                selected={fuelType === ft.value}
                onPress={() => setFuelType(ft.value)}
              >
                {ft.label}
              </Chip>
            ))}
          </View>

          <Button mode="outlined" icon="camera" onPress={pickPhoto} style={styles.photoBtn}>
            {image ? 'Vehicle Photo Selected' : 'Add Vehicle Photo (Optional)'}
          </Button>

          {serverError ? (
            <HelperText type="error" visible style={styles.serverError}>
              {serverError}
            </HelperText>
          ) : null}

          <Button
            mode="contained"
            onPress={handleSave}
            loading={submitting}
            disabled={submitting}
            contentStyle={styles.btnContent}
            style={styles.saveBtn}
          >
            {isEditing ? 'Save Changes' : 'Register Vehicle'}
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
  },
  label: {
    color: COLORS.textPrimary,
    marginTop: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    marginBottom: SPACING.md,
  },
  photoBtn: {
    marginTop: SPACING.sm,
  },
  serverError: {
    marginTop: SPACING.sm,
  },
  saveBtn: {
    marginTop: SPACING.lg,
  },
  btnContent: {
    minHeight: 48,
  },
});
