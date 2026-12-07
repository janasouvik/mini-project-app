import apiClient from './apiClient';

export async function recordPayment(payload) {
  const res = await apiClient.post('/payments', payload);
  return res.data.data.payment;
}

export async function getPaymentById(paymentId) {
  const res = await apiClient.get(`/payments/${paymentId}`);
  return res.data.data.payment;
}

export async function updatePaymentStatus(paymentId, payload) {
  const res = await apiClient.patch(`/payments/${paymentId}/status`, payload);
  return res.data.data.payment;
}

export async function submitReview(payload) {
  const res = await apiClient.post('/reviews', payload);
  return res.data.data.review;
}

export async function getMechanicReviews(mechanicUserId) {
  const res = await apiClient.get(`/mechanics/${mechanicUserId}/reviews`);
  return res.data.data.reviews;
}

export async function createComplaint(payload) {
  const res = await apiClient.post('/complaints', payload);
  return res.data.data.complaint;
}

export async function listMyComplaints() {
  const res = await apiClient.get('/complaints');
  return res.data.data.complaints;
}
