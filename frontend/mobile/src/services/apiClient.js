import axios from 'axios';
import { CONFIG } from '../constants/config';
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  saveSession,
} from '../storage/secureStorage';

const apiClient = axios.create({
  baseURL: CONFIG.API_URL,
  timeout: CONFIG.REQUEST_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
  },
});

let unauthorizedHandler = null;
let refreshPromise = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

apiClient.interceptors.request.use(
  async (config) => {
    const token = await getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error?.response?.status;
    const isAuthRoute =
      originalRequest?.url?.includes('/auth/login') ||
      originalRequest?.url?.includes('/auth/register') ||
      originalRequest?.url?.includes('/auth/refresh') ||
      originalRequest?.url?.includes('/mechanics/register');

    if (status === 401 && !originalRequest?._retry && !isAuthRoute) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = (async () => {
            const storedRefreshToken = await getRefreshToken();
            if (!storedRefreshToken) {
              throw new Error('No refresh token available');
            }
            const res = await axios.post(
              `${CONFIG.API_URL}/auth/refresh`,
              { refreshToken: storedRefreshToken },
              { timeout: CONFIG.REQUEST_TIMEOUT_MS }
            );
            const { accessToken, refreshToken } = res.data.data;
            await saveSession({ accessToken, refreshToken });
            return accessToken;
          })().finally(() => {
            refreshPromise = null;
          });
        }

        const newAccessToken = await refreshPromise;
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        await clearSession();
        if (unauthorizedHandler) {
          unauthorizedHandler();
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export function extractErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.error?.details?.length) {
    return error.response.data.error.details.map((d) => d.message).join('\n');
  }
  return error?.response?.data?.error?.message || error?.message || fallback;
}

export async function checkBackendHealth() {
  const response = await apiClient.get('/health');
  return response.data;
}

export default apiClient;
