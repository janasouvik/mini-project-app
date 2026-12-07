import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as authService from '../services/authService';
import { setUnauthorizedHandler } from '../services/apiClient';
import {
  clearSession,
  getAccessToken,
  getHasSeenOnboarding,
  getRefreshToken,
  getStoredUser,
  saveSession,
  setHasSeenOnboarding,
} from '../storage/secureStorage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [hasSeenOnboarding, setOnboardingSeenState] = useState(true);

  const handleForcedLogout = useCallback(async () => {
    await clearSession();
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleForcedLogout);
    return () => setUnauthorizedHandler(null);
  }, [handleForcedLogout]);

  const bootstrapSession = useCallback(async () => {
    setIsBootstrapping(true);
    try {
      const seen = await getHasSeenOnboarding();
      setOnboardingSeenState(seen);

      const [token, cachedUser] = await Promise.all([getAccessToken(), getStoredUser()]);
      if (!token) {
        setUser(null);
        return;
      }

      if (cachedUser) {
        setUser(cachedUser);
      }

      try {
        const freshUser = await authService.getCurrentUser();
        await saveSession({ user: freshUser });
        setUser(freshUser);
      } catch (err) {
        // Keep cached session only if device is offline (network error without HTTP 401/403)
        if (err?.response?.status === 401 || err?.response?.status === 403) {
          await clearSession();
          setUser(null);
        }
      }
    } finally {
      setIsBootstrapping(false);
    }
  }, []);

  useEffect(() => {
    bootstrapSession();
  }, [bootstrapSession]);

  const completeOnboarding = useCallback(async () => {
    await setHasSeenOnboarding();
    setOnboardingSeenState(true);
  }, []);

  const signIn = useCallback(async (credentials) => {
    const data = await authService.login(credentials);
    await saveSession({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      user: data.user,
    });
    setUser(data.user);
    return data.user;
  }, []);

  const registerCustomer = useCallback(async (payload) => {
    const data = await authService.registerCustomer(payload);
    await saveSession({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      user: data.user,
    });
    setUser(data.user);
    return data.user;
  }, []);

  const registerMechanic = useCallback(async (payload) => {
    const data = await authService.registerMechanic(payload);
    await saveSession({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      user: data.user,
    });
    setUser(data.user);
    return data.user;
  }, []);

  const refreshProfile = useCallback(async () => {
    const freshUser = await authService.getCurrentUser();
    await saveSession({ user: freshUser });
    setUser(freshUser);
    return freshUser;
  }, []);

  const signOut = useCallback(async () => {
    try {
      const refreshToken = await getRefreshToken();
      if (refreshToken) {
        await authService.logout(refreshToken);
      }
    } catch {
      // Clear local session even if server is unreachable
    } finally {
      await clearSession();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || null,
        isAuthenticated: Boolean(user),
        isBootstrapping,
        hasSeenOnboarding,
        completeOnboarding,
        signIn,
        registerCustomer,
        registerMechanic,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
