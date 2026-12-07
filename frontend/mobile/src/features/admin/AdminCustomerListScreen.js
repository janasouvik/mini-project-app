import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Card, Searchbar, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { EmptyView, ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { getAdminCustomers } from '../../services/adminService';
import { extractErrorMessage } from '../../services/apiClient';

export default function AdminCustomerListScreen({ navigation }) {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadCustomers = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const list = await getAdminCustomers({ search });
        setCustomers(list);
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to load customers'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [search]
  );

  useFocusEffect(
    useCallback(() => {
      loadCustomers();
    }, [loadCustomers])
  );

  return (
    <ScreenContainer scroll={false}>
      <Searchbar
        placeholder="Search by name, email, or phone"
        value={search}
        onChangeText={setSearch}
        onSubmitEditing={() => loadCustomers()}
        style={styles.search}
      />

      {loading ? (
        <LoadingView message="Loading customers..." />
      ) : error ? (
        <ErrorView message={error} onRetry={() => loadCustomers()} />
      ) : customers.length === 0 ? (
        <EmptyView icon="account-off-outline" title="No customers found" />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadCustomers(true)} />
          }
        >
          {customers.map((c) => (
            <Card
              key={c._id}
              style={styles.card}
              onPress={() =>
                navigation.navigate('AdminCustomerDetail', { customerId: c._id })
              }
            >
              <Card.Content style={styles.cardContent}>
                <View style={styles.rowBetween}>
                  <Text variant="titleMedium" style={styles.name}>
                    {c.name}
                  </Text>
                  <StatusBadge
                    label={c.accountStatus.toUpperCase()}
                    tone={c.accountStatus === 'active' ? 'success' : 'danger'}
                  />
                </View>
                <Text variant="bodySmall" style={styles.muted}>
                  {c.email} • {c.phone}
                </Text>
              </Card.Content>
            </Card>
          ))}
        </ScrollView>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  search: {
    marginBottom: SPACING.md,
    backgroundColor: COLORS.surface,
  },
  list: {
    gap: SPACING.sm,
    paddingBottom: SPACING.xxl,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  cardContent: {
    gap: SPACING.xs,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  name: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: SPACING.xs,
  },
  muted: {
    color: COLORS.textSecondary,
  },
});
