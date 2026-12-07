import apiClient from './apiClient';

export async function createServiceRequest(payload) {
  const res = await apiClient.post('/requests', payload);
  return res.data.data.serviceRequest;
}

export async function listServiceRequests(params = {}) {
  const res = await apiClient.get('/requests', { params });
  return {
    requests: res.data.data.requests,
    meta: res.data.meta,
  };
}

export async function getServiceRequestDetail(requestId) {
  const res = await apiClient.get(`/requests/${requestId}`);
  return res.data.data.serviceRequest;
}

export async function cancelServiceRequest(requestId, reason) {
  const res = await apiClient.patch(`/requests/${requestId}/cancel`, { reason });
  return res.data.data.serviceRequest;
}
