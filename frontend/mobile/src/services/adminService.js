import apiClient from './apiClient';

export async function getAdminDashboard() {
  const res = await apiClient.get('/admin/dashboard');
  return res.data.data.stats;
}

export async function getAdminCustomers(params = {}) {
  const res = await apiClient.get('/admin/customers', { params });
  return res.data.data.customers;
}

export async function getAdminCustomerDetail(customerId) {
  const res = await apiClient.get(`/admin/customers/${customerId}`);
  return res.data.data;
}

export async function updateAdminCustomerStatus(customerId, payload) {
  const res = await apiClient.patch(`/admin/customers/${customerId}/status`, payload);
  return res.data.data.customer;
}

export async function getAdminMechanics(params = {}) {
  const res = await apiClient.get('/admin/mechanics', { params });
  return res.data.data.mechanics;
}

export async function updateAdminMechanicVerification(profileId, payload) {
  const res = await apiClient.patch(`/admin/mechanics/${profileId}/verification`, payload);
  return res.data.data.mechanicProfile;
}

export async function getAdminRequests(params = {}) {
  const res = await apiClient.get('/admin/requests', { params });
  return res.data.data.requests;
}

export async function getAdminOfflineServices(params = {}) {
  const res = await apiClient.get('/admin/offline-services', { params });
  return res.data.data.records;
}

export async function getAdminPayments(params = {}) {
  const res = await apiClient.get('/admin/payments', { params });
  return res.data.data.payments;
}

export async function getAdminComplaints(params = {}) {
  const res = await apiClient.get('/admin/complaints', { params });
  return res.data.data.complaints;
}

export async function updateAdminComplaint(complaintId, payload) {
  const res = await apiClient.patch(`/admin/complaints/${complaintId}`, payload);
  return res.data.data.complaint;
}

export async function getAdminActivityLogs(params = {}) {
  const res = await apiClient.get('/admin/activity-logs', { params });
  return res.data.data.logs;
}
