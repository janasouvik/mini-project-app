import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import apiClient from './apiClient';
import { ensureTrackingChannelAsync } from '../../modules/android/kotlin-native-modules';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function configurePushNotifications() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('roadside_alerts', {
      name: 'Roadside Service Alerts',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
      vibrationPattern: [0, 250, 250, 250],
    });
    await ensureTrackingChannelAsync().catch(() => {});
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const req = await Notifications.requestPermissionsAsync();
    finalStatus = req.status;
  }

  if (finalStatus !== 'granted') {
    return null;
  }

  try {
    const tokenRes = await Notifications.getExpoPushTokenAsync();
    const token = tokenRes?.data;
    if (token) {
      await apiClient.post('/auth/push-token', { expoPushToken: token }).catch(() => {});
    }
    return token || null;
  } catch {
    return null;
  }
}

export async function listNotifications(params = {}) {
  const res = await apiClient.get('/notifications', { params });
  return res.data.data;
}

export async function markNotificationRead(notificationId) {
  const res = await apiClient.patch(`/notifications/${notificationId}/read`);
  return res.data.data.notification;
}

export async function markAllNotificationsRead() {
  await apiClient.patch('/notifications/read-all');
}
