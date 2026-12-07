const User = require('../models/User');
const MechanicProfile = require('../models/MechanicProfile');
const ServiceRequest = require('../models/ServiceRequest');
const { AppError } = require('../utils/apiResponse');

async function getMechanicProfileWithStats(user) {
  const profile = await MechanicProfile.findOne({ userId: user._id }).lean();
  if (!profile) {
    throw new AppError('Mechanic profile not found', {
      statusCode: 404,
      code: 'MECHANIC_PROFILE_NOT_FOUND',
    });
  }

  const [activeJob, completedCount, earningsAgg, incomingCount] = await Promise.all([
    ServiceRequest.findOne({
      mechanicId: user._id,
      status: { $in: ['accepted', 'en_route', 'arrived', 'in_progress'] },
    })
      .sort({ updatedAt: -1 })
      .populate('vehicleId', 'brand model registrationNumber vehicleType fuelType')
      .populate('customerId', 'name phone')
      .lean(),
    ServiceRequest.countDocuments({
      mechanicId: user._id,
      status: 'completed',
    }),
    ServiceRequest.aggregate([
      { $match: { mechanicId: user._id, status: 'completed', finalCost: { $ne: null } } },
      { $group: { _id: null, total: { $sum: '$finalCost' } } },
    ]),
    profile.verificationStatus === 'approved'
      ? ServiceRequest.countDocuments({
          status: 'pending',
          mechanicId: null,
          rejectedBy: { $ne: user._id },
          $or: [{ preferredMechanicId: null }, { preferredMechanicId: user._id }],
        })
      : Promise.resolve(0),
  ]);

  return {
    user: user.toJSON(),
    mechanicProfile: profile,
    stats: {
      incomingCount,
      activeJob,
      completedJobsCount: completedCount,
      totalRecordedEarnings: earningsAgg[0]?.total || 0,
      averageRating: profile.averageRating || 0,
      totalReviews: profile.totalReviews || 0,
    },
  };
}

async function updateMechanicProfile(user, payload) {
  const profile = await MechanicProfile.findOne({ userId: user._id });
  if (!profile) {
    throw new AppError('Mechanic profile not found', {
      statusCode: 404,
      code: 'MECHANIC_PROFILE_NOT_FOUND',
    });
  }

  if (payload.phone) {
    const conflict = await User.findOne({ _id: { $ne: user._id }, phone: payload.phone });
    if (conflict) {
      throw new AppError('This mobile number is already linked to another account', {
        statusCode: 409,
        code: 'PHONE_EXISTS',
      });
    }
    user.phone = payload.phone;
  }

  if (payload.name !== undefined) user.name = payload.name;
  if (payload.profileImage !== undefined) user.profileImage = payload.profileImage;
  await user.save();

  const profileFields = [
    'experience',
    'specialization',
    'serviceTypes',
    'vehicleTypes',
    'workshopName',
    'address',
    'verificationDocuments',
  ];
  for (const field of profileFields) {
    if (payload[field] !== undefined) {
      profile[field] = payload[field];
    }
  }

  if (payload.serviceArea) {
    profile.serviceArea.city = payload.serviceArea.city;
    profile.serviceArea.state = payload.serviceArea.state || '';
    profile.serviceArea.radiusKm = payload.serviceArea.radiusKm || profile.serviceArea.radiusKm;
    if (payload.serviceArea.coordinates) {
      profile.serviceArea.center = {
        type: 'Point',
        coordinates: payload.serviceArea.coordinates,
      };
    }
  }

  await profile.save();
  return getMechanicProfileWithStats(user);
}

async function updateAvailability(user, { availability, coordinates }) {
  const profile = await MechanicProfile.findOne({ userId: user._id });
  if (!profile) {
    throw new AppError('Mechanic profile not found', {
      statusCode: 404,
      code: 'MECHANIC_PROFILE_NOT_FOUND',
    });
  }

  if (profile.verificationStatus !== 'approved') {
    throw new AppError('Only verified mechanics can change online availability', {
      statusCode: 403,
      code: 'MECHANIC_NOT_VERIFIED',
    });
  }

  if (availability === 'online') {
    const activeJob = await ServiceRequest.exists({
      mechanicId: user._id,
      status: { $in: ['accepted', 'en_route', 'arrived', 'in_progress'] },
    });
    profile.availability = activeJob ? 'busy' : 'online';
  } else {
    profile.availability = 'offline';
  }

  if (coordinates) {
    profile.currentLocation = {
      type: 'Point',
      coordinates,
    };
  }

  await profile.save();
  return profile;
}

