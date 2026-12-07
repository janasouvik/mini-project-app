import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Button, Card, Text } from 'react-native-paper';
import ScreenContainer from '../../components/ScreenContainer';
import StatusBadge from '../../components/StatusBadge';
import { EmptyView, ErrorView, LoadingView } from '../../components/StateViews';
import { COLORS, SPACING } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/notificationService';
import { extractErrorMessage } from '../../services/apiClient';

export default function NotificationsScreen({ navigation }) {
  const { role } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadInbox = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const data = await listNotifications();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load notifications'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadInbox();
    }, [loadInbox])
  );

  const handleMarkAllRead = async () => {
    await markAllNotificationsRead();
    await loadInbox(true);
  };

  const handleOpenNotification = async (item) => {
    if (!item.isRead) {
      await markNotificationRead(item._id).catch(() => {});
    }

    if (item.relatedEntityType === 'service_request' && item.relatedEntityId) {
      if (role === 'customer') {
        navigation.navigate('ServiceDetails', { requestId: item.relatedEntityId });
        return;
      }
      if (role === 'mechanic') {
        navigation.navigate('MechanicTabs', { screen: 'Incoming' });
        return;
      }
    }

    await loadInbox(true);
  };

  if (loading) {
    return (
      <ScreenContainer scroll={false}>
        <LoadingView message="Loading notifications..." />
      </ScreenContainer>
    );
  }

  if (error && notifications.length === 0) {
    return (
      <ScreenContainer scroll={false}>
        <ErrorView message={error} onRetry={() => loadInbox()} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer scroll={false}>
      <View style={styles.headerRow}>
        <Text variant="titleMedium" style={styles.unreadText}>
          Unread: {unreadCount}
        </Text>
        {unreadCount > 0 ? (
          <Button mode="text" compact onPress={handleMarkAllRead}>
            Mark All Read
          </Button>
        ) : null}
      </View>

      {notifications.length === 0 ? (
        <EmptyView
          icon="bell-outline"
          title="No notifications yet"
          message="Service updates, mechanic assignments, and alerts will appear here."
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadInbox(true)} />
          }
        >
          {notifications.map((item) => (
            <Card
              key={item._id}
              style={[styles.card, !item.isRead && styles.unreadCard]}
              onPress={() => handleOpenNotification(item)}
            >
              <Card.Content style={styles.cardContent}>
                <View style={styles.rowBetween}>
                  <Text variant="titleSmall" style={styles.title}>
                    {item.title}
                  </Text>
                  {!item.isRead ? <StatusBadge label="NEW" tone="info" /> : null}
                </View>
                <Text variant="bodyMedium" style={styles.body}>
                  {item.body}
                </Text>
                <Text variant="bodySmall" style={styles.date}>
                  {new Date(item.createdAt).toLocaleString()}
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  unreadText: {
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  list: {
    gap: SPACING.sm,
    paddingBottom: SPACING.xxl,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
  },
  unreadCard: {
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  cardContent: {
    gap: SPACING.xs,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: SPACING.xs,
  },
  body: {
    color: COLORS.textPrimary,
  },
  date: {
    color: COLORS.textSecondary,
  },
});
