import React from 'react';
import { StyleSheet } from 'react-native';
import { Chip } from 'react-native-paper';
import { COLORS } from '../constants/theme';

const TONE_STYLES = {
  success: { bg: COLORS.successLight, text: COLORS.success },
  warning: { bg: COLORS.warningLight, text: COLORS.warning },
  danger: { bg: COLORS.emergencyLight, text: COLORS.emergency },
  info: { bg: COLORS.primaryLight, text: COLORS.primaryDark },
};

export default function StatusBadge({ label, tone = 'info' }) {
  const palette = TONE_STYLES[tone] || TONE_STYLES.info;
  return (
    <Chip
      compact
      mode="flat"
      style={[styles.chip, { backgroundColor: palette.bg }]}
      textStyle={[styles.text, { color: palette.text }]}
    >
      {label}
    </Chip>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
  },
  text: {
    fontWeight: '700',
    fontSize: 12,
  },
});
