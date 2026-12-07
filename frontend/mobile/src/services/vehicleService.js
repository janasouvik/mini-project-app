import apiClient from './apiClient';

export async function listVehicles() {
  const res = await apiClient.get('/vehicles');
  return res.data.data.vehicles;
}

export async function createVehicle(payload) {
  const res = await apiClient.post('/vehicles', payload);
  return res.data.data.vehicle;
}

export async function updateVehicle(vehicleId, payload) {
  const res = await apiClient.patch(`/vehicles/${vehicleId}`, payload);
  return res.data.data.vehicle;
}

export async function deleteVehicle(vehicleId) {
  await apiClient.delete(`/vehicles/${vehicleId}`);
}
