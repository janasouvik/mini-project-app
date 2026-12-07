import React from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ActivityIndicator, Button, Text } from 'react-native-paper';
import { COLORS, SPACING } from '../constants/theme';

export function LoadingView({ message = 'Loading...' }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={COLORS.primary} />
      <Text variant="bodyMedium" style={styles.message}>
        {message}
      </Text>
    </View>
  );
}

export function EmptyView({ icon = 'inbox-outline', title, message, actionLabel, onAction }) {
  return (
    <View style={styles.center}>
      <MaterialCommunityIcons name={icon} size={48} color={COLORS.textSecondary} />
      <Text variant="titleMedium" style={styles.title}>
        {title}
      </Text>
      {message ? (
        <Text variant="bodyMedium" style={styles.message}>
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button mode="contained" onPress={onAction} style={styles.actionBtn}>
          {actionLabel}
        </Button>
      ) : null}
    </View>
  );
}

export function ErrorView({ message, onRetry }) {
  return (
    <View style={styles.center}>
      <MaterialCommunityIcons name="alert-circle-outline" size={48} color={COLORS.emergency} />
      <Text variant="titleMedium" style={styles.title}>
        Unable to load data
      </Text>
      <Text variant="bodyMedium" style={styles.message}>
        {message}
      </Text>
      {onRetry ? (
        <Button mode="outlined" onPress={onRetry} style={styles.actionBtn}>
          Try Again
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
    gap: SPACING.sm,
  },
  title: {
    color: COLORS.textPrimary,
    fontWeight: '700',
    textAlign: 'center',
  },
  message: {
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  actionBtn: {
    marginTop: SPACING.sm,
  },
});
