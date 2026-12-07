import * as SecureStore from 'expo-secure-store';

const KEYS = {
  ACCESS_TOKEN: 'srm_access_token',
  REFRESH_TOKEN: 'srm_refresh_token',
  USER_PROFILE: 'srm_user_profile',
  ONBOARDING_SEEN: 'srm_onboarding_seen',
};

export async function saveSession({ accessToken, refreshToken, user }) {
  const tasks = [];
  if (accessToken) {
    tasks.push(SecureStore.setItemAsync(KEYS.ACCESS_TOKEN, accessToken));
  }
  if (refreshToken) {
    tasks.push(SecureStore.setItemAsync(KEYS.REFRESH_TOKEN, refreshToken));
  }
  if (user) {
    tasks.push(SecureStore.setItemAsync(KEYS.USER_PROFILE, JSON.stringify(user)));
  }
  await Promise.all(tasks);
}

export async function getAccessToken() {
  return SecureStore.getItemAsync(KEYS.ACCESS_TOKEN);
}

export async function getRefreshToken() {
  return SecureStore.getItemAsync(KEYS.REFRESH_TOKEN);
}

export async function getStoredUser() {
  const raw = await SecureStore.getItemAsync(KEYS.USER_PROFILE);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function clearSession() {
  await Promise.all([
    SecureStore.deleteItemAsync(KEYS.ACCESS_TOKEN),
    SecureStore.deleteItemAsync(KEYS.REFRESH_TOKEN),
    SecureStore.deleteItemAsync(KEYS.USER_PROFILE),
  ]);
}

export async function getHasSeenOnboarding() {
  const val = await SecureStore.getItemAsync(KEYS.ONBOARDING_SEEN);
  return val === 'true';
}

export async function setHasSeenOnboarding() {
  await SecureStore.setItemAsync(KEYS.ONBOARDING_SEEN, 'true');
}
