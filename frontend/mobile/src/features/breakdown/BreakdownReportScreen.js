import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { Button, Card, Chip, HelperText, Switch, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import { LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { BREAKDOWN_CATEGORIES } from '../../constants/domain';
import { useAuth } from '../../context/AuthContext';
import { useNetwork } from '../../context/NetworkContext';
import { listVehicles } from '../../services/vehicleService';
import { createServiceRequest } from '../../services/requestService';
import { saveLocalBreakdownDraft } from '../../services/offlineSyncService';
import { extractErrorMessage } from '../../services/apiClient';

export default function BreakdownReportScreen({ navigation, route }) {
  const { user } = useAuth();
  const { isOnline } = useNetwork();
  const initialEmergency = Boolean(route.params?.isEmergency);
  const preferredMechanicId = route.params?.preferredMechanicId || null;
  const preferredMechanicName = route.params?.preferredMechanicName || null;

  const [vehicles, setVehicles] = useState([]);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [breakdownCategory, setBreakdownCategory] = useState('engine_problem');
  const [description, setDescription] = useState('');
  const [addressText, setAddressText] = useState('');
  const [coordinates, setCoordinates] = useState([0, 0]);
  const [locationSource, setLocationSource] = useState('manual');
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState('');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [isEmergency, setIsEmergency] = useState(initialEmergency);
  const [photos, setPhotos] = useState([]);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const picked = route.params?.pickedLocation;
    if (picked) {
      if (Array.isArray(picked.coordinates)) setCoordinates(picked.coordinates);
      if (picked.addressText) setAddressText(picked.addressText);
      if (picked.locationSource) setLocationSource(picked.locationSource);
    }
  }, [route.params?.pickedLocation]);

  const loadVehicles = useCallback(async () => {
    setLoadingVehicles(true);
    try {
      const list = await listVehicles();
      setVehicles(list);
      if (list.length > 0) {
        setSelectedVehicleId((prev) => prev || list[0]._id);
      }
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Unable to load your vehicles'));
    } finally {
      setLoadingVehicles(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadVehicles();
    }, [loadVehicles])
  );

  const captureGpsLocation = async () => {
    setLocating(true);
    setLocationNotice('');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationNotice('Location permission denied. Please type your breakdown landmark/address below.');
        setLocationSource('manual');
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coords = [pos.coords.longitude, pos.coords.latitude];
      setCoordinates(coords);
      setLocationSource('gps');

      const places = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
      if (places?.[0]) {
        const p = places[0];
        const formatted = [p.name, p.street, p.district, p.city, p.region]
          .filter(Boolean)
          .join(', ');
        if (formatted) {
          setAddressText(formatted);
        }
      }
      setLocationNotice(`GPS captured (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`);
    } catch {
      setLocationNotice('GPS unavailable right now. Enter your breakdown location manually.');
      setLocationSource('manual');
    } finally {
      setLocating(false);
    }
  };

  const pickBreakdownPhoto = async () => {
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
    if (isOnline && !selectedVehicleId) {
      next.vehicle = 'Please register and select a vehicle';
    }
    if (description.trim().length < 5) next.description = 'Describe the problem (min 5 characters)';
    if (addressText.trim().length < 3) next.addressText = 'Enter breakdown address or capture GPS';
    if (!/^\+?[0-9]{10,15}$/.test(contactPhone.trim())) {
      next.contactPhone = 'Valid contact number (10-15 digits) is required';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    setServerError('');
    if (!validate()) return;

    const selectedVehicle = vehicles.find((v) => v._id === selectedVehicleId);
    const vehicleLabel = selectedVehicle
      ? `${selectedVehicle.brand} ${selectedVehicle.model} (${selectedVehicle.registrationNumber})`
      : 'Offline Vehicle';

    setSubmitting(true);
    try {
      if (!isOnline) {
        await saveLocalBreakdownDraft(user._id, {
          vehicleId: selectedVehicleId || '',
          vehicleLabel,
          breakdownCategory,
          description: description.trim(),
          coordinates,
          addressText: addressText.trim(),
          contactPhone: contactPhone.trim(),
          additionalInstructions: additionalInstructions.trim(),
          isEmergency,
        });
        navigation.navigate('CustomerTabs', { screen: 'Requests' });
        return;
      }

      const created = await createServiceRequest({
        vehicleId: selectedVehicleId,
        breakdownCategory,
        description: description.trim(),
        coordinates,
        addressText: addressText.trim(),
        locationSource,
        contactPhone: contactPhone.trim(),
        additionalInstructions: additionalInstructions.trim(),
        photos,
        preferredMechanicId,
        isEmergency,
      });

      navigation.replace('ServiceDetails', { requestId: created._id });
    } catch (err) {
      if (!err?.response) {
        await saveLocalBreakdownDraft(user._id, {
          vehicleId: selectedVehicleId || '',
          vehicleLabel,
          breakdownCategory,
          description: description.trim(),
          coordinates,
          addressText: addressText.trim(),
          contactPhone: contactPhone.trim(),
          additionalInstructions: additionalInstructions.trim(),
          isEmergency,
        });
        navigation.navigate('CustomerTabs', { screen: 'Requests' });
        return;
      }
      setServerError(extractErrorMessage(err, 'Failed to submit breakdown request'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingVehicles) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Preparing breakdown report..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      {preferredMechanicName ? (
        <Card style={[styles.card, { borderColor: COLORS.primary, borderWidth: 1 }]}>
          <Card.Content>
            <Text variant="labelLarge" style={{ color: COLORS.primaryDark }}>
              Direct Request to: {preferredMechanicName}
            </Text>
          </Card.Content>
        </Card>
      ) : null}

      <Card style={[styles.card, isEmergency && styles.emergencyCard]}>
        <Card.Content style={styles.emergencyRow}>
          <View style={styles.emergencyText}>
            <Text variant="titleMedium" style={styles.emergencyTitle}>
              Emergency Roadside Assistance
            </Text>
            <Text variant="bodySmall" style={styles.muted}>
              Marks this request as high-priority roadside breakdown
            </Text>
          </View>
          <Switch value={isEmergency} onValueChange={setIsEmergency} color={COLORS.emergency} />
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Content>
          <Text variant="labelLarge" style={styles.sectionLabel}>
            1. Select Vehicle
          </Text>
          {vehicles.length === 0 ? (
            <View style={styles.noVehicleBox}>
              <Text variant="bodyMedium" style={styles.muted}>
                You need at least one registered vehicle before submitting a request.
              </Text>
              <Button mode="outlined" onPress={() => navigation.navigate('AddEditVehicle')}>
                Add Vehicle Now
              </Button>
            </View>
          ) : (
            <View style={styles.chipRow}>
              {vehicles.map((v) => (
                <Chip
                  key={v._id}
                  selected={selectedVehicleId === v._id}
                  onPress={() => setSelectedVehicleId(v._id)}
                >
                  {v.brand} {v.model} ({v.registrationNumber})
                </Chip>
              ))}
            </View>
          )}
          {errors.vehicle ? <HelperText type="error">{errors.vehicle}</HelperText> : null}

          <Text variant="labelLarge" style={styles.sectionLabel}>
            2. Breakdown Category
          </Text>
          <View style={styles.chipRow}>
            {BREAKDOWN_CATEGORIES.map((cat) => (
              <Chip
                key={cat.value}
                selected={breakdownCategory === cat.value}
                onPress={() => setBreakdownCategory(cat.value)}
              >
                {cat.label}
              </Chip>
            ))}
          </View>

          <FormField
            label="Problem Description"
            value={description}
            onChangeText={setDescription}
            error={errors.description}
            multiline
            numberOfLines={3}
            placeholder="Describe symptoms, warning lights, or tyre/battery condition"
          />

          <Text variant="labelLarge" style={styles.sectionLabel}>
            3. Breakdown Location
          </Text>
          <View style={{ flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.sm }}>
            <Button
              mode="outlined"
              icon="crosshairs-gps"
              onPress={captureGpsLocation}
              loading={locating}
              disabled={locating}
              style={{ flex: 1 }}
            >
              Detect GPS
            </Button>
            <Button
              mode="outlined"
              icon="map-marker-plus"
              onPress={() =>
                navigation.navigate('LocationPicker', {
                  initialCoordinates: coordinates,
                  initialAddress: addressText,
                  locationSource,
                  returnScreen: 'BreakdownReport',
                })
              }
              style={{ flex: 1 }}
            >
              Pick on Map
            </Button>
          </View>
          {locationNotice ? (
            <Text variant="bodySmall" style={styles.locationNotice}>
              {locationNotice}
            </Text>
          ) : null}

          <FormField
            label="Location Address / Highway Landmark"
            value={addressText}
            onChangeText={(val) => {
              setAddressText(val);
              if (locationSource !== 'gps') setLocationSource('manual');
            }}
            error={errors.addressText}
            multiline
            placeholder="e.g. Near Toll Plaza, NH-48, Km 18"
          />

          <FormField
            label="Contact Mobile Number"
            value={contactPhone}
            onChangeText={setContactPhone}
            error={errors.contactPhone}
            keyboardType="phone-pad"
          />

          <FormField
            label="Additional Instructions (Optional)"
            value={additionalInstructions}
            onChangeText={setAdditionalInstructions}
            multiline
            placeholder="Hazard lights on, parked on left shoulder..."
          />

          <Button mode="outlined" icon="camera" onPress={pickBreakdownPhoto} style={styles.photoBtn}>
            Add Breakdown Photo ({photos.length}/5)
          </Button>

          {serverError ? (
            <HelperText type="error" visible style={styles.serverError}>
              {serverError}
            </HelperText>
          ) : null}

          <Button
            mode="contained"
            buttonColor={isEmergency ? COLORS.emergency : COLORS.primary}
            onPress={handleSubmit}
            loading={submitting}
            disabled={submitting || (isOnline && vehicles.length === 0)}
            contentStyle={styles.btnContent}
            style={styles.submitBtn}
          >
            {!isOnline
              ? 'Save Report Locally (Offline)'
              : isEmergency
                ? 'Send Emergency Request'
                : 'Submit Service Request'}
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
  emergencyCard: {
    borderWidth: 1,
    borderColor: COLORS.emergency,
    backgroundColor: COLORS.emergencyLight,
  },
  emergencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  emergencyText: {
    flex: 1,
  },
  emergencyTitle: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  muted: {
    color: COLORS.textSecondary,
  },
  sectionLabel: {
    color: COLORS.textPrimary,
    marginTop: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  noVehicleBox: {
    gap: SPACING.sm,
    marginBottom: SPACING.md,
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
  locationNotice: {
    color: COLORS.primaryDark,
    marginBottom: SPACING.sm,
  },
  photoBtn: {
    marginTop: SPACING.xs,
  },
  serverError: {
    marginTop: SPACING.sm,
  },
  submitBtn: {
    marginTop: SPACING.lg,
  },
  btnContent: {
    minHeight: 48,
  },
});
