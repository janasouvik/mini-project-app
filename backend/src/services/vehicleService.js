const Vehicle = require('../models/Vehicle');
const ServiceRequest = require('../models/ServiceRequest');
const { AppError } = require('../utils/apiResponse');

async function createVehicle(customerId, payload) {
  const normalizedReg = payload.registrationNumber.replace(/[\s-]+/g, '').toUpperCase();
  const existing = await Vehicle.findOne({
    customerId,
    registrationNumber: normalizedReg,
    isActive: true,
  });

  if (existing) {
    throw new AppError('A vehicle with this registration number is already registered in your account', {
      statusCode: 409,
      code: 'VEHICLE_EXISTS',
    });
  }

  return Vehicle.create({
    ...payload,
    customerId,
    registrationNumber: normalizedReg,
  });
}

async function listCustomerVehicles(customerId) {
  return Vehicle.find({ customerId, isActive: true }).sort({ createdAt: -1 }).lean();
}

async function getVehicleById(customerId, vehicleId) {
  const vehicle = await Vehicle.findOne({ _id: vehicleId, isActive: true });
  if (!vehicle) {
    throw new AppError('Vehicle not found', { statusCode: 404, code: 'VEHICLE_NOT_FOUND' });
  }
  if (vehicle.customerId.toString() !== customerId.toString()) {
    throw new AppError('You do not have access to this vehicle', {
      statusCode: 403,
      code: 'FORBIDDEN',
    });
  }
  return vehicle;
}

async function updateVehicle(customerId, vehicleId, payload) {
  const vehicle = await getVehicleById(customerId, vehicleId);

  if (payload.registrationNumber) {
    const normalizedReg = payload.registrationNumber.replace(/[\s-]+/g, '').toUpperCase();
    const conflict = await Vehicle.findOne({
      _id: { $ne: vehicle._id },
      customerId,
      registrationNumber: normalizedReg,
      isActive: true,
    });
    if (conflict) {
      throw new AppError('Another vehicle with this registration number already exists', {
        statusCode: 409,
        code: 'VEHICLE_EXISTS',
      });
    }
    vehicle.registrationNumber = normalizedReg;
  }

  const updatableFields = ['vehicleType', 'brand', 'model', 'fuelType', 'manufacturingYear', 'image'];
  for (const field of updatableFields) {
    if (payload[field] !== undefined) {
      vehicle[field] = payload[field];
    }
  }

  await vehicle.save();
  return vehicle;
}

async function deleteVehicle(customerId, vehicleId) {
  const vehicle = await getVehicleById(customerId, vehicleId);
  const activeUsage = await ServiceRequest.exists({
    vehicleId: vehicle._id,
    status: { $in: ['pending', 'accepted', 'en_route', 'arrived', 'in_progress'] },
  });

  if (activeUsage) {
    throw new AppError('Cannot delete a vehicle with an active service request', {
      statusCode: 409,
      code: 'VEHICLE_IN_ACTIVE_REQUEST',
    });
  }

  vehicle.isActive = false;
  await vehicle.save();
}

module.exports = {
  createVehicle,
  listCustomerVehicles,
  getVehicleById,
  updateVehicle,
  deleteVehicle,
};
