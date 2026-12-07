import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Button, Card, Dialog, FAB, IconButton, Portal, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { EmptyView, ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { getVehicleTypeLabel } from '../../constants/domain';
import { deleteVehicle, listVehicles } from '../../services/vehicleService';
import { extractErrorMessage } from '../../services/apiClient';

export default function VehicleListScreen({ navigation }) {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadVehicles = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const data = await listVehicles();
      setVehicles(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load vehicles'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadVehicles();
    }, [loadVehicles])
  );

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteVehicle(deleteTarget._id);
      setDeleteTarget(null);
      await loadVehicles(true);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to delete vehicle'));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading your registered vehicles..." />
      </ScreenContainer>
    );
  }

  if (error && vehicles.length === 0) {
    return (
      <ScreenContainer scroll={false}>
        <ErrorView message={error} onRetry={() => loadVehicles()} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll={false}>
      <View style={styles.header}>
        <Text variant="headlineSmall" style={styles.title}>
          My Vehicles
        </Text>
        <Text variant="bodySmall" style={styles.subtitle}>
          Select a vehicle quickly when reporting a breakdown
        </Text>
      </View>

      {error ? (
        <Text variant="bodySmall" style={styles.inlineError}>
          {error}
        </Text>
      ) : null}

      {vehicles.length === 0 ? (
        <EmptyView
          icon="car-off"
          title="No vehicles registered"
          message="Add your vehicle details once so you can request roadside help in seconds."
          actionLabel="Add Vehicle"
          onAction={() => navigation.navigate('AddEditVehicle')}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadVehicles(true)} />
          }
        >
          {vehicles.map((vehicle) => (
            <Card key={vehicle._id} style={styles.card}>
              <Card.Content style={styles.cardRow}>
                <View style={styles.cardInfo}>
                  <Text variant="titleMedium" style={styles.vehicleTitle}>
                    {vehicle.brand} {vehicle.model}
                  </Text>
                  <Text variant="bodyMedium" style={styles.regNo}>
                    {vehicle.registrationNumber}
                  </Text>
                  <View style={styles.badges}>
                    <StatusBadge label={getVehicleTypeLabel(vehicle.vehicleType)} tone="info" />
                    <StatusBadge
                      label={`${vehicle.fuelType.toUpperCase()} • ${vehicle.manufacturingYear}`}
                      tone="success"
                    />
                  </View>
                </View>
                <View style={styles.actions}>
                  <IconButton
                    icon="pencil"
                    onPress={() => navigation.navigate('AddEditVehicle', { vehicle })}
                    accessibilityLabel="Edit vehicle"
                  />
                  <IconButton
                    icon="delete-outline"
                    iconColor={COLORS.emergency}
                    onPress={() => setDeleteTarget(vehicle)}
                    accessibilityLabel="Delete vehicle"
                  />
                </View>
              </Card.Content>
            </Card>
          ))}
        </ScrollView>
      )}

      <FAB
        icon="plus"
        label="Add Vehicle"
        style={styles.fab}
        color={COLORS.surface}
        onPress={() => navigation.navigate('AddEditVehicle')}
      />

      <Portal>
        <Dialog visible={Boolean(deleteTarget)} onDismiss={() => setDeleteTarget(null)}>
          <Dialog.Title>Remove Vehicle?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              Remove {deleteTarget?.brand} {deleteTarget?.model} ({deleteTarget?.registrationNumber})
              from your active vehicles?
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDeleteTarget(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button onPress={confirmDelete} textColor={COLORS.emergency} loading={deleting}>
              Remove
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: SPACING.md,
  },
  title: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  subtitle: {
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
  inlineError: {
    color: COLORS.emergency,
    marginBottom: SPACING.sm,
  },
  list: {
    gap: SPACING.md,
    paddingBottom: 96,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardInfo: {
    flex: 1,
    gap: SPACING.xs,
  },
  vehicleTitle: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  regNo: {
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    marginTop: SPACING.xs,
  },
  actions: {
    flexDirection: 'row',
  },
  fab: {
    position: 'absolute',
    right: SPACING.lg,
    bottom: SPACING.lg,
    backgroundColor: COLORS.primary,
  },
});
