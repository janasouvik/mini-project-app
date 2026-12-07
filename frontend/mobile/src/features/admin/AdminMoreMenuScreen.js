import React from 'react';
import { StyleSheet } from 'react-native';
import { Button, Card, Divider, List } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import { COLORS, SPACING } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';

export default function AdminMoreMenuScreen({ navigation }) {
  const { signOut } = useAuth();

  return (
    <ScreenContainer>
      <Card style={styles.card}>
        <List.Item
          title="Customer Management"
          description="Search customers, inspect vehicles, and manage account status"
          left={(props) => <List.Icon {...props} icon="account-group" />}
          right={(props) => <List.Icon {...props} icon="chevron-right" />}
          onPress={() => navigation.navigate('AdminCustomerList')}
        />
        <Divider />
        <List.Item
          title="Offline Service Records"
          description="Monitor synced offline services or record an authorized service"
          left={(props) => <List.Icon {...props} icon="cloud-check" />}
          right={(props) => <List.Icon {...props} icon="chevron-right" />}
          onPress={() => navigation.navigate('AdminOfflineServices')}
        />
        <Divider />
        <List.Item
          title="Payment Status Monitoring"
          description="Track recorded service charges and payment statuses"
          left={(props) => <List.Icon {...props} icon="cash-multiple" />}
          right={(props) => <List.Icon {...props} icon="chevron-right" />}
          onPress={() => navigation.navigate('AdminPayments')}
        />
        <Divider />
        <List.Item
          title="Admin Activity Logs"
          description="Audit trail of administrative approvals and updates"
          left={(props) => <List.Icon {...props} icon="history" />}
          right={(props) => <List.Icon {...props} icon="chevron-right" />}
          onPress={() => navigation.navigate('AdminActivityLogs')}
        />
        <Divider />
        <List.Item
          title="Settings & Permissions"
          description="Android permissions, connectivity, and diagnostics"
          left={(props) => <List.Icon {...props} icon="cog" />}
          right={(props) => <List.Icon {...props} icon="chevron-right" />}
          onPress={() => navigation.navigate('Settings')}
        />
      </Card>

      <Button
        mode="outlined"
        textColor={COLORS.emergency}
        onPress={signOut}
        contentStyle={styles.btnContent}
        style={styles.logoutBtn}
      >
        Sign Out
      </Button>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  logoutBtn: {
    marginTop: SPACING.xl,
    borderColor: COLORS.emergency,
  },
  btnContent: {
    minHeight: 48,
  },
});
