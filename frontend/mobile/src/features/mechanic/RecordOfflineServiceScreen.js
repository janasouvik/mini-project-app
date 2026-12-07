import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Button, Card, Chip, HelperText, Switch, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import { COLORS, SPACING } from '../../constants/theme';
import { BREAKDOWN_CATEGORIES, FUEL_TYPES, VEHICLE_TYPES } from '../../constants/domain';
import { useAuth } from '../../context/AuthContext';
import { useNetwork } from '../../context/NetworkContext';
import { getCurrentGpsLocation } from '../../services/locationService';
import {
  createLocalOfflineServiceRecord,
  syncPendingOfflineRecords,
} from '../../services/offlineSyncService';

const OFFLINE_PAYMENT_STATUSES = [
  { value: 'paid_cash', label: 'Paid (Cash)' },
  { value: 'paid_upi', label: 'Paid (UPI)' },
  { value: 'pending', label: 'Pending' },
  { value: 'unpaid', label: 'Unpaid' },
];

export default function RecordOfflineServiceScreen({ navigation }) {
  const { user } = useAuth();
  const { isOnline } = useNetwork();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerConsent, setCustomerConsent] = useState(false);
  const [vehicleType, setVehicleType] = useState('car');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [fuelType, setFuelType] = useState('petrol');
  const [addressText, setAddressText] = useState('');
  const [coordinates, setCoordinates] = useState([0, 0]);
  const [breakdownCategory, setBreakdownCategory] = useState('engine_problem');
  const [workPerformed, setWorkPerformed] = useState('');
  const [charges, setCharges] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('paid_cash');
  const [photos, setPhotos] = useState([]);
  const [locating, setLocating] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const captureGps = async () => {
    setLocating(true);
    try {
      const gps = await getCurrentGpsLocation();
      if (gps.coordinates) {
        setCoordinates(gps.coordinates);
        if (gps.addressText) setAddressText(gps.addressText);
      }
    } finally {
      setLocating(false);
    }
  };

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (!result.canceled && result.assets?.[0]?.uri) {
      setPhotos((prev) => [...prev.slice(0, 4), result.assets[0].uri]);
    }
  };

  const validate = () => {
    const next = {};
    if (customerName.trim().length < 2) next.customerName = 'Customer name is required';
    if (!/^\+?[0-9]{10,15}$/.test(customerPhone.trim())) {
      next.customerPhone = 'Valid mobile number (10-15 digits) is required';
    }
    if (!customerConsent) {
      next.customerConsent = 'Customer consent is required before saving contact details';
    }
    if (!brand.trim()) next.brand = 'Vehicle brand is required';
    if (!model.trim()) next.model = 'Vehicle model is required';
    if (registrationNumber.trim().length < 3) {
      next.registrationNumber = 'Registration number is required';
    }
    if (addressText.trim().length < 3) next.addressText = 'Service location is required';
    if (workPerformed.trim().length < 3) next.workPerformed = 'Describe work performed';
    const amt = Number(charges);
    if (charges === '' || Number.isNaN(amt) || amt < 0) {
      next.charges = 'Enter valid charges (0 or more)';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async () => {
    if (!validate() || !user?._id) return;

    setSaving(true);
    try {
      await createLocalOfflineServiceRecord(user._id, {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerConsent,
        vehicleDetails: {
          vehicleType,
          brand: brand.trim(),
          model: model.trim(),
          registrationNumber: registrationNumber.trim().toUpperCase(),
          fuelType,
        },
        serviceLocation: {
          addressText: addressText.trim(),
          coordinates,
        },
        breakdownCategory,
        workPerformed: workPerformed.trim(),
        serviceDate: new Date().toISOString(),
        charges: Number(charges),
        paymentStatus,
        photos,
      });

      if (isOnline) {
        await syncPendingOfflineRecords(user._id, { forceRetry: true }).catch(() => {});
      }

      navigation.goBack();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer>
      <Card style={styles.card}>
        <Card.Content>
          <Text variant="titleMedium" style={styles.sectionTitle}>
            Customer Information
          </Text>
          <FormField
            label="Customer Name"
            value={customerName}
            onChangeText={setCustomerName}
            error={errors.customerName}
          />
          <FormField
            label="Customer Mobile Number"
            value={customerPhone}
            onChangeText={setCustomerPhone}
            error={errors.customerPhone}
            keyboardType="phone-pad"
          />

          <View style={styles.consentRow}>
            <Text variant="bodyMedium" style={styles.consentLabel}>
              Customer consented to recording contact & service details
            </Text>
            <Switch
              value={customerConsent}
              onValueChange={setCustomerConsent}
              color={COLORS.primary}
            />
          </View>
          {errors.customerConsent ? (
            <HelperText type="error">{errors.customerConsent}</HelperText>
          ) : null}

          <Text variant="titleMedium" style={styles.sectionTitle}>
            Vehicle Details
          </Text>
          <View style={styles.chipRow}>
            {VEHICLE_TYPES.map((vt) => (
              <Chip
                key={vt.value}
                compact
                selected={vehicleType === vt.value}
                onPress={() => setVehicleType(vt.value)}
              >
                {vt.label}
              </Chip>
            ))}
          </View>

          <FormField label="Brand" value={brand} onChangeText={setBrand} error={errors.brand} />
          <FormField label="Model" value={model} onChangeText={setModel} error={errors.model} />
          <FormField
            label="Registration Number"
            value={registrationNumber}
            onChangeText={setRegistrationNumber}
            error={errors.registrationNumber}
            autoCapitalize="characters"
          />

          <View style={styles.chipRow}>
            {FUEL_TYPES.map((ft) => (
              <Chip
                key={ft.value}
                compact
                selected={fuelType === ft.value}
                onPress={() => setFuelType(ft.value)}
              >
                {ft.label}
              </Chip>
            ))}
          </View>

          <Text variant="titleMedium" style={styles.sectionTitle}>
            Service & Billing
          </Text>
          <Button
            mode="outlined"
            icon="crosshairs-gps"
            onPress={captureGps}
            loading={locating}
            disabled={locating}
            style={styles.gpsBtn}
          >
            Capture GPS Location (Optional)
          </Button>
          <FormField
            label="Service Location Address"
            value={addressText}
            onChangeText={setAddressText}
            error={errors.addressText}
          />

          <View style={styles.chipRow}>
            {BREAKDOWN_CATEGORIES.map((cat) => (
              <Chip
                key={cat.value}
                compact
                selected={breakdownCategory === cat.value}
                onPress={() => setBreakdownCategory(cat.value)}
              >
                {cat.label}
              </Chip>
            ))}
          </View>

          <FormField
            label="Work Performed"
            value={workPerformed}
            onChangeText={setWorkPerformed}
            error={errors.workPerformed}
            multiline
            numberOfLines={3}
          />
          <FormField
            label="Service Charges (₹)"
            value={charges}
            onChangeText={setCharges}
            error={errors.charges}
            keyboardType="numeric"
          />

          <Text variant="labelLarge" style={styles.subLabel}>
            Payment Status
          </Text>
          <View style={styles.chipRow}>
            {OFFLINE_PAYMENT_STATUSES.map((ps) => (
              <Chip
                key={ps.value}
                compact
                selected={paymentStatus === ps.value}
                onPress={() => setPaymentStatus(ps.value)}
              >
                {ps.label}
              </Chip>
            ))}
          </View>

          <Button mode="outlined" icon="camera" onPress={pickPhoto} style={styles.photoBtn}>
            Add Service Photo ({photos.length}/5)
          </Button>

          <Button
            mode="contained"
            onPress={handleSave}
            loading={saving}
            disabled={saving}
            contentStyle={styles.btnContent}
            style={styles.saveBtn}
          >
            {isOnline ? 'Save & Sync Record' : 'Save Locally (Pending Sync)'}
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
  sectionTitle: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  subLabel: {
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  consentLabel: {
    flex: 1,
    color: COLORS.textPrimary,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    marginBottom: SPACING.md,
  },
  gpsBtn: {
    marginBottom: SPACING.sm,
  },
  photoBtn: {
    marginBottom: SPACING.md,
  },
  saveBtn: {
    marginTop: SPACING.sm,
  },
  btnContent: {
    minHeight: 48,
  },
});
