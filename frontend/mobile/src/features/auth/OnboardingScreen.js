import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Button, Card, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import { COLORS, SPACING } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';

const SLIDES = [
  {
    icon: 'map-marker-radius',
    title: 'Find Verified Nearby Mechanics',
    description:
      'Discover approved mechanics around your exact breakdown spot with distance, specialization, and live status tracking.',
  },
  {
    icon: 'wifi-strength-off-outline',
    title: 'Works Even Without Internet',
    description:
      'Access saved roadside support numbers, emergency instructions, and save breakdown reports locally until you reconnect.',
  },
  {
    icon: 'shield-check',
    title: 'Transparent Billing & Accountability',
    description:
      'Track job progress step-by-step, review completed services, record payments, and raise complaints if needed.',
  },
];

export default function OnboardingScreen() {
  const { completeOnboarding } = useAuth();
  const [step, setStep] = useState(0);
  const current = SLIDES[step];
  const isLast = step === SLIDES.length - 1;

  const handleNext = async () => {
    if (isLast) {
      await completeOnboarding();
    } else {
      setStep((s) => s + 1);
    }
  };

  return (
    <ScreenContainer scroll={false} showOfflineBanner={false} style={styles.container}>
      <View style={styles.topActions}>
        <Button mode="text" onPress={completeOnboarding}>
          Skip
        </Button>
      </View>

      <View style={styles.centerBlock}>
        <View style={styles.badge}>
          <MaterialCommunityIcons name={current.icon} size={52} color={COLORS.primary} />
        </View>
        <Text variant="headlineSmall" style={styles.title}>
          {current.title}
        </Text>
        <Card style={styles.card}>
          <Card.Content>
            <Text variant="bodyLarge" style={styles.description}>
              {current.description}
            </Text>
          </Card.Content>
        </Card>

        <View style={styles.dots}>
          {SLIDES.map((_, idx) => (
            <View key={idx} style={[styles.dot, idx === step && styles.dotActive]} />
          ))}
        </View>
      </View>

      <View style={styles.footer}>
        {step > 0 ? (
          <Button mode="outlined" onPress={() => setStep((s) => s - 1)} style={styles.halfBtn}>
            Back
          </Button>
        ) : (
          <View style={styles.halfBtn} />
        )}
        <Button mode="contained" onPress={handleNext} style={styles.halfBtn}>
          {isLast ? 'Get Started' : 'Next'}
        </Button>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'space-between',
  },
  topActions: {
    alignItems: 'flex-end',
  },
  centerBlock: {
    alignItems: 'center',
    gap: SPACING.lg,
  },
  badge: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: COLORS.textPrimary,
    fontWeight: '700',
    textAlign: 'center',
  },
  card: {
    backgroundColor: COLORS.surface,
    width: '100%',
  },
  description: {
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  dots: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.border,
  },
  dotActive: {
    width: 24,
    backgroundColor: COLORS.primary,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: SPACING.md,
    paddingBottom: SPACING.lg,
  },
  halfBtn: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
  },
});
