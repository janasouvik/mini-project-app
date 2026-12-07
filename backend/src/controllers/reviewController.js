const reviewService = require('../services/reviewService');
const { sendSuccess } = require('../utils/apiResponse');

async function createReview(req, res, next) {
  try {
    const review = await reviewService.createReview(req.user._id, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Review submitted successfully',
      data: { review },
    });
  } catch (err) {
    return next(err);
  }
}

async function listMechanicReviews(req, res, next) {
  try {
    const { reviews, meta } = await reviewService.listMechanicReviews(req.params.id, req.query);
    return sendSuccess(res, {
      message: 'Mechanic reviews fetched',
      data: { reviews },
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createReview,
  listMechanicReviews,
};
