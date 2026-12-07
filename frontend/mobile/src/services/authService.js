import apiClient from './apiClient';

export async function registerCustomer(payload) {
  const res = await apiClient.post('/auth/register', payload);
  return res.data.data;
}

export async function registerMechanic(payload) {
  const res = await apiClient.post('/mechanics/register', payload);
  return res.data.data;
}

export async function login(payload) {
  const res = await apiClient.post('/auth/login', payload);
  return res.data.data;
}

export async function logout(refreshToken) {
  const res = await apiClient.post('/auth/logout', { refreshToken });
  return res.data;
}

export async function forgotPassword(email) {
  const res = await apiClient.post('/auth/forgot-password', { email });
  return res.data;
}

export async function resetPassword(payload) {
  const res = await apiClient.post('/auth/reset-password', payload);
  return res.data;
}

export async function getCurrentUser() {
  const res = await apiClient.get('/auth/me');
  return res.data.data.user;
}

export async function changePassword(payload) {
  const res = await apiClient.post('/auth/change-password', payload);
  return res.data;
}
