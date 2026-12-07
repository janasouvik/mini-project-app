const mongoose = require('mongoose');
const Review = require('../models/Review');
const ServiceRequest = require('../models/ServiceRequest');
const MechanicProfile = require('../models/MechanicProfile');
const { AppError } = require('../utils/apiResponse');

async function recalculateMechanicRating(mechanicUserId) {
  const stats = await Review.aggregate([
    { $match: { mechanicId: new mongoose.Types.ObjectId(mechanicUserId) } },
    {
      $group: {
        _id: '$mechanicId',
        avgRating: { $avg: '$rating' },
        count: { $sum: 1 },
      },
    },
  ]);

  const averageRating = stats[0] ? Number(stats[0].avgRating.toFixed(2)) : 0;
  const totalReviews = stats[0] ? stats[0].count : 0;

  await MechanicProfile.updateOne(
    { userId: mechanicUserId },
    { $set: { averageRating, totalReviews } }
  );
}

async function createReview(customerId, { serviceRequestId, rating, comment }) {
  const request = await ServiceRequest.findById(serviceRequestId);
  if (!request) {
    throw new AppError('Service request not found', {
      statusCode: 404,
      code: 'REQUEST_NOT_FOUND',
    });
  }

  if (request.customerId.toString() !== customerId.toString()) {
    throw new AppError('You can only review your own service requests', {
      statusCode: 403,
      code: 'FORBIDDEN',
    });
  }

  if (request.status !== 'completed' || !request.mechanicId) {
    throw new AppError('Reviews can only be submitted for completed services', {
      statusCode: 409,
      code: 'SERVICE_NOT_COMPLETED',
    });
  }

  const existing = await Review.findOne({ serviceRequestId: request._id });
  if (existing) {
    throw new AppError('You have already submitted a review for this service', {
      statusCode: 409,
      code: 'DUPLICATE_REVIEW',
    });
  }

  const review = await Review.create({
    customerId,
    mechanicId: request.mechanicId,
    serviceRequestId: request._id,
    rating,
    comment,
  });

  await recalculateMechanicRating(request.mechanicId);
  return review;
}

async function listMechanicReviews(mechanicUserId, { page = 1, limit = 20 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [reviews, total] = await Promise.all([
    Review.find({ mechanicId: mechanicUserId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('customerId', 'name profileImage')
      .lean(),
    Review.countDocuments({ mechanicId: mechanicUserId }),
  ]);

  return {
    reviews,
    meta: { page: safePage, limit: safeLimit, total },
  };
}

module.exports = {
  createReview,
  listMechanicReviews,
};
