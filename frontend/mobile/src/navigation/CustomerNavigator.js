import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import CustomerDashboardScreen from '../features/customer/CustomerDashboardScreen';
import CustomerProfileScreen from '../features/customer/CustomerProfileScreen';
import NearbyMechanicsScreen from '../features/mechanic-discovery/NearbyMechanicsScreen';
import MechanicDetailsScreen from '../features/mechanic-discovery/MechanicDetailsScreen';
import VehicleListScreen from '../features/vehicles/VehicleListScreen';
import AddEditVehicleScreen from '../features/vehicles/AddEditVehicleScreen';
import BreakdownReportScreen from '../features/breakdown/BreakdownReportScreen';
import LocationPickerScreen from '../features/breakdown/LocationPickerScreen';
import ServiceHistoryScreen from '../features/history/ServiceHistoryScreen';
import ServiceDetailsScreen from '../features/requests/ServiceDetailsScreen';
import ActiveServiceTrackingScreen from '../features/tracking/ActiveServiceTrackingScreen';
import HelpAndOfflineGuidesScreen from '../features/customer/HelpAndOfflineGuidesScreen';
import NotificationsScreen from '../features/notifications/NotificationsScreen';
import BillDetailsScreen from '../features/payments/BillDetailsScreen';
import SubmitReviewScreen from '../features/reviews/SubmitReviewScreen';
import ComplaintsScreen from '../features/complaints/ComplaintsScreen';
import FileComplaintScreen from '../features/complaints/FileComplaintScreen';
import SettingsScreen from '../features/auth/SettingsScreen';
import { COLORS } from '../constants/theme';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function CustomerTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textSecondary,
      }}
    >
      <Tab.Screen
        name="CustomerHome"
        component={CustomerDashboardScreen}
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="home" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Discover"
        component={NearbyMechanicsScreen}
        options={{
          title: 'Discover',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="map-search" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Requests"
        component={ServiceHistoryScreen}
        options={{
          title: 'Requests',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="clipboard-list" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Vehicles"
        component={VehicleListScreen}
        options={{
          title: 'Vehicles',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="car-multiple" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Profile"
        component={CustomerProfileScreen}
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

export default function CustomerNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerTitleAlign: 'center' }}>
      <Stack.Screen
        name="CustomerTabs"
        component={CustomerTabs}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="AddEditVehicle"
        component={AddEditVehicleScreen}
        options={({ route }) => ({
          title: route.params?.vehicle ? 'Edit Vehicle' : 'Add Vehicle',
        })}
      />
      <Stack.Screen
        name="BreakdownReport"
        component={BreakdownReportScreen}
        options={{ title: 'Report Breakdown' }}
      />
      <Stack.Screen
        name="LocationPicker"
        component={LocationPickerScreen}
        options={{ title: 'Select Location' }}
      />
      <Stack.Screen
        name="MechanicDetails"
        component={MechanicDetailsScreen}
        options={{ title: 'Mechanic Profile' }}
      />
      <Stack.Screen
        name="ServiceDetails"
        component={ServiceDetailsScreen}
        options={{ title: 'Service Request Details' }}
      />
      <Stack.Screen
        name="ActiveServiceTracking"
        component={ActiveServiceTrackingScreen}
        options={{ title: 'Live Service Tracking' }}
      />
      <Stack.Screen
        name="HelpAndOfflineGuides"
        component={HelpAndOfflineGuidesScreen}
        options={{ title: 'Offline Help & Guides' }}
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
        name="SubmitReview"
        component={SubmitReviewScreen}
        options={{ title: 'Rate & Review' }}
      />
      <Stack.Screen
        name="Complaints"
        component={ComplaintsScreen}
        options={{ title: 'Complaints' }}
      />
      <Stack.Screen
        name="FileComplaint"
        component={FileComplaintScreen}
        options={{ title: 'Raise a Complaint' }}
      />
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: 'Settings & Diagnostics' }}
      />
    </Stack.Navigator>
  );
}
