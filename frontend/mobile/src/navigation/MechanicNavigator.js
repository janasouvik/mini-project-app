import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import MechanicDashboardScreen from '../features/mechanic/MechanicDashboardScreen';
import IncomingRequestsScreen from '../features/mechanic/IncomingRequestsScreen';
import ActiveJobScreen from '../features/mechanic/ActiveJobScreen';
import CompleteJobScreen from '../features/mechanic/CompleteJobScreen';
import CompletedJobsScreen from '../features/mechanic/CompletedJobsScreen';
import MechanicProfileScreen from '../features/mechanic/MechanicProfileScreen';
import OfflineRecordsListScreen from '../features/mechanic/OfflineRecordsListScreen';
import RecordOfflineServiceScreen from '../features/mechanic/RecordOfflineServiceScreen';
import NotificationsScreen from '../features/notifications/NotificationsScreen';
import BillDetailsScreen from '../features/payments/BillDetailsScreen';
import MechanicReviewsScreen from '../features/mechanic/MechanicReviewsScreen';
import SettingsScreen from '../features/auth/SettingsScreen';
import { COLORS } from '../constants/theme';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function MechanicTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textSecondary,
      }}
    >
      <Tab.Screen
        name="MechanicHome"
        component={MechanicDashboardScreen}
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="view-dashboard" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Incoming"
        component={IncomingRequestsScreen}
        options={{
          title: 'Incoming',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="bell-ring" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="ActiveJob"
        component={ActiveJobScreen}
        options={{
          title: 'Active Job',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="wrench" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Offline"
        component={OfflineRecordsListScreen}
        options={{
          title: 'Offline',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="cloud-sync" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Jobs"
        component={CompletedJobsScreen}
        options={{
          title: 'Jobs',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="history" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="MechanicProfile"
        component={MechanicProfileScreen}
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="account" color={color} size={size} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export default function MechanicNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerTitleAlign: 'center' }}>
      <Stack.Screen
        name="MechanicTabs"
        component={MechanicTabs}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="CompleteJob"
        component={CompleteJobScreen}
        options={{ title: 'Complete Service Job' }}
      />
      <Stack.Screen
        name="RecordOfflineService"
        component={RecordOfflineServiceScreen}
        options={{ title: 'Record Offline Service' }}
      />
      <Stack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: 'Notifications' }}
      />
      <Stack.Screen
        name="BillDetails"
        component={BillDetailsScreen}
        options={{ title: 'Bill & Payment Status' }}
      />
      <Stack.Screen
        name="MechanicReviews"
        component={MechanicReviewsScreen}
        options={{ title: 'Customer Reviews' }}
      />
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: 'Settings & Diagnostics' }}
      />
    </Stack.Navigator>
  );
}
