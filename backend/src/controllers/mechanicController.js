const mechanicService = require('../services/mechanicService');
const { sendSuccess } = require('../utils/apiResponse');

async function getProfile(req, res, next) {
  try {
    const data = await mechanicService.getMechanicProfileWithStats(req.user);
    return sendSuccess(res, {
      message: 'Mechanic profile fetched',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const data = await mechanicService.updateMechanicProfile(req.user, req.body);
    return sendSuccess(res, {
      message: 'Mechanic profile updated',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateAvailability(req, res, next) {
  try {
    const profile = await mechanicService.updateAvailability(req.user, req.body);
    return sendSuccess(res, {
      message: `Availability updated to ${profile.availability}`,
      data: { mechanicProfile: profile },
    });
  } catch (err) {
    return next(err);
  }
}

async function getRequests(req, res, next) {
  try {
    const data = await mechanicService.getMechanicRequests(req.user);
    return sendSuccess(res, {
      message: 'Mechanic requests fetched',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

async function getNearbyMechanics(req, res, next) {
  try {
    const mechanics = await mechanicService.findNearbyMechanics(req.query);
    return sendSuccess(res, {
      message: 'Nearby mechanics fetched',
      data: { mechanics },
    });
  } catch (err) {
    return next(err);
  }
}

async function getMechanicById(req, res, next) {
  try {
    const mechanic = await mechanicService.getPublicMechanicById(req.params.id);
    return sendSuccess(res, {
      message: 'Mechanic details fetched',
      data: { mechanic },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateLocation(req, res, next) {
  try {
    const mechanicProfile = await mechanicService.updateMechanicLocation(
      req.user._id,
      req.body.coordinates
    );
    return sendSuccess(res, {
      message: 'Mechanic location updated',
      data: { mechanicProfile },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getProfile,
  updateProfile,
  updateAvailability,
  getRequests,
  getNearbyMechanics,
  getMechanicById,
  updateLocation,
};
