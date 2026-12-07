import apiClient from './apiClient';

export async function getMechanicProfile() {
  const res = await apiClient.get('/mechanics/profile');
  return res.data.data;
}

export async function updateMechanicProfile(payload) {
  const res = await apiClient.patch('/mechanics/profile', payload);
  return res.data.data;
}

export async function updateAvailability(payload) {
  const res = await apiClient.patch('/mechanics/availability', payload);
  return res.data.data.mechanicProfile;
}

export async function getMechanicRequests() {
  const res = await apiClient.get('/mechanics/requests');
  return res.data.data;
}

export async function acceptRequest(requestId) {
  const res = await apiClient.patch(`/requests/${requestId}/accept`);
  return res.data.data.serviceRequest;
}

export async function rejectRequest(requestId, reason = 'Declined by mechanic') {
  const res = await apiClient.patch(`/requests/${requestId}/reject`, { reason });
  return res.data.data;
}

export async function updateJobStatus(requestId, payload) {
  const res = await apiClient.patch(`/requests/${requestId}/status`, payload);
  return res.data.data.serviceRequest;
}
