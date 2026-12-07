import React from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from 'react-native-paper';
import { useNetwork } from '../context/NetworkContext';
import { COLORS, SPACING } from '../constants/theme';

export default function OfflineBanner() {
  const { isOnline } = useNetwork();

  if (isOnline) {
    return null;
  }

  return (
    <View style={styles.banner} accessibilityRole="alert">
      <MaterialCommunityIcons name="wifi-off" size={16} color={COLORS.offlineText} />
      <Text variant="labelMedium" style={styles.text}>
        Offline Mode — Server requests require internet connectivity
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: COLORS.offlineBg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.emergencyLight,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  text: {
    color: COLORS.offlineText,
    flex: 1,
    fontWeight: '600',
  },
});
