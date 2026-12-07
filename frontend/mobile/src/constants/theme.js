import { MD3LightTheme } from 'react-native-paper';

export const COLORS = {
  primary: '#1D4ED8',
  primaryDark: '#1E40AF',
  primaryLight: '#DBEAFE',
  emergency: '#DC2626',
  emergencyLight: '#FEE2E2',
  warning: '#D97706',
  warningLight: '#FEF3C7',
  success: '#15803D',
  successLight: '#DCFCE7',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  border: '#E2E8F0',
  offlineBg: '#FEF2F2',
  offlineText: '#991B1B',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const APP_THEME = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: COLORS.primary,
    error: COLORS.emergency,
    background: COLORS.background,
    surface: COLORS.surface,
    onSurface: COLORS.textPrimary,
    outline: COLORS.border,
  },
};
