import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AdminDashboardScreen from '../features/admin/AdminDashboardScreen';
import AdminMechanicsScreen from '../features/admin/AdminMechanicsScreen';
import AdminMechanicVerificationScreen from '../features/admin/AdminMechanicVerificationScreen';
import AdminRequestsScreen from '../features/admin/AdminRequestsScreen';
import AdminComplaintsScreen from '../features/admin/AdminComplaintsScreen';
import AdminComplaintDetailScreen from '../features/admin/AdminComplaintDetailScreen';
import AdminMoreMenuScreen from '../features/admin/AdminMoreMenuScreen';
import AdminCustomerListScreen from '../features/admin/AdminCustomerListScreen';
import AdminCustomerDetailScreen from '../features/admin/AdminCustomerDetailScreen';
import AdminOfflineServicesScreen from '../features/admin/AdminOfflineServicesScreen';
import AdminPaymentsScreen from '../features/admin/AdminPaymentsScreen';
import AdminActivityLogsScreen from '../features/admin/AdminActivityLogsScreen';
import ServiceDetailsScreen from '../features/requests/ServiceDetailsScreen';
import RecordOfflineServiceScreen from '../features/mechanic/RecordOfflineServiceScreen';
import SettingsScreen from '../features/auth/SettingsScreen';
import { COLORS } from '../constants/theme';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function AdminTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textSecondary,
      }}
    >
      <Tab.Screen
        name="AdminHome"
        component={AdminDashboardScreen}
        options={{
          title: 'Overview',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="shield-account" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Mechanics"
        component={AdminMechanicsScreen}
        options={{
          title: 'Mechanics',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="account-wrench" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Requests"
        component={AdminRequestsScreen}
        options={{
          title: 'Requests',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="clipboard-list" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Complaints"
        component={AdminComplaintsScreen}
        options={{
          title: 'Complaints',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="alert-circle" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="More"
        component={AdminMoreMenuScreen}
        options={{
          title: 'More',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="menu" color={color} size={size} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export default function AdminNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerTitleAlign: 'center' }}>
      <Stack.Screen
        name="AdminTabs"
        component={AdminTabs}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="AdminMechanicVerification"
        component={AdminMechanicVerificationScreen}
        options={{ title: 'Mechanic Verification' }}
      />
      <Stack.Screen
        name="AdminCustomerList"
        component={AdminCustomerListScreen}
        options={{ title: 'Customers' }}
      />
      <Stack.Screen
        name="AdminCustomerDetail"
        component={AdminCustomerDetailScreen}
        options={{ title: 'Customer Profile' }}
      />
      <Stack.Screen
        name="AdminOfflineServices"
        component={AdminOfflineServicesScreen}
        options={{ title: 'Offline Service Records' }}
      />
      <Stack.Screen
        name="AdminPayments"
        component={AdminPaymentsScreen}
        options={{ title: 'Payment Monitoring' }}
      />
      <Stack.Screen
        name="AdminComplaintDetail"
        component={AdminComplaintDetailScreen}
        options={{ title: 'Complaint Details' }}
      />
      <Stack.Screen
        name="AdminActivityLogs"
        component={AdminActivityLogsScreen}
        options={{ title: 'Admin Activity Logs' }}
      />
      <Stack.Screen
        name="ServiceDetails"
        component={ServiceDetailsScreen}
        options={{ title: 'Service Request Details' }}
      />
      <Stack.Screen
        name="RecordOfflineService"
        component={RecordOfflineServiceScreen}
        options={{ title: 'Record Offline Service' }}
      />
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: 'Settings & Diagnostics' }}
      />
    </Stack.Navigator>
  );
}
