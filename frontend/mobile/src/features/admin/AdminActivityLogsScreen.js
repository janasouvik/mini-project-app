import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Card, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import { EmptyView, ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { getAdminActivityLogs } from '../../services/adminService';
import { extractErrorMessage } from '../../services/apiClient';

export default function AdminActivityLogsScreen() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadLogs = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const list = await getAdminActivityLogs();
      setLogs(list);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load activity logs'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadLogs();
    }, [loadLogs])
  );

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading audit logs..." />
      </ScreenContainer>
    );
  }

  if (error) {
    return (
      <ScreenContainer scroll={false}>
        <ErrorView message={error} onRetry={() => loadLogs()} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll={false}>
      {logs.length === 0 ? (
        <EmptyView icon="history" title="No administrative actions logged yet" />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadLogs(true)} />
          }
        >
          {logs.map((log) => (
            <Card key={log._id} style={styles.card}>
              <Card.Content style={styles.cardContent}>
                <Text variant="labelLarge" style={styles.action}>
                  {log.action}
                </Text>
                <Text variant="bodySmall" style={styles.muted}>
                  Admin: {log.adminId?.name || 'Admin'} • Target: {log.targetType}
                </Text>
                <Text variant="bodySmall" style={styles.muted}>
                  {new Date(log.createdAt).toLocaleString()}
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
  action: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  muted: {
    color: COLORS.textSecondary,
  },
});