async function getMechanicRequests(user) {
  const profile = await MechanicProfile.findOne({ userId: user._id }).lean();
  if (!profile) {
    throw new AppError('Mechanic profile not found', {
      statusCode: 404,
      code: 'MECHANIC_PROFILE_NOT_FOUND',
    });
  }

  const assignedJobs = await ServiceRequest.find({ mechanicId: user._id })
    .sort({ updatedAt: -1 })
    .populate('vehicleId', 'vehicleType brand model registrationNumber fuelType')
    .populate('customerId', 'name phone profileImage')
    .lean();

  let incomingRequests = [];
  if (profile.verificationStatus === 'approved') {
    incomingRequests = await ServiceRequest.find({
      status: 'pending',
      mechanicId: null,
      rejectedBy: { $ne: user._id },
      $or: [{ preferredMechanicId: null }, { preferredMechanicId: user._id }],
    })
      .sort({ isEmergency: -1, createdAt: -1 })
      .populate('vehicleId', 'vehicleType brand model registrationNumber fuelType')
      .populate('customerId', 'name phone')
      .lean();
  }

  return {
    verificationStatus: profile.verificationStatus,
    incomingRequests,
    assignedJobs,
  };
}

async function findNearbyMechanics({
  lat,
  lng,
  radiusKm = 25,
  category,
  vehicleType,
  onlyOnline = false,
  limit = 25,
}) {
  const matchStage = {
    verificationStatus: 'approved',
    'currentLocation.coordinates': { $ne: [0, 0] },
  };

  if (onlyOnline) {
    matchStage.availability = 'online';
  }
  if (category) {
    matchStage.specialization = category;
  }
  if (vehicleType) {
    matchStage.vehicleTypes = vehicleType;
  }

  const results = await MechanicProfile.aggregate([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: [lng, lat] },
        key: 'currentLocation',
        distanceField: 'distanceMeters',
        maxDistance: radiusKm * 1000,
        spherical: true,
        query: matchStage,
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: 'userId',
        foreignField: '_id',
        as: 'user',
      },
    },
    { $unwind: '$user' },
    {
      $match: {
        'user.role': 'mechanic',
        'user.accountStatus': 'active',
      },
    },
    { $limit: limit },
    {
      $project: {
        _id: 1,
        userId: '$user._id',
        name: '$user.name',
        profileImage: '$user.profileImage',
        experience: 1,
        specialization: 1,
        serviceTypes: 1,
        vehicleTypes: 1,
        workshopName: 1,
        address: 1,
        serviceArea: 1,
        currentLocation: 1,
        availability: 1,
        verificationStatus: 1,
        averageRating: 1,
        totalReviews: 1,
        completedJobsCount: 1,
        distanceMeters: 1,
        distanceKm: {
          $round: [{ $divide: ['$distanceMeters', 1000] }, 2],
        },
      },
    },
  ]);

  return results;
}

async function getPublicMechanicById(mechanicUserId) {
  const profile = await MechanicProfile.findOne({
    userId: mechanicUserId,
    verificationStatus: 'approved',
  })
    .populate('userId', 'name profileImage accountStatus')
    .lean();

  if (!profile || !profile.userId || profile.userId.accountStatus !== 'active') {
    throw new AppError('Verified mechanic not found', {
      statusCode: 404,
      code: 'MECHANIC_NOT_FOUND',
    });
  }

  return {
    _id: profile._id,
    userId: profile.userId._id,
    name: profile.userId.name,
    profileImage: profile.userId.profileImage,
    experience: profile.experience,
    specialization: profile.specialization,
    serviceTypes: profile.serviceTypes,
    vehicleTypes: profile.vehicleTypes,
    workshopName: profile.workshopName,
    address: profile.address,
    serviceArea: profile.serviceArea,
    currentLocation: profile.currentLocation,
    availability: profile.availability,
    verificationStatus: profile.verificationStatus,
    averageRating: profile.averageRating,
    totalReviews: profile.totalReviews,
    completedJobsCount: profile.completedJobsCount,
  };
}

async function updateMechanicLocation(userId, coordinates) {
  const profile = await MechanicProfile.findOneAndUpdate(
    { userId },
    {
      $set: {
        currentLocation: {
          type: 'Point',
          coordinates,
        },
      },
    },
    { new: true }
  ).lean();

  if (!profile) {
    throw new AppError('Mechanic profile not found', {
      statusCode: 404,
      code: 'MECHANIC_PROFILE_NOT_FOUND',
    });
  }

  return profile;
}

module.exports = {
  getMechanicProfileWithStats,
  updateMechanicProfile,
  updateAvailability,
  getMechanicRequests,
  findNearbyMechanics,
  getPublicMechanicById,
  updateMechanicLocation,
};
