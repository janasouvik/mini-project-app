import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LoginScreen from '../features/auth/LoginScreen';
import RegisterRoleChoiceScreen from '../features/auth/RegisterRoleChoiceScreen';
import CustomerRegisterScreen from '../features/auth/CustomerRegisterScreen';
import MechanicRegisterScreen from '../features/auth/MechanicRegisterScreen';
import ForgotPasswordScreen from '../features/auth/ForgotPasswordScreen';
import ResetPasswordScreen from '../features/auth/ResetPasswordScreen';

const Stack = createNativeStackNavigator();

export default function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerTitleAlign: 'center' }}>
      <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
      <Stack.Screen
        name="RegisterRoleChoice"
        component={RegisterRoleChoiceScreen}
        options={{ title: 'Create Account' }}
      />
      <Stack.Screen
        name="CustomerRegister"
        component={CustomerRegisterScreen}
        options={{ title: 'Customer Sign Up' }}
      />
      <Stack.Screen
        name="MechanicRegister"
        component={MechanicRegisterScreen}
        options={{ title: 'Mechanic Sign Up' }}
      />
      <Stack.Screen
        name="ForgotPassword"
        component={ForgotPasswordScreen}
        options={{ title: 'Forgot Password' }}
      />
      <Stack.Screen
        name="ResetPassword"
        component={ResetPasswordScreen}
        options={{ title: 'Reset Password' }}
      />
    </Stack.Navigator>
  );
}
