import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useNetwork } from '../context/NetworkContext';
import {
  refreshEmergencyServiceCentres,
  syncPendingOfflineRecords,
} from '../services/offlineSyncService';
import { connectSocket, disconnectSocket } from '../services/socketService';
import { configurePushNotifications } from '../services/notificationService';
import SplashScreen from '../features/auth/SplashScreen';
import OnboardingScreen from '../features/auth/OnboardingScreen';
import ChangePasswordScreen from '../features/auth/ChangePasswordScreen';
import AuthStack from './AuthStack';
import CustomerNavigator from './CustomerNavigator';
import MechanicNavigator from './MechanicNavigator';
import AdminNavigator from './AdminNavigator';

export default function RootNavigator() {
  const { isBootstrapping, hasSeenOnboarding, isAuthenticated, role, user } = useAuth();
  const { isOnline } = useNetwork();

  useEffect(() => {
    if (!isAuthenticated || !isOnline || !user?._id) {
      disconnectSocket();
      return;
    }

    connectSocket().catch(() => {});
    configurePushNotifications().catch(() => {});

    if (role === 'customer') {
      refreshEmergencyServiceCentres().catch(() => {});
    } else if (role === 'mechanic') {
      syncPendingOfflineRecords(user._id).catch(() => {});
    }
  }, [isAuthenticated, isOnline, role, user?._id]);

  if (isBootstrapping) {
    return <SplashScreen />;
  }

  if (!hasSeenOnboarding) {
    return <OnboardingScreen />;
  }

  let content = <AuthStack />;
  if (isAuthenticated) {
    if (user?.mustRotatePassword) {
      content = <ChangePasswordScreen />;
    } else if (role === 'customer') {
      content = <CustomerNavigator />;
    } else if (role === 'mechanic') {
      content = <MechanicNavigator />;
    } else if (role === 'admin') {
      content = <AdminNavigator />;
    }
  }

  return <NavigationContainer>{content}</NavigationContainer>;
}
