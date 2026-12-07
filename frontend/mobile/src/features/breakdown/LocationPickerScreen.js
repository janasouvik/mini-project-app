import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import FormField from '../../components/FormField';
import OpenStreetMapView from '../../components/OpenStreetMapView';
import { COLORS, SPACING } from '../../constants/theme';
import { isValidCoordinates } from '../../utils/geo';
import {
  getCurrentGpsLocation,
  openLocationSettingsAsync,
  reverseGeocodeCoordinates,
} from '../../services/locationService';

const DEFAULT_COORDS = [77.5946, 12.9716];

export default function LocationPickerScreen({ navigation, route }) {
  const initialCoords = route.params?.initialCoordinates;
  const initialAddress = route.params?.initialAddress || '';
  const targetScreen = route.params?.returnScreen || 'BreakdownReport';

  const hasValidInitial = isValidCoordinates(initialCoords);
  const [pin, setPin] = useState(
    hasValidInitial
      ? { latitude: initialCoords[1], longitude: initialCoords[0] }
      : { latitude: DEFAULT_COORDS[1], longitude: DEFAULT_COORDS[0] }
  );
  const [addressText, setAddressText] = useState(initialAddress);
  const [locationSource, setLocationSource] = useState(
    route.params?.locationSource || 'manual'
  );
  const [locating, setLocating] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [gpsHardwareDisabled, setGpsHardwareDisabled] = useState(false);

  const handleUseCurrentGps = async () => {
    setLocating(true);
    setStatusMessage('');
    setGpsHardwareDisabled(false);

    const res = await getCurrentGpsLocation();
    if (res.coordinates) {
      const [lng, lat] = res.coordinates;
      setPin({ latitude: lat, longitude: lng });
      setAddressText(res.addressText);
      setLocationSource('gps');
      setStatusMessage(`GPS locked (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
    } else {
      setStatusMessage(res.error || 'Unable to acquire GPS fix.');
      setGpsHardwareDisabled(Boolean(res.gpsHardwareDisabled));
      setLocationSource('manual');
    }
    setLocating(false);
  };

  const handleMapSelect = async ({ latitude, longitude }) => {
    setPin({ latitude, longitude });
    setLocationSource('manual');
    const resolved = await reverseGeocodeCoordinates(latitude, longitude);
    setAddressText(resolved);
    setStatusMessage(`Pin set at ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
  };

  const handleConfirm = () => {
    const chosenCoords = [pin.longitude, pin.latitude];
    const finalAddress =
      addressText.trim() || `${pin.latitude.toFixed(5)}, ${pin.longitude.toFixed(5)}`;

    navigation.navigate({
      name: targetScreen,
      params: {
        pickedLocation: {
          coordinates: chosenCoords,
          addressText: finalAddress,
          locationSource,
        },
      },
      merge: true,
    });
  };

  const markers = useMemo(
    () => [
      {
        id: 'selected-pin',
        latitude: pin.latitude,
        longitude: pin.longitude,
        title: 'Selected Location',
        draggable: true,
        color: 'red',
      },
    ],
    [pin.latitude, pin.longitude]
  );

  return (
    <ScreenContainer scroll={false}>
      <View style={styles.mapWrapper}>
        <OpenStreetMapView
          center={[pin.longitude, pin.latitude]}
          zoom={15}
          markers={markers}
          selectable
          onLocationSelect={handleMapSelect}
        />
      </View>

      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <View style={styles.buttonRow}>
            <Button
              mode="outlined"
              icon="crosshairs-gps"
              onPress={handleUseCurrentGps}
              loading={locating}
              disabled={locating}
              style={styles.flexBtn}
            >
              Detect GPS
            </Button>
            {gpsHardwareDisabled ? (
              <Button mode="outlined" icon="cog" onPress={openLocationSettingsAsync}>
                Enable GPS
              </Button>
            ) : null}
          </View>

          {statusMessage ? (
            <Text variant="bodySmall" style={styles.statusText}>
              {statusMessage}
            </Text>
          ) : (
            <Text variant="bodySmall" style={styles.muted}>
              Tap anywhere on the OpenStreetMap or drag the pin to set coordinates.
            </Text>
          )}

          <FormField
            label="Location Address / Landmark"
            value={addressText}
            onChangeText={(val) => {
              setAddressText(val);
              setLocationSource('manual');
            }}
            placeholder="Enter highway marker, street, or landmark"
          />

          <Button mode="contained" onPress={handleConfirm} contentStyle={styles.confirmContent}>
            Confirm Location
          </Button>
        </Card.Content>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  mapWrapper: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  cardContent: {
    gap: SPACING.sm,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  flexBtn: {
    flex: 1,
  },
  statusText: {
    color: COLORS.primaryDark,
  },
  muted: {
    color: COLORS.textSecondary,
  },
  confirmContent: {
    minHeight: 48,
  },
});
