import apiClient from './apiClient';

export async function getCustomerProfile() {
  const res = await apiClient.get('/customers/profile');
  return res.data.data;
}

export async function updateCustomerProfile(payload) {
  const res = await apiClient.patch('/customers/profile', payload);
  return res.data.data.user;
}
