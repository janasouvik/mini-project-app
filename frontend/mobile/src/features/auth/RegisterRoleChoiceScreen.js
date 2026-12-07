import React from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Button, Card, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import { COLORS, SPACING } from '../../constants/theme';

export default function RegisterRoleChoiceScreen({ navigation }) {
  return (
    <ScreenContainer>
      <Text variant="headlineSmall" style={styles.title}>
        Choose Account Type
      </Text>
      <Text variant="bodyMedium" style={styles.subtitle}>
        Select how you want to use Smart Roadside Mechanic
      </Text>

      <Card style={styles.card} onPress={() => navigation.navigate('CustomerRegister')}>
        <Card.Content style={styles.cardContent}>
          <View style={[styles.iconBox, { backgroundColor: COLORS.primaryLight }]}>
            <MaterialCommunityIcons name="car" size={32} color={COLORS.primary} />
          </View>
          <View style={styles.textBox}>
            <Text variant="titleMedium" style={styles.cardTitle}>
              Vehicle Owner (Customer)
            </Text>
            <Text variant="bodySmall" style={styles.cardDesc}>
              Manage your vehicles, report breakdowns, find nearby verified mechanics, and track help live.
            </Text>
          </View>
        </Card.Content>
      </Card>

      <Card style={styles.card} onPress={() => navigation.navigate('MechanicRegister')}>
        <Card.Content style={styles.cardContent}>
          <View style={[styles.iconBox, { backgroundColor: COLORS.warningLight }]}>
            <MaterialCommunityIcons name="wrench" size={32} color={COLORS.warning} />
          </View>
          <View style={styles.textBox}>
            <Text variant="titleMedium" style={styles.cardTitle}>
              Roadside Mechanic / Workshop
            </Text>
            <Text variant="bodySmall" style={styles.cardDesc}>
              Register with your specializations & verification documents. Admin approval enables customer dispatch.
            </Text>
          </View>
        </Card.Content>
      </Card>

      <Button
        mode="text"
        onPress={() => navigation.goBack()}
        style={styles.backBtn}
      >
        Already have an account? Sign In
      </Button>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
  },
  subtitle: {
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    marginBottom: SPACING.xl,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    marginBottom: SPACING.lg,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBox: {
    flex: 1,
    gap: SPACING.xs,
  },
  cardTitle: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  cardDesc: {
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  backBtn: {
    marginTop: SPACING.md,
  },
});
