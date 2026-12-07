import React, { useCallback, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { Button, Card, Divider, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { COLORS, SPACING } from '../../constants/theme';
import { CONFIG } from '../../constants/config';
import { useAuth } from '../../context/AuthContext';
import { useNetwork } from '../../context/NetworkContext';
import {
  getDeviceDiagnosticsAsync,
  isIgnoringBatteryOptimizationsAsync,
  isNativeDiagnosticsAvailable,
  openLocationSettingsAsync,
  openWirelessSettingsAsync,
  requestIgnoreBatteryOptimizationsAsync,
} from '../../../modules/android/kotlin-native-modules';

export default function SettingsScreen() {
  const { user, signOut } = useAuth();
  const { isOnline, networkType, refreshNetworkState } = useNetwork();
  const [locationPerm, setLocationPerm] = useState('unknown');
  const [notifPerm, setNotifPerm] = useState('unknown');
  const [diagnostics, setDiagnostics] = useState(null);
  const [ignoringBattery, setIgnoringBattery] = useState(null);

  const loadStatus = useCallback(async () => {
    const [loc, notif, diag, battery] = await Promise.all([
      Location.getForegroundPermissionsAsync().catch(() => ({ status: 'unknown' })),
      Notifications.getPermissionsAsync().catch(() => ({ status: 'unknown' })),
      getDeviceDiagnosticsAsync().catch(() => null),
      isIgnoringBatteryOptimizationsAsync().catch(() => null),
    ]);
    setLocationPerm(loc.status);
    setNotifPerm(notif.status);
    setDiagnostics(diag);
    setIgnoringBattery(battery);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStatus();
    }, [loadStatus])
  );

  const requestLocation = async () => {
    await Location.requestForegroundPermissionsAsync();
    await loadStatus();
  };

  const requestNotifications = async () => {
    await Notifications.requestPermissionsAsync();
    await loadStatus();
  };

  return (
    <ScreenContainer>
      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <Text variant="titleMedium" style={styles.sectionTitle}>
            Android Permissions
          </Text>

          <View style={styles.rowBetween}>
            <Text variant="bodyMedium">Location Permission</Text>
            <StatusBadge
              label={locationPerm.toUpperCase()}
              tone={locationPerm === 'granted' ? 'success' : 'warning'}
            />
          </View>
          {locationPerm !== 'granted' ? (
            <Button mode="outlined" onPress={requestLocation}>
              Grant Location Permission
            </Button>
          ) : null}

          <Divider style={styles.divider} />

          <View style={styles.rowBetween}>
            <Text variant="bodyMedium">Notifications Permission</Text>
            <StatusBadge
              label={notifPerm.toUpperCase()}
              tone={notifPerm === 'granted' ? 'success' : 'warning'}
            />
          </View>
          {notifPerm !== 'granted' ? (
            <Button mode="outlined" onPress={requestNotifications}>
              Enable Notifications
            </Button>
          ) : null}
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <Text variant="titleMedium" style={styles.sectionTitle}>
            Device & Connectivity Diagnostics
          </Text>
          <Text variant="bodySmall" style={styles.muted}>
            Connectivity: {isOnline ? `Online (${networkType})` : 'Offline'}
          </Text>
          <Text variant="bodySmall" style={styles.muted}>
            API Server: {CONFIG.API_URL}
          </Text>
          <Text variant="bodySmall" style={styles.muted}>
            Kotlin Native Bridge:{' '}
            {isNativeDiagnosticsAvailable()
              ? 'Active (Expo Dev Build)'
              : Platform.OS === 'android'
                ? 'Fallback Mode'
                : 'Non-Android Host'}
          </Text>

          {diagnostics ? (
            <>
              <Text variant="bodySmall" style={styles.muted}>
                GPS Hardware: {diagnostics.isLocationEnabled ? 'Enabled' : 'Disabled'} • Voice
                Call Ready: {diagnostics.canAttemptVoiceCall ? 'Yes' : 'No'}
              </Text>
              <Text variant="bodySmall" style={styles.muted}>
                Battery Optimization Exempt: {ignoringBattery ? 'Yes' : 'No'}
              </Text>
              <View style={styles.btnRow}>
                <Button
                  mode="outlined"
                  compact
                  onPress={openLocationSettingsAsync}
                  style={styles.halfBtn}
                >
                  GPS Settings
                </Button>
                <Button
                  mode="outlined"
                  compact
                  onPress={openWirelessSettingsAsync}
                  style={styles.halfBtn}
                >
                  Network Settings
                </Button>
              </View>
              {!ignoringBattery ? (
                <Button mode="outlined" onPress={requestIgnoreBatteryOptimizationsAsync}>
                  Allow Background Tracking (Battery)
                </Button>
              ) : null}
            </>
          ) : null}

          <Button
            mode="text"
            icon="refresh"
            onPress={async () => {
              await refreshNetworkState();
              await loadStatus();
            }}
          >
            Refresh Diagnostics
          </Button>
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <Text variant="titleMedium" style={styles.sectionTitle}>
            Account
          </Text>
          <Text variant="bodySmall" style={styles.muted}>
            Signed in as {user?.name} ({user?.role?.toUpperCase()})
          </Text>
          <Button
            mode="contained"
            buttonColor={COLORS.emergency}
            onPress={signOut}
            style={styles.logoutBtn}
          >
            Sign Out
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
  cardContent: {
    gap: SPACING.xs,
  },
  sectionTitle: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  divider: {
    marginVertical: SPACING.sm,
  },
  muted: {
    color: COLORS.textSecondary,
  },
  btnRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  halfBtn: {
    flex: 1,
  },
  logoutBtn: {
    marginTop: SPACING.sm,
  },
});
