import React, { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { useNetwork } from '../../context/NetworkContext';
import { getDeviceDiagnosticsAsync } from '../../services/locationService';
import {
  getCachedServiceCentres,
  getEmergencyGuides,
  refreshEmergencyServiceCentres,
} from '../../services/offlineSyncService';

export default function HelpAndOfflineGuidesScreen() {
  const { isOnline } = useNetwork();
  const [centres, setCentres] = useState([]);
  const [guides, setGuides] = useState([]);
  const [diagnostics, setDiagnostics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadOfflineResources = useCallback(async () => {
    setLoading(true);
    try {
      const [cachedCentres, guideList, diag] = await Promise.all([
        getCachedServiceCentres(),
        getEmergencyGuides(),
        getDeviceDiagnosticsAsync().catch(() => null),
      ]);
      setCentres(cachedCentres);
      setGuides(guideList);
      setDiagnostics(diag);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOfflineResources();
  }, [loadOfflineResources]);

  const handleRefreshCentres = async () => {
    setRefreshing(true);
    try {
      await refreshEmergencyServiceCentres();
      const updated = await getCachedServiceCentres();
      setCentres(updated);
    } catch {
      // Retain existing SQLite cache if refresh fails
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading offline emergency resources..." />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <Card style={styles.card}>
        <Card.Content style={styles.cardContent}>
          <View style={styles.rowBetween}>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Emergency & Offline Support
            </Text>
            <StatusBadge
              label={isOnline ? 'ONLINE' : 'OFFLINE READY'}
              tone={isOnline ? 'success' : 'warning'}
            />
          </View>
          <Text variant="bodySmall" style={styles.muted}>
            Saved service-centre contacts and safety guides are stored locally on your device for
            zero-internet breakdowns.
          </Text>
          {diagnostics ? (
            <Text variant="bodySmall" style={styles.diagText}>
              Cellular Voice Ready: {diagnostics.canAttemptVoiceCall ? 'Yes' : 'Check SIM/Airplane Mode'} •{' '}
              GPS Hardware: {diagnostics.isLocationEnabled ? 'Enabled' : 'Disabled'}
            </Text>
          ) : null}
          {isOnline ? (
            <Button
              mode="outlined"
              icon="sync"
              onPress={handleRefreshCentres}
              loading={refreshing}
              disabled={refreshing}
            >
              Update Cached Service Centres
            </Button>
          ) : null}
        </Card.Content>
      </Card>

      <Text variant="titleMedium" style={styles.heading}>
        Saved Service Centres ({centres.length})
      </Text>
      {centres.length === 0 ? (
        <Card style={styles.card}>
          <Card.Content>
            <Text variant="bodyMedium" style={styles.muted}>
              No cached service centres yet. Tap "Update Cached Service Centres" while online to
              store verified roadside numbers for offline emergencies.
            </Text>
          </Card.Content>
        </Card>
      ) : (
        centres.map((centre) => (
          <Card key={centre.id} style={styles.card}>
            <Card.Content style={styles.cardContent}>
              <Text variant="titleSmall" style={styles.sectionTitle}>
                {centre.workshop_name || centre.name}
              </Text>
              <Text variant="bodySmall" style={styles.muted}>
                {centre.address || centre.service_area}
              </Text>
              <Button
                mode="contained"
                buttonColor={COLORS.success}
                icon="phone"
                onPress={() => Linking.openURL(`tel:${centre.phone}`)}
              >
                Call {centre.phone}
              </Button>
            </Card.Content>
          </Card>
        ))
      )}

      <Text variant="titleMedium" style={styles.heading}>
        Offline Emergency Instructions
      </Text>
      {guides.map((guide) => (
        <Card key={guide.id} style={styles.card}>
          <Card.Content style={styles.cardContent}>
            <Text variant="titleSmall" style={styles.sectionTitle}>
              {guide.title}
            </Text>
            {guide.safety_warning ? (
              <View style={styles.warningBox}>
                <Text variant="bodySmall" style={styles.warningText}>
                  Warning: {guide.safety_warning}
                </Text>
              </View>
            ) : null}
            <Divider style={styles.divider} />
            {(guide.steps || []).map((step, idx) => (
              <Text key={idx} variant="bodySmall" style={styles.stepText}>
                {idx + 1}. {step}
              </Text>
            ))}
          </Card.Content>
        </Card>
      ))}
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
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heading: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  muted: {
    color: COLORS.textSecondary,
  },
  diagText: {
    color: COLORS.primaryDark,
    fontWeight: '600',
  },
  warningBox: {
    backgroundColor: COLORS.emergencyLight,
    padding: SPACING.sm,
    borderRadius: 8,
  },
  warningText: {
    color: COLORS.emergency,
    fontWeight: '600',
  },
  divider: {
    marginVertical: SPACING.xs,
  },
  stepText: {
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
});
