const vehicleService = require('../services/vehicleService');
const { sendSuccess } = require('../utils/apiResponse');

async function createVehicle(req, res, next) {
  try {
    const vehicle = await vehicleService.createVehicle(req.user._id, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Vehicle added successfully',
      data: { vehicle },
    });
  } catch (err) {
    return next(err);
  }
}

async function listVehicles(req, res, next) {
  try {
    const vehicles = await vehicleService.listCustomerVehicles(req.user._id);
    return sendSuccess(res, {
      message: 'Vehicles fetched successfully',
      data: { vehicles },
    });
  } catch (err) {
    return next(err);
  }
}

async function getVehicle(req, res, next) {
  try {
    const vehicle = await vehicleService.getVehicleById(req.user._id, req.params.id);
    return sendSuccess(res, {
      message: 'Vehicle fetched successfully',
      data: { vehicle },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateVehicle(req, res, next) {
  try {
    const vehicle = await vehicleService.updateVehicle(req.user._id, req.params.id, req.body);
    return sendSuccess(res, {
      message: 'Vehicle updated successfully',
      data: { vehicle },
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteVehicle(req, res, next) {
  try {
    await vehicleService.deleteVehicle(req.user._id, req.params.id);
    return sendSuccess(res, {
      message: 'Vehicle deleted successfully',
      data: null,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createVehicle,
  listVehicles,
  getVehicle,
  updateVehicle,
  deleteVehicle,
};
