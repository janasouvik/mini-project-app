import apiClient from './apiClient';

export async function findNearbyMechanics({
  lat,
  lng,
  radiusKm = 25,
  category = '',
  vehicleType = '',
  onlyOnline = false,
}) {
  const params = { lat, lng, radiusKm, onlyOnline };
  if (category) params.category = category;
  if (vehicleType) params.vehicleType = vehicleType;

  const res = await apiClient.get('/mechanics/nearby', { params });
  return res.data.data.mechanics;
}

export async function getMechanicPublicDetails(mechanicUserId) {
  const res = await apiClient.get(`/mechanics/${mechanicUserId}`);
  return res.data.data.mechanic;
}

export async function updateMechanicLocation(coordinates) {
  const res = await apiClient.patch('/mechanics/location', { coordinates });
  return res.data.data.mechanicProfile;
}
